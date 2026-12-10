import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { z } from 'zod';
import { AppConfig } from '../config/config.module';
import { BASE_DE_DATOS, type BaseDeDatos } from '../database/base-de-datos';
import { NoAutorizado } from '../common/errores/errores-dominio';
import type { Actor } from './actor';

const claimsSesion = z.object({
  sub: z.uuid(),
  ins: z.uuid(),
  sid: z.uuid(),
  fid: z.uuid(),
  exp: z.number().int().positive(),
  iat: z.number().int().positive(),
});

/** Una sola verificación de identidad, revocación y roles para HTTP y WebSocket. */
@Injectable()
export class ServicioSesionSegura {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
  ) {}

  async verificar(token: string): Promise<Actor> {
    let carga: z.infer<typeof claimsSesion>;
    try {
      carga = claimsSesion.parse(
        await this.jwt.verifyAsync(token, {
          secret: this.config.get('JWT_SECRETO'),
          algorithms: ['HS256'],
          issuer: 'kooaly-api',
          audience: 'kooaly-portales',
        }),
      );
    } catch {
      throw new NoAutorizado('Tu sesión expiró o no es válida');
    }

    // Sin caché de autorización: cerrar sesión, quitar permisos o suspender
    // una cuenta debe tener efecto en la siguiente petición a cualquier réplica.
    const filas = await this.bd.consultar<{
      es_super_admin: boolean;
      rol: string | null;
      permiso: string | null;
      alumno_id: string | null;
      docente_id: string | null;
      apoderado_id: string | null;
    }>(
      `SELECT u.es_super_admin, r.codigo AS rol,
              p.recurso || ':' || p.accion AS permiso,
              al.id AS alumno_id, d.id AS docente_id, ap.id AS apoderado_id
         FROM sesiones_acceso s
         JOIN usuarios u ON u.id = s.usuario_id
         LEFT JOIN usuario_roles ur ON ur.usuario_id = u.id
              AND ur.eliminado_en IS NULL AND ur.desde <= CURRENT_DATE
              AND (ur.hasta IS NULL OR ur.hasta >= CURRENT_DATE)
         LEFT JOIN roles r ON r.id = ur.rol_id
         LEFT JOIN rol_permisos rp ON rp.rol_id = r.id AND rp.eliminado_en IS NULL
         LEFT JOIN permisos p ON p.id = rp.permiso_id
         LEFT JOIN alumnos al ON al.usuario_id = u.id AND al.eliminado_en IS NULL
         LEFT JOIN docentes d ON d.usuario_id = u.id AND d.eliminado_en IS NULL
         LEFT JOIN apoderados ap ON ap.usuario_id = u.id AND ap.eliminado_en IS NULL
        WHERE s.id = $1 AND s.familia_id = $2 AND s.usuario_id = $3
          AND u.institucion_id = $4 AND u.estado = 'activo' AND u.eliminado_en IS NULL
          AND s.eliminado_en IS NULL AND s.expira_en > CURRENT_TIMESTAMP
          AND (s.revocado_en IS NULL OR s.motivo_revocacion = 'rotacion')
          AND EXISTS (SELECT 1 FROM sesiones_acceso vigente
                       WHERE vigente.familia_id = s.familia_id AND vigente.usuario_id = u.id
                         AND vigente.revocado_en IS NULL AND vigente.eliminado_en IS NULL
                         AND vigente.expira_en > CURRENT_TIMESTAMP)`,
      [carga.sid, carga.fid, carga.sub, carga.ins],
    );
    const primera = filas[0];
    if (!primera) throw new NoAutorizado('Tu sesión expiró o fue cerrada');
    const roles = [
      ...new Set(filas.flatMap((fila) => (fila.rol ? [fila.rol] : []))),
    ];
    return {
      usuarioId: carga.sub,
      institucionId: carga.ins,
      roles,
      permisos: new Set(
        filas.flatMap((fila) => (fila.permiso ? [fila.permiso] : [])),
      ),
      alumnoId: primera.alumno_id,
      docenteId: primera.docente_id,
      apoderadoId: primera.apoderado_id,
      superAdmin: roles.includes('admin') && primera.es_super_admin === true,
      familiaSesionId: carga.fid,
    };
  }
}
