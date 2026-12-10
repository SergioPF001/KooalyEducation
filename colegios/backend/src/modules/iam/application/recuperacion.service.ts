import { Inject, Injectable, Logger } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Usuario } from '../infrastructure/entities/usuario.entity';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { OtpService } from '../../../shared/correo/otp.service';
import {
  NoAutorizado,
  NoEncontrado,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import { AutenticacionService } from './autenticacion.service';

/**
 * Recuperación de contraseña mediante un código de un solo uso enviado por
 * correo. Mantiene respuesta indistinguible para cuentas conocidas y
 * desconocidas, para no convertir el flujo en un enumerador de usuarios.
 */
@Injectable()
export class RecuperacionService {
  private readonly log = new Logger('Recuperacion');

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly otp: OtpService,
    private readonly auth: AutenticacionService,
  ) {}

  /**
   * Emite el OTP si el correo pertenece a una cuenta activa. Nunca revela el
   * resultado: incluso un fallo del proveedor se registra internamente y la
   * respuesta pública se mantiene igual para evitar enumeración de cuentas.
   */
  async solicitar(email: string, ip: string | null): Promise<void> {
    const limpio = email.trim().toLowerCase();
    const usuario = await this.uow
      .repositorio(Usuario)
      .findOne({ where: { email: limpio, eliminadoEn: IsNull() } });
    if (!usuario?.puedeIngresar) return;

    try {
      await this.otp.emitir({
        destinatario: usuario.email,
        nombre: usuario.nombres,
        proposito: 'restablecer-contrasena',
        sujeto: usuario.id,
        ip,
        institucionId: usuario.institucionId,
      });
    } catch (error) {
      /* La ruta pública no filtra si el correo existe por diferencias de
         estado. La observabilidad conserva el incidente sin dejar datos de
         contacto completos en el registro. */
      this.log.error(
        `No se pudo iniciar recuperación para usuario ${usuario.id}: ${(error as Error).message}`,
      );
    }
    void ip; // Se conserva la firma HTTP; no se persiste PII adicional para este OTP.
  }

  async verificarCodigo(
    email: string,
    codigo: string,
  ): Promise<{ autorizacion: string }> {
    const usuario = await this.uow.repositorio(Usuario).findOne({
      where: { email: email.trim().toLowerCase(), eliminadoEn: IsNull() },
    });
    if (!usuario?.puedeIngresar) {
      throw new NoAutorizado('El código de seguridad es inválido o ya venció');
    }

    return {
      autorizacion: await this.otp.autorizarRestablecimientoContrasena(
        usuario.id,
        codigo,
      ),
    };
  }

  async restablecer(autorizacion: string, nueva: string): Promise<void> {
    const usuarioId =
      await this.otp.consumirAutorizacionRestablecimiento(autorizacion);
    await this.auth.restablecerContrasena(usuarioId, nueva);
  }

  /** Lo que queda por atender. Lo lee administración. */
  async pendientes(actor: Actor): Promise<
    {
      id: string;
      email: string;
      nombre: string | null;
      usuarioId: string | null;
      pedidaEn: string;
    }[]
  > {
    if (!actor.permisos.has('usuario:gestionar')) throw new SinPermiso();
    const filas = await this.bd.consultar<{
      id: string;
      email: string;
      nombre: string | null;
      usuario_id: string | null;
      creado_en: Date;
    }>(
      `SELECT s.id, s.email::text AS email, s.usuario_id,
              (u.nombres || ' ' || u.apellidos) AS nombre,
              s.creado_en
         FROM solicitudes_contrasena s
         JOIN usuarios u ON u.id = s.usuario_id
        WHERE s.atendida_en IS NULL AND s.eliminado_en IS NULL
          AND u.institucion_id = $1 AND u.eliminado_en IS NULL
        ORDER BY s.creado_en DESC
        LIMIT 100`,
      [actor.institucionId],
    );

    return filas.map((f) => ({
      id: f.id,
      email: f.email,
      nombre: f.nombre,
      usuarioId: f.usuario_id,
      pedidaEn: f.creado_en.toISOString(),
    }));
  }

  /** Marca la solicitud como resuelta; lo hace quien entregó la contraseña. */
  async marcarAtendida(solicitudId: string, actor: Actor): Promise<void> {
    if (!actor.permisos.has('usuario:gestionar')) throw new SinPermiso();
    const actualizadas = await this.bd.ejecutar(
      `UPDATE solicitudes_contrasena s
          SET atendida_en = CURRENT_TIMESTAMP, atendida_por = $3,
              actualizado_en = CURRENT_TIMESTAMP
        WHERE s.id = $1 AND s.eliminado_en IS NULL AND s.atendida_en IS NULL
          AND EXISTS (SELECT 1 FROM usuarios u WHERE u.id = s.usuario_id
                        AND u.institucion_id = $2 AND u.eliminado_en IS NULL)`,
      [solicitudId, actor.institucionId, actor.usuarioId],
    );
    if (!actualizadas) throw new NoEncontrado('solicitud de contraseña');
  }
}
