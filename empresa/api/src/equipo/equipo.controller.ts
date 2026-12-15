import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { CONTRASENA, MENSAJE_CONTRASENA } from '../auth/auth.dto';
import { AuthService } from '../auth/auth.service';
import { Roles, SoloEquipo, UsuarioActual, type Usuario } from '../auth/sesion';
import { Bd } from '../bd/bd.service';
import { exigirUuid } from '../comun/comun';
import { PagosService } from '../pagos/pagos.service';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

class MiembroDto {
  @Transform(recortar) @IsString() @Length(3, 120) nombre!: string;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(160)
  email!: string;
  @IsIn(['asesor', 'admin']) rol!: 'asesor' | 'admin';
  @IsString() @Matches(CONTRASENA, { message: MENSAJE_CONTRASENA }) contrasena!: string;
}

class CambioMiembroDto {
  @IsOptional() @IsIn(['asesor', 'admin']) rol?: 'asesor' | 'admin';
  @IsOptional() @IsBoolean() activo?: boolean;
}

/** El tablero interno: números del negocio, clientes y el equipo. */
@Controller('equipo')
@SoloEquipo()
export class EquipoController {
  constructor(
    private readonly bd: Bd,
    private readonly auth: AuthService,
    private readonly pagos: PagosService,
  ) {}

  @Get('resumen')
  async resumen() {
    const [conteos, ingresos, porVencer, enImplementacion, actividad] = await Promise.all([
      this.bd.uno<Record<string, number>>(
        `SELECT
           (SELECT count(*)::int FROM solicitudes WHERE estado = 'en_revision') AS solicitudes_revision,
           (SELECT count(*)::int FROM solicitudes WHERE estado = 'observada') AS solicitudes_observadas,
           (SELECT count(*)::int FROM solicitudes WHERE estado = 'borrador') AS solicitudes_borrador,
           (SELECT count(*)::int FROM suscripciones WHERE estado = 'activa') AS activas,
           (SELECT count(*)::int FROM suscripciones WHERE estado = 'vencida') AS vencidas,
           (SELECT count(*)::int FROM suscripciones WHERE estado = 'pendiente_pago') AS pendientes_pago,
           (SELECT count(*)::int FROM suscripciones WHERE estado = 'en_implementacion') AS en_implementacion,
           (SELECT count(*)::int FROM tickets WHERE estado IN ('abierto', 'en_progreso')) AS tickets_abiertos,
           (SELECT count(*)::int FROM usuarios WHERE rol = 'cliente') AS clientes`,
      ),
      this.bd.uno<{ mes: number; mes_anterior: number; mensual_recurrente: number }>(
        `SELECT
           COALESCE((SELECT sum(monto) FROM cobros WHERE estado = 'pagado'
                      AND pagado_en >= date_trunc('month', now())), 0)::float AS mes,
           COALESCE((SELECT sum(monto) FROM cobros WHERE estado = 'pagado'
                      AND pagado_en >= date_trunc('month', now()) - interval '1 month'
                      AND pagado_en < date_trunc('month', now())), 0)::float AS mes_anterior,
           COALESCE((SELECT sum(CASE WHEN ciclo = 'anual' THEN monto / 12 ELSE monto END)
                       FROM suscripciones WHERE estado IN ('activa', 'vencida')), 0)::float AS mensual_recurrente`,
      ),
      this.bd.consultar(
        `SELECT c.id, c.concepto, c.monto, c.vence_en, (c.vence_en - CURRENT_DATE) AS dias,
                s.id AS suscripcion_id, s.nombre_institucion, s.estado AS suscripcion_estado
           FROM cobros c JOIN suscripciones s ON s.id = c.suscripcion_id
          WHERE c.estado = 'pendiente' AND c.vence_en <= CURRENT_DATE + 7
            AND s.estado NOT IN ('cancelada', 'suspendida')
          ORDER BY c.vence_en LIMIT 10`,
      ),
      this.bd.consultar(
        `SELECT id, nombre_institucion, implementacion, actualizado_en FROM suscripciones
          WHERE estado = 'en_implementacion' ORDER BY actualizado_en LIMIT 10`,
      ),
      this.bd.consultar(
        `SELECT a.id, a.tipo, a.texto, a.creado_en, a.solicitud_id, a.suscripcion_id, u.nombre AS autor,
                COALESCE(s.nombre_institucion, so.nombre_institucion) AS institucion
           FROM actividad a
           LEFT JOIN usuarios u ON u.id = a.autor_id
           LEFT JOIN suscripciones s ON s.id = a.suscripcion_id
           LEFT JOIN solicitudes so ON so.id = a.solicitud_id
          ORDER BY a.creado_en DESC LIMIT 12`,
      ),
    ]);
    return {
      conteos,
      ingresos,
      porVencer,
      enImplementacion,
      actividad,
      pagos: { modo: this.pagos.modo, ipn: this.pagos.urlIpn, prueba: this.pagos.prueba },
    };
  }

  @Get('clientes')
  clientes() {
    return this.bd.consultar(
      `SELECT u.id, u.nombre, u.email, u.telefono, u.activo, u.creado_en, u.ultimo_acceso,
              (SELECT count(*)::int FROM solicitudes s WHERE s.cliente_id = u.id) AS solicitudes,
              (SELECT count(*)::int FROM suscripciones s WHERE s.cliente_id = u.id AND s.estado IN ('activa', 'vencida', 'en_implementacion')) AS servicios,
              (SELECT string_agg(DISTINCT s.nombre_institucion, ', ') FROM solicitudes s
                WHERE s.cliente_id = u.id AND s.nombre_institucion IS NOT NULL) AS instituciones
         FROM usuarios u WHERE u.rol = 'cliente'
        ORDER BY u.creado_en DESC LIMIT 1000`,
    );
  }

  @Get('miembros')
  miembros() {
    return this.bd.consultar(
      `SELECT id, nombre, email, telefono, rol, activo, creado_en, ultimo_acceso
         FROM usuarios WHERE rol IN ('asesor', 'admin') ORDER BY activo DESC, nombre`,
    );
  }

  @Roles('admin')
  @Post('miembros')
  crearMiembro(@Body() dto: MiembroDto) {
    return this.auth.crearUsuario({ ...dto, telefono: null });
  }

  @Roles('admin')
  @Patch('miembros/:id')
  async cambiarMiembro(@Param('id') id: string, @Body() dto: CambioMiembroDto, @UsuarioActual() yo: Usuario) {
    exigirUuid(id, 'el miembro');
    if (id === yo.id) throw new BadRequestException('No puedes cambiar tu propio rol ni desactivarte');
    const fila = await this.bd.uno(
      `UPDATE usuarios SET rol = COALESCE($2, rol), activo = COALESCE($3, activo)
        WHERE id = $1 AND rol IN ('asesor', 'admin')
        RETURNING id, nombre, email, rol, activo`,
      [id, dto.rol ?? null, dto.activo ?? null],
    );
    if (!fila) throw new NotFoundException('No encontramos ese miembro del equipo');
    if (dto.activo === false) await this.bd.ejecutar(`DELETE FROM sesiones WHERE usuario_id = $1`, [id]);
    return fila;
  }
}
