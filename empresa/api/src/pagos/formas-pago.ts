import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  Inject,
  Injectable,
  NotFoundException,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import { Roles, UsuarioActual, type Usuario } from '../auth/sesion';
import { Bd } from '../bd/bd.service';
import { registrarActividad } from '../comun/comun';
import { CorreoService } from '../correo/correo.service';
import { soles } from '../correo/plantillas';
import { CONFIG, type Config } from '../config';
import { notificar } from '../notificaciones/notificaciones';
import { SuscripcionesService } from '../suscripciones/suscripciones.service';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const soloNumeros = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/[\s-]/g, '') : value;

export class BilleteraDto {
  @Transform(soloNumeros)
  @Matches(/^9\d{8}$/, { message: 'El celular de Yape o Plin tiene 9 dígitos y empieza por 9' })
  numero!: string;
  @Transform(recortar)
  @IsString()
  @Length(3, 120, { message: 'Escribe el titular tal como aparece al pagar' })
  titular!: string;
}

export class CuentaDto {
  @Transform(recortar) @IsString() @Length(2, 60, { message: 'Escribe el banco' }) banco!: string;
  @Transform(recortar)
  @Matches(/^[0-9][0-9 -]{6,28}[0-9]$/, { message: 'Número de cuenta inválido' })
  numero!: string;
  @IsOptional()
  @Transform(soloNumeros)
  @Matches(/^(\d{20})?$/, { message: 'El CCI tiene 20 dígitos' })
  cci?: string;
  @Transform(recortar)
  @IsString()
  @Length(3, 120, { message: 'Escribe el titular de la cuenta' })
  titular!: string;
}

export class FormasPagoDto {
  @IsOptional() @ValidateNested() @Type(() => BilleteraDto) yape?: BilleteraDto | null;
  @IsOptional() @ValidateNested() @Type(() => BilleteraDto) plin?: BilleteraDto | null;
  @IsArray() @ArrayMaxSize(5) @ValidateNested({ each: true }) @Type(() => CuentaDto) cuentas!: CuentaDto[];
}

export class InformarDto {
  @IsIn(['yape', 'plin', 'transferencia']) metodo!: MetodoInformado;
  @Transform(recortar)
  @Matches(/^[A-Za-z0-9-]{4,40}$/, { message: 'Escribe el número de operación que aparece en tu constancia' })
  operacion!: string;
}

type MetodoInformado = 'yape' | 'plin' | 'transferencia';
export interface FormasPago {
  yape: BilleteraDto | null;
  plin: BilleteraDto | null;
  cuentas: CuentaDto[];
}

const NOMBRE: Record<MetodoInformado, string> = {
  yape: 'Yape',
  plin: 'Plin',
  transferencia: 'transferencia',
};

/**
 * Yape, Plin y transferencias a las cuentas de Kooaly, fuera de la pasarela.
 *
 * El cliente paga desde su banco e informa el número de operación. Eso no da el
 * cobro por pagado: deja el aviso para que el equipo lo compruebe en su cuenta
 * y lo confirme con «Registrar pago manual».
 */
@Injectable()
export class FormasPagoService {
  constructor(
    private readonly bd: Bd,
    private readonly suscripciones: SuscripcionesService,
    private readonly correo: CorreoService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  get guardarTarjeta() {
    return this.config.tarjetasGuardadas;
  }

  async obtener(): Promise<FormasPago> {
    const fila = await this.bd.uno<{ valor: Partial<FormasPago> }>(
      `SELECT valor FROM ajustes WHERE clave = 'formas_pago'`,
    );
    return {
      yape: fila?.valor.yape ?? null,
      plin: fila?.valor.plin ?? null,
      cuentas: fila?.valor.cuentas ?? [],
    };
  }

  /** Cambiar a dónde llega el dinero avisa a todo el equipo: nadie lo hace en silencio. */
  async guardar(dto: FormasPagoDto, usuario: Usuario): Promise<FormasPago> {
    const valor: FormasPago = { yape: dto.yape ?? null, plin: dto.plin ?? null, cuentas: dto.cuentas };
    await this.bd.transaccion(async (tx) => {
      await tx.ejecutar(
        `INSERT INTO ajustes (clave, valor) VALUES ('formas_pago', $1)
         ON CONFLICT (clave) DO UPDATE SET valor = $1, actualizado_en = now()`,
        [JSON.stringify(valor)],
      );
      await notificar(tx, 'equipo', {
        tipo: 'pago',
        titulo: 'Cambiaron las cuentas donde pagan los clientes',
        texto: `Las actualizó ${usuario.nombre}. Revisa que los números sean correctos.`,
        enlace: '/equipo/formas-pago',
      });
    });
    return valor;
  }

  async informar(cobroId: string, usuario: Usuario, dto: InformarDto) {
    const cobro = await this.suscripciones.cobro(cobroId);
    if (cobro.cliente_id !== usuario.id) throw new NotFoundException('No encontramos el cobro');
    const formas = await this.obtener();
    if (dto.metodo === 'transferencia' ? !formas.cuentas.length : !formas[dto.metodo])
      throw new ConflictException('Ese medio de pago no está disponible');

    const informado = { metodo: dto.metodo, operacion: dto.operacion, en: new Date().toISOString() };
    await this.bd.transaccion(async (tx) => {
      // El cliente no puede escribir en los cobros: solo deja este aviso, que no cambia el estado.
      const n = await tx.comoSistema((s) =>
        s.ejecutar(`UPDATE cobros SET informado = $2 WHERE id = $1 AND estado = 'pendiente'`, [
          cobro.id,
          JSON.stringify(informado),
        ]),
      );
      if (!n) throw new ConflictException('Ese cobro ya no está pendiente');
      await registrarActividad(tx, {
        suscripcionId: cobro.suscripcion_id,
        autorId: usuario.id,
        tipo: 'pago_informado',
        texto: `Pago informado por ${NOMBRE[dto.metodo]}, operación ${dto.operacion}: ${soles(cobro.monto)}. Pendiente de confirmar`,
        visibleCliente: true,
      });
      await notificar(tx, 'equipo', {
        tipo: 'pago',
        titulo: `${cobro.nombre_institucion} informó un pago de ${soles(cobro.monto)}`,
        texto: `${NOMBRE[dto.metodo]} · operación ${dto.operacion}. Compruébalo en la cuenta y confírmalo.`,
        enlace: `/equipo/suscripciones/${cobro.suscripcion_id}`,
      });
    });
    void this.correo.avisarEquipo('aviso_pago', {
      asunto: `Confirmar pago: ${cobro.nombre_institucion} — ${soles(cobro.monto)}`,
      titulo: 'Un cliente informó un pago',
      parrafos: ['Comprueba en la cuenta que el dinero llegó y confírmalo en la suscripción.'],
      datos: [
        ['Medio', NOMBRE[dto.metodo]],
        ['N.º de operación', dto.operacion],
        ['Monto', soles(cobro.monto)],
      ],
      boton: {
        texto: 'Abrir suscripción',
        url: `${this.config.URL_WEB}/equipo/suscripciones/${cobro.suscripcion_id}`,
      },
    });
    return { informado };
  }
}

@Controller()
export class FormasPagoController {
  constructor(private readonly formas: FormasPagoService) {}

  @Get('formas-pago')
  async obtener() {
    return { ...(await this.formas.obtener()), guardarTarjeta: this.formas.guardarTarjeta };
  }

  @Roles('admin')
  @Put('formas-pago')
  guardar(@Body() dto: FormasPagoDto, @UsuarioActual() usuario: Usuario) {
    return this.formas.guardar(dto, usuario);
  }

  @Roles('cliente')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('pagos/cobros/:cobroId/informar')
  informar(@Param('cobroId') cobroId: string, @Body() dto: InformarDto, @UsuarioActual() usuario: Usuario) {
    return this.formas.informar(cobroId, usuario, dto);
  }
}
