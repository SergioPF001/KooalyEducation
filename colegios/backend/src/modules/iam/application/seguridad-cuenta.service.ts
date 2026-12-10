import { Inject, Injectable, Logger } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  NoAutorizado,
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import { CorreoOtpColaService } from '../../../shared/correo/correo-otp-cola.service';
import { Usuario } from '../infrastructure/entities/usuario.entity';
import { ServicioContrasenas } from './servicio-contrasenas';
import { ProteccionInicioSesionService } from './proteccion-inicio-sesion.service';
import {
  describirAgente,
  normalizarIp,
  type TipoDispositivo,
} from './agente-usuario';
import {
  politicaDosPasos,
  usaDosPasos,
  type PoliticaDosPasos,
} from './politica-dos-pasos';

/** Lo que el perfil muestra en «Seguridad». */
export interface PreferenciasSeguridad {
  dosPasos: {
    /** Si se pide código al entrar, ya resuelta la política de la cuenta. */
    activo: boolean;
    /** Quién decide: la cuenta (`opcional`) o la regla del colegio. */
    politica: PoliticaDosPasos;
  };
  avisosInicioSesion: boolean;
}

/** Una sesión abierta: un dispositivo, con su cadena de refrescos entera. */
export interface SesionAbierta {
  /** La familia de refrescos: es lo que se cierra. */
  id: string;
  /** La sesión desde la que se está mirando la lista. */
  actual: boolean;
  tipo: TipoDispositivo;
  dispositivo: string;
  ip: string | null;
  iniciadaEn: string;
  /** El último refresco: el portal lo pide mientras se usa. */
  ultimaActividadEn: string;
}

/** Tope de la lista: más que eso ya no es una lista que alguien revise. */
const SESIONES_MAXIMAS = 50;

/**
 * La seguridad que cada cuenta maneja desde su perfil: el segundo factor, los
 * avisos de inicio de sesión y las sesiones abiertas.
 *
 * Todo se resuelve contra el actor de la petición: nadie lee ni cierra
 * sesiones de otra cuenta por aquí. Cerrar las de otro es cosa de
 * administración, desde Cuentas.
 */
@Injectable()
export class SeguridadCuentaService {
  private readonly log = new Logger('SeguridadCuenta');

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly contrasenas: ServicioContrasenas,
    private readonly proteccionInicio: ProteccionInicioSesionService,
    private readonly cola: CorreoOtpColaService,
  ) {}

  async preferencias(actor: Actor): Promise<PreferenciasSeguridad> {
    return this.describir(await this.usuarioDe(actor), actor.roles);
  }

  /**
   * Enciende o apaga la verificación en dos pasos.
   *
   * Apagarla pide la contraseña: si alguien se hizo con una sesión abierta,
   * no debe poder quitarle a la cuenta su segundo factor sin conocerla. Los
   * fallos cuentan para el mismo bloqueo que el inicio de sesión, así esta
   * ruta no sirve para probar contraseñas. Encenderla no pide nada: solo
   * endurece el acceso.
   */
  async cambiarDosPasos(
    actor: Actor,
    activo: boolean,
    contrasena: string | undefined,
    ip: string | null,
  ): Promise<PreferenciasSeguridad> {
    const usuario = await this.usuarioDe(actor);
    const politica = politicaDosPasos(usuario.email, actor.roles);
    if (politica === 'obligatoria') {
      throw new ReglaViolada(
        'La verificación en dos pasos es obligatoria en las cuentas con acceso administrativo.',
      );
    }
    if (politica === 'exenta') {
      throw new ReglaViolada(
        'La cuenta principal de administración entra sin verificación en dos pasos.',
      );
    }
    if (usuario.dosPasosActivo === activo) {
      return this.describir(usuario, actor.roles);
    }

    if (!activo) await this.exigirContrasena(usuario, contrasena, ip);
    await this.uow
      .repositorio(Usuario)
      .update({ id: usuario.id }, { dosPasosActivo: activo });
    usuario.dosPasosActivo = activo;
    return this.describir(usuario, actor.roles);
  }

  async cambiarAvisos(
    actor: Actor,
    activo: boolean,
  ): Promise<PreferenciasSeguridad> {
    const usuario = await this.usuarioDe(actor);
    if (usuario.avisosInicioSesion !== activo) {
      await this.uow
        .repositorio(Usuario)
        .update({ id: usuario.id }, { avisosInicioSesion: activo });
      usuario.avisosInicioSesion = activo;
    }
    return this.describir(usuario, actor.roles);
  }

  /**
   * Las sesiones abiertas de la cuenta, de la más reciente a la más antigua,
   * con la actual primero.
   *
   * Una sesión es una familia de refrescos: nace al iniciar sesión y cada
   * refresco agrega una fila y revoca la anterior. De cada familia vigente
   * se toma su última fila —la que dice la IP y la hora de la última
   * actividad— y la primera, que dice cuándo se entró.
   */
  async sesiones(actor: Actor): Promise<SesionAbierta[]> {
    const filas = await this.bd.consultar<{
      familia_id: string;
      ip: string | null;
      agente: string | null;
      ultima_actividad_en: Date;
      iniciada_en: Date;
    }>(
      `SELECT ultima.familia_id, ultima.ip, ultima.agente,
              ultima.creado_en AS ultima_actividad_en, inicio.iniciada_en
         FROM (SELECT DISTINCT ON (s.familia_id)
                      s.familia_id, s.ip, s.agente, s.creado_en
                 FROM sesiones_acceso s
                WHERE s.usuario_id = $1
                  AND s.revocado_en IS NULL AND s.eliminado_en IS NULL
                  AND s.expira_en > CURRENT_TIMESTAMP
                ORDER BY s.familia_id, s.creado_en DESC) ultima
         CROSS JOIN LATERAL (
              SELECT min(p.creado_en) AS iniciada_en
                FROM sesiones_acceso p
               WHERE p.familia_id = ultima.familia_id AND p.usuario_id = $1) inicio
        ORDER BY ultima.creado_en DESC
        LIMIT ${SESIONES_MAXIMAS}`,
      [actor.usuarioId],
    );

    return filas
      .map((fila) => {
        const dispositivo = describirAgente(fila.agente);
        return {
          id: fila.familia_id,
          actual: fila.familia_id === actor.familiaSesionId,
          tipo: dispositivo.tipo,
          dispositivo: dispositivo.descripcion,
          ip: normalizarIp(fila.ip),
          iniciadaEn: fila.iniciada_en.toISOString(),
          ultimaActividadEn: fila.ultima_actividad_en.toISOString(),
        };
      })
      .sort((a, b) => Number(b.actual) - Number(a.actual));
  }

  /**
   * Cierra una sesión de la cuenta: su refresco deja de servir y su token de
   * acceso cae en la siguiente petición, porque cada una comprueba que la
   * familia siga viva. Devuelve si era la sesión desde la que se pidió.
   */
  async cerrarSesion(actor: Actor, familiaId: string): Promise<boolean> {
    const cerradas = await this.bd.ejecutar(
      `UPDATE sesiones_acceso
          SET revocado_en = now(), motivo_revocacion = 'cierre',
              actualizado_en = now()
        WHERE familia_id = $1 AND usuario_id = $2
          AND revocado_en IS NULL AND eliminado_en IS NULL`,
      [familiaId, actor.usuarioId],
    );
    /* La de otra cuenta tampoco existe: no se distingue de una inventada. */
    if (cerradas === 0) throw new NoEncontrado('esa sesión abierta');
    return familiaId === actor.familiaSesionId;
  }

  /** Cierra todas las sesiones de la cuenta menos la actual. */
  async cerrarLasDemas(actor: Actor): Promise<number> {
    if (!actor.familiaSesionId) throw new NoAutorizado();
    const filas = await this.bd.consultar<{ familia_id: string }>(
      `WITH cerradas AS (
         UPDATE sesiones_acceso
            SET revocado_en = now(), motivo_revocacion = 'cierre',
                actualizado_en = now()
          WHERE usuario_id = $1 AND familia_id <> $2
            AND revocado_en IS NULL AND eliminado_en IS NULL
         RETURNING familia_id)
       SELECT DISTINCT familia_id FROM cerradas`,
      [actor.usuarioId, actor.familiaSesionId],
    );
    return filas.length;
  }

  /**
   * Avisa por correo de un inicio de sesión desde una IP que la cuenta nunca
   * había usado, si la cuenta no lo apagó.
   *
   * La sesión ya está creada cuando se llama: `familiaId` es la suya, y se
   * excluye para no encontrarse a sí misma. Nunca lanza: el aviso acompaña al
   * acceso, no lo condiciona, y una cola caída no puede dejar a nadie fuera.
   */
  async avisarSiIpNueva(
    usuario: Usuario,
    familiaId: string,
    datos: { ip: string | null; agente: string | null },
  ): Promise<void> {
    const ip = normalizarIp(datos.ip);
    if (!usuario.avisosInicioSesion || !ip) return;
    try {
      const conocida = await this.bd.uno<{ si: number }>(
        `SELECT 1 AS si
           FROM sesiones_acceso
          WHERE usuario_id = $1 AND ip = ANY($2::text[]) AND familia_id <> $3
          LIMIT 1`,
        [usuario.id, [ip, `::ffff:${ip}`], familiaId],
      );
      if (conocida || !this.cola.estaHabilitado) return;

      const institucion = await this.bd.uno<{ nombre: string }>(
        `SELECT nombre FROM instituciones WHERE id = $1 AND eliminado_en IS NULL`,
        [usuario.institucionId],
      );
      await this.cola.encolarAvisoInicioSesion({
        destinatario: usuario.email,
        nombre: usuario.nombres,
        institucionId: usuario.institucionId,
        nombreInstitucion: institucion?.nombre,
        cuando: Date.now(),
        dispositivo: describirAgente(datos.agente).descripcion,
        ip,
      });
    } catch (error) {
      this.log.warn(
        `No se pudo encolar el aviso de inicio de sesión: ${String(error)}`,
      );
    }
  }

  private describir(
    usuario: Usuario,
    roles: readonly string[],
  ): PreferenciasSeguridad {
    const politica = politicaDosPasos(usuario.email, roles);
    return {
      dosPasos: {
        activo: usaDosPasos(politica, usuario.dosPasosActivo),
        politica,
      },
      avisosInicioSesion: usuario.avisosInicioSesion,
    };
  }

  private async usuarioDe(actor: Actor): Promise<Usuario> {
    const usuario = await this.uow
      .repositorio(Usuario)
      .findOne({ where: { id: actor.usuarioId, eliminadoEn: IsNull() } });
    if (!usuario) throw new NoAutorizado();
    return usuario;
  }

  /**
   * Comprueba la contraseña de la cuenta antes de un cambio que la debilita.
   * Responde 422 y no 401: el portal lee un 401 como sesión vencida.
   */
  private async exigirContrasena(
    usuario: Usuario,
    contrasena: string | undefined,
    ip: string | null,
  ): Promise<void> {
    if (!contrasena) {
      throw new ReglaViolada('Confirma con tu contraseña para desactivarla.', {
        causa: 'contrasena_requerida',
      });
    }
    try {
      await this.proteccionInicio.exigirNoBloqueado(usuario.email, ip);
    } catch (error) {
      if (!(error instanceof NoAutorizado)) throw error;
      throw new ReglaViolada(
        'Demasiados intentos con una contraseña incorrecta. Espera unos minutos.',
        { causa: 'bloqueado' },
      );
    }
    if (
      !(await this.contrasenas.comprobar(contrasena, usuario.hashContrasena))
    ) {
      await this.proteccionInicio.registrarFallo(usuario.email, ip);
      throw new ReglaViolada('La contraseña no es correcta.', {
        causa: 'contrasena_incorrecta',
      });
    }
  }
}
