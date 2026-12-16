import {
  ConflictException,
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';
import { randomInt, randomUUID } from 'node:crypto';
import { Roles, UsuarioActual, type Usuario } from '../auth/sesion';
import { Bd, type Consultor } from '../bd/bd.service';
import { cifrar, descifrar, huellaDe } from '../comun/cifrado';
import { exigirUuid } from '../comun/comun';
import { CONFIG, type Config } from '../config';
import {
  ESTATICOS_IZIPAY,
  firmaValida,
  formTokenIzipay,
  leerRespuesta,
  llamarIzipay,
  modoDePago,
  tarjetaDe,
  type RespuestaIzipay,
  type TarjetaIzipay,
} from './izipay';

export interface MetodoPago {
  id: string;
  proveedor: 'izipay' | 'simulado';
  token: string;
  marca: string;
  ultimos4: string;
  vence_mes: number | null;
  vence_anio: number | null;
  predeterminado: boolean;
  creado_en: Date;
}

const COLUMNAS = 'id, proveedor, marca, ultimos4, vence_mes, vence_anio, predeterminado, creado_en';

/**
 * Tarjetas guardadas del cliente. Solo se guarda el token que da Izipay y lo
 * necesario para reconocer la tarjeta (marca, últimos 4, vencimiento): el
 * número completo nunca pasa por Kooaly.
 */
@Injectable()
export class MetodosPagoService {
  private readonly log = new Logger('MetodosPago');

  constructor(
    private readonly bd: Bd,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  listar(clienteId: string) {
    return this.bd.consultar(
      `SELECT ${COLUMNAS} FROM metodos_pago WHERE cliente_id = $1 AND eliminado_en IS NULL
        ORDER BY predeterminado DESC, creado_en DESC`,
      [clienteId],
    );
  }

  /** La tarjeta del cliente (con su token), o 404 si no es suya o la borró. */
  async propia(id: string, clienteId: string): Promise<MetodoPago> {
    exigirUuid(id, 'la tarjeta');
    const m = await this.bd.uno<MetodoPago>(
      `SELECT * FROM metodos_pago WHERE id = $1 AND cliente_id = $2 AND eliminado_en IS NULL`,
      [id, clienteId],
    );
    if (!m) throw new NotFoundException('No encontramos esa tarjeta');
    return { ...m, token: descifrar(m.token, this.config.claveCifrado) };
  }

  /** Guarda (o reconoce) una tarjeta. La primera del cliente queda como predeterminada. */
  async guardar(bd: Consultor, clienteId: string, proveedor: 'izipay' | 'simulado', t: TarjetaIzipay) {
    const clave = this.config.claveCifrado;
    const huella = huellaDe(t.token, clave);
    const existente = await bd.uno<{ id: string }>(
      `SELECT id FROM metodos_pago WHERE proveedor = $1 AND token_huella = $2 AND eliminado_en IS NULL`,
      [proveedor, huella],
    );
    if (existente) return existente.id;
    const fila = await bd.uno<{ id: string }>(
      `INSERT INTO metodos_pago (cliente_id, proveedor, token, marca, ultimos4, vence_mes, vence_anio, token_huella, predeterminado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8,
               NOT EXISTS (SELECT 1 FROM metodos_pago WHERE cliente_id = $1 AND eliminado_en IS NULL))
       RETURNING id`,
      [clienteId, proveedor, cifrar(t.token, clave), t.marca, t.ultimos4, t.venceMes, t.venceAnio, huella],
    );
    return fila!.id;
  }

  /** Empieza el registro de una tarjeta sin cobrar nada. */
  async iniciarRegistro(usuario: Usuario) {
    const modo = modoDePago(this.config, usuario.email);
    if (modo !== 'izipay') return { modo };
    if (!this.config.tarjetasGuardadas)
      throw new ConflictException('Por ahora no se pueden guardar tarjetas');
    const ordenId = randomUUID();
    const formToken = await formTokenIzipay(this.config, 'Charge/CreateToken', {
      currency: 'PEN',
      orderId: ordenId,
      customer: { email: usuario.email, reference: usuario.id },
    });
    await this.bd.ejecutar(`INSERT INTO registros_tarjeta (cliente_id, orden_id) VALUES ($1, $2)`, [
      usuario.id,
      ordenId,
    ]);
    return {
      modo: 'izipay' as const,
      ordenId,
      formToken,
      clavePublica: this.config.IZIPAY_CLAVE_PUBLICA!,
      endpoint: ESTATICOS_IZIPAY,
    };
  }

  /** Solo en desarrollo: una tarjeta de prueba, sin pasar por Izipay. */
  async simular(usuario: Usuario, marca: string) {
    if (this.config.PAGOS_MODO !== 'simulado' || this.config.esProduccion)
      throw new NotFoundException('No disponible');
    const ahora = new Date();
    await this.guardar(this.bd, usuario.id, 'simulado', {
      token: `prueba-${randomUUID()}`,
      marca,
      ultimos4: String(randomInt(1000, 9999)),
      venceMes: randomInt(1, 13),
      venceAnio: ahora.getFullYear() + randomInt(2, 6),
    });
    return this.listar(usuario.id);
  }

  /** El navegador vuelve del formulario de registro (firmado con la clave HMAC). */
  async retornoRegistro(cuerpo: Record<string, unknown>, usuario: Usuario) {
    const { respuesta, crudo, firma } = leerRespuesta(cuerpo);
    if (!firmaValida(crudo, firma, this.config.IZIPAY_CLAVE_HMAC ?? '')) {
      throw new BadRequestException('Firma de Izipay inválida');
    }
    const registro = await this.registro(respuesta);
    if (!registro || registro.cliente_id !== usuario.id)
      throw new NotFoundException('No encontramos el registro');
    await this.aplicarRegistro(registro, respuesta);
    return this.listar(usuario.id);
  }

  /** IPN de un registro de tarjeta (la firma con la contraseña la autentica). Devuelve false si no es un registro. */
  async notificacionRegistro(respuesta: RespuestaIzipay, crudo: string, firma: string): Promise<boolean> {
    const registro = await this.registro(respuesta);
    if (!registro) return false;
    if (!firmaValida(crudo, firma, this.config.IZIPAY_CONTRASENA ?? '')) {
      this.log.warn(`IPN de registro con firma inválida (${registro.orden_id})`);
      throw new BadRequestException('Firma de Izipay inválida');
    }
    await this.aplicarRegistro(registro, respuesta);
    return true;
  }

  private registro(respuesta: RespuestaIzipay) {
    return this.bd.uno<{ id: string; cliente_id: string; orden_id: string; estado: string }>(
      `SELECT id, cliente_id, orden_id, estado FROM registros_tarjeta WHERE orden_id = $1`,
      [respuesta.orderDetails?.orderId],
    );
  }

  private async aplicarRegistro(
    registro: { id: string; cliente_id: string; estado: string },
    respuesta: RespuestaIzipay,
  ) {
    if (registro.estado === 'registrado') return;
    const tarjeta = tarjetaDe(respuesta.transactions?.[0]);
    await this.bd.transaccion(async (tx) => {
      if (respuesta.orderStatus === 'PAID' && tarjeta) {
        await this.guardar(tx, registro.cliente_id, 'izipay', tarjeta);
        await tx.ejecutar(`UPDATE registros_tarjeta SET estado = 'registrado' WHERE id = $1`, [registro.id]);
      } else if (respuesta.orderStatus === 'UNPAID') {
        await tx.ejecutar(`UPDATE registros_tarjeta SET estado = 'rechazado' WHERE id = $1`, [registro.id]);
      }
    });
  }

  async predeterminar(id: string, usuario: Usuario) {
    const m = await this.propia(id, usuario.id);
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(
        `UPDATE metodos_pago SET predeterminado = false WHERE cliente_id = $1 AND predeterminado`,
        [usuario.id],
      );
      await tx.ejecutar(`UPDATE metodos_pago SET predeterminado = true WHERE id = $1`, [m.id]);
    });
    return this.listar(usuario.id);
  }

  /** Quita la tarjeta: se borra el token en Izipay y aquí deja de usarse. */
  async eliminar(id: string, usuario: Usuario) {
    const m = await this.propia(id, usuario.id);
    if (m.proveedor === 'izipay' && this.config.PAGOS_MODO === 'izipay') {
      try {
        await llamarIzipay(this.config, 'Token/Cancel', { paymentMethodToken: m.token });
      } catch (e) {
        // Si Izipay no responde, igual deja de usarse aquí; queda en el log para revisarla.
        this.log.error(`No se pudo anular en Izipay el token de la tarjeta ${m.id}: ${String(e)}`);
      }
    }
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(
        `UPDATE metodos_pago SET eliminado_en = now(), predeterminado = false WHERE id = $1`,
        [m.id],
      );
      if (m.predeterminado) {
        await tx.ejecutar(
          `UPDATE metodos_pago SET predeterminado = true
            WHERE id = (SELECT id FROM metodos_pago WHERE cliente_id = $1 AND eliminado_en IS NULL
                         ORDER BY creado_en DESC LIMIT 1)`,
          [usuario.id],
        );
      }
    });
    return this.listar(usuario.id);
  }
}

class TarjetaPruebaDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsIn(['Visa', 'Mastercard', 'American Express', 'Diners Club'])
  marca?: string;
}

@Controller('metodos-pago')
@Roles('cliente')
export class MetodosPagoController {
  constructor(private readonly metodos: MetodosPagoService) {}

  @Get()
  listar(@UsuarioActual() usuario: Usuario) {
    return this.metodos.listar(usuario.id);
  }

  @HttpCode(200)
  @Post('registro')
  registro(@UsuarioActual() usuario: Usuario) {
    return this.metodos.iniciarRegistro(usuario);
  }

  @HttpCode(200)
  @Post('simular')
  simular(@UsuarioActual() usuario: Usuario, @Body() dto: TarjetaPruebaDto) {
    return this.metodos.simular(usuario, dto.marca ?? 'Visa');
  }

  @HttpCode(200)
  @Post('izipay/retorno')
  retorno(@Body() cuerpo: Record<string, unknown>, @UsuarioActual() usuario: Usuario) {
    return this.metodos.retornoRegistro(cuerpo, usuario);
  }

  @HttpCode(200)
  @Post(':id/predeterminado')
  predeterminar(@Param('id') id: string, @UsuarioActual() usuario: Usuario) {
    return this.metodos.predeterminar(id, usuario);
  }

  @Delete(':id')
  eliminar(@Param('id') id: string, @UsuarioActual() usuario: Usuario) {
    return this.metodos.eliminar(id, usuario);
  }
}
