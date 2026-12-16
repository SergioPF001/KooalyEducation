import { Body, Controller, Get, HttpCode, Injectable, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { TELEFONO } from '../auth/auth.dto';
import { Publico, Roles, UsuarioActual, type Usuario } from '../auth/sesion';
import { Bd, type Consultor } from '../bd/bd.service';
import { comoSistema } from '../bd/contexto';
import { registrarActividad } from '../comun/comun';
import { soles } from '../correo/plantillas';
import { EsRuc, TIPOS_INSTITUCION } from '../solicitudes/solicitud.dto';
import { CATALOGO, PLANES_EN_LINEA, type PlanEnLinea } from './catalogo';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** Días para pagar antes de que el cobro figure como atrasado. */
const DIAS_PARA_PAGAR = 7;

export class CompraDto {
  @IsIn(PLANES_EN_LINEA, { message: 'Elige el plan Mensual o Anual' }) plan!: PlanEnLinea;
  @Transform(recortar)
  @IsString()
  @Length(3, 160, { message: 'Escribe el nombre de la institución' })
  institucion!: string;
  @IsIn(TIPOS_INSTITUCION) tipo!: string;
  @Transform(recortar) @Matches(TELEFONO, { message: 'Teléfono inválido' }) telefono!: string;
  @IsBoolean() conRuc!: boolean;
  @ValidateIf((o: CompraDto) => o.conRuc) @Transform(recortar) @EsRuc() ruc?: string;
  @ValidateIf((o: CompraDto) => o.conRuc)
  @Transform(recortar)
  @IsString()
  @Length(3, 200, { message: 'Escribe la razón social' })
  razonSocial?: string;
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(250) direccion?: string;
  @Equals(true, { message: 'Debes aceptar los términos y la política de privacidad' })
  aceptaTerminos!: boolean;
}

interface Abierta {
  id: string;
  solicitud_id: string;
  plan: string;
  cobro_id: string;
  monto: number;
}

/**
 * Compra directa desde la web: carrito, checkout y pago, sin esperar a que un
 * asesor apruebe nada. Deja la suscripción por pagar con su primer cobro; desde
 * ahí sigue el mismo camino que las aprobadas a mano.
 */
@Injectable()
export class ComprasService {
  constructor(private readonly bd: Bd) {}

  async comprar(usuario: Usuario, dto: CompraDto) {
    const plan = CATALOGO[dto.plan];
    const datos = {
      origen: 'compra',
      tipoInstitucion: dto.tipo,
      institucion: { nombre: dto.institucion },
      contacto: { correo: usuario.email, telefono: dto.telefono, canal: 'whatsapp' },
      ruc: dto.conRuc ? { tiene: true, numero: dto.ruc, razonSocial: dto.razonSocial } : { tiene: false },
      plan: dto.plan,
      aceptaTerminos: true,
    };
    const facturacion = {
      razonSocial: dto.conRuc ? dto.razonSocial : dto.institucion,
      ...(dto.conRuc ? { ruc: dto.ruc } : {}),
      ...(dto.direccion ? { direccion: dto.direccion } : {}),
      correo: usuario.email,
    };

    // El cliente no puede crear suscripciones en la base: lo hace el servidor, con el precio del catálogo.
    return comoSistema(() =>
      this.bd.transaccion(async (tx) => {
        // Un doble clic no abre dos compras: la segunda espera y encuentra la primera.
        await tx.uno(`SELECT 1 FROM usuarios WHERE id = $1 FOR UPDATE`, [usuario.id]);
        await tx.ejecutar(`UPDATE usuarios SET telefono = COALESCE(telefono, $2) WHERE id = $1`, [
          usuario.id,
          dto.telefono,
        ]);
        const abierta = await tx.uno<Abierta>(
          `SELECT s.id, s.solicitud_id, s.plan, c.id AS cobro_id, c.monto
             FROM suscripciones s
             JOIN solicitudes so ON so.id = s.solicitud_id
             JOIN cobros c ON c.suscripcion_id = s.id AND c.estado = 'pendiente'
            WHERE s.cliente_id = $1 AND s.estado = 'pendiente_pago' AND so.datos ->> 'origen' = 'compra'
            ORDER BY s.creado_en DESC LIMIT 1`,
          [usuario.id],
        );

        const concepto = `Primer pago — Plan ${plan.nombre} (${plan.cubre})`;
        if (abierta && abierta.plan === dto.plan && abierta.monto === plan.monto) {
          await tx.ejecutar(
            `UPDATE solicitudes SET datos = $2, nombre_institucion = $3, tipo_institucion = $4, actualizado_en = now() WHERE id = $1`,
            [abierta.solicitud_id, datos, dto.institucion, dto.tipo],
          );
          await tx.ejecutar(
            `UPDATE suscripciones SET nombre_institucion = $2, facturacion = $3, actualizado_en = now() WHERE id = $1`,
            [abierta.id, dto.institucion, facturacion],
          );
          await tx.ejecutar(`UPDATE cobros SET vence_en = CURRENT_DATE + $2::int WHERE id = $1`, [
            abierta.cobro_id,
            DIAS_PARA_PAGAR,
          ]);
          return {
            suscripcionId: abierta.id,
            cobro: { id: abierta.cobro_id, monto: abierta.monto, concepto },
          };
        }
        if (abierta) await this.descartar(tx, abierta, usuario);

        const solicitud = (await tx.uno<{ id: string }>(
          `INSERT INTO solicitudes (cliente_id, estado, datos, nombre_institucion, tipo_institucion, plan_solicitado, enviada_en, revisada_en)
           VALUES ($1, 'aprobada', $2, $3, $4, $5, now(), now()) RETURNING id`,
          [usuario.id, datos, dto.institucion, dto.tipo, dto.plan],
        ))!;
        const suscripcion = (await tx.uno<{ id: string }>(
          `INSERT INTO suscripciones (solicitud_id, cliente_id, nombre_institucion, plan, ciclo, monto, facturacion)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
          [solicitud.id, usuario.id, dto.institucion, dto.plan, plan.ciclo, plan.monto, facturacion],
        ))!;
        const cobro = (await tx.uno<{ id: string }>(
          `INSERT INTO cobros (suscripcion_id, concepto, monto, vence_en)
           VALUES ($1, $2, $3, CURRENT_DATE + $4::int) RETURNING id`,
          [suscripcion.id, concepto, plan.monto, DIAS_PARA_PAGAR],
        ))!;
        await registrarActividad(tx, {
          solicitudId: solicitud.id,
          suscripcionId: suscripcion.id,
          autorId: usuario.id,
          tipo: 'creada',
          texto: `Compra en línea: Plan ${plan.nombre}, ${soles(plan.monto)} ${plan.periodo}`,
          visibleCliente: true,
        });
        return { suscripcionId: suscripcion.id, cobro: { id: cobro.id, monto: plan.monto, concepto } };
      }),
    );
  }

  /** Volvió al carrito y eligió otro plan: la compra anterior, sin pagar, se anula. */
  private async descartar(tx: Consultor, abierta: Abierta, usuario: Usuario) {
    await tx.ejecutar(`UPDATE cobros SET estado = 'anulado' WHERE id = $1 AND estado = 'pendiente'`, [
      abierta.cobro_id,
    ]);
    await tx.ejecutar(
      `UPDATE suscripciones SET estado = 'cancelada', motivo_cancelacion = 'Se eligió otro plan antes de pagar',
              actualizado_en = now() WHERE id = $1`,
      [abierta.id],
    );
    await registrarActividad(tx, {
      suscripcionId: abierta.id,
      autorId: usuario.id,
      tipo: 'cancelacion',
      texto: 'El cliente eligió otro plan antes de pagar',
      visibleCliente: true,
    });
  }
}

@Controller('compras')
export class ComprasController {
  constructor(private readonly compras: ComprasService) {}

  /** Lo que se puede comprar y su precio: lo pide el checkout, también sin sesión. */
  @Publico()
  @Get('planes')
  planes() {
    return PLANES_EN_LINEA.map((clave) => ({ clave, ...CATALOGO[clave] }));
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Roles('cliente')
  @HttpCode(200)
  @Post()
  comprar(@UsuarioActual() usuario: Usuario, @Body() dto: CompraDto) {
    return this.compras.comprar(usuario, dto);
  }
}
