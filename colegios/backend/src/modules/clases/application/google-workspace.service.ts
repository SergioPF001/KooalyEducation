import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Actor } from '../../../shared/autorizacion/actor';
import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { GoogleAuthService } from '../infrastructure/google-auth.service';
import { GoogleCalendarService } from '../infrastructure/google-calendar.service';
import {
  ALCANCES_WORKSPACE,
  clasificarErrorGoogle,
  esDelDominio,
  normalizarDominio,
  textoDe,
  type MotivoFalloGoogle,
} from './google-workspace.reglas';

/** Lo que ve el administrador del colegio en Configuración. */
export interface EstadoGoogleWorkspace {
  /** Si Kooaly tiene configurada su cuenta de servicio en el servidor. */
  disponible: boolean;
  /** El ID de cliente que se pega en la consola de Google del colegio. */
  clienteId: string | null;
  /** Los permisos, en el orden en que se pegan. */
  permisos: string[];
  dominio: string | null;
  /** La última prueba de conexión que salió bien. */
  verificadoEn: string | null;
  /** El último fallo al crear una clase con el Workspace del colegio. */
  ultimoError: string | null;
  ultimoErrorEn: string | null;
  /** Cuántos docentes activos hay y cuántos usan un correo del dominio. */
  docentes: { total: number; conDominio: number };
}

export interface ResultadoPruebaGoogle {
  ok: boolean;
  /** La cuenta con que se probó. */
  correo: string;
  mensaje: string;
  motivo?: MotivoFalloGoogle;
  verificadoEn: string | null;
}

interface FilaWorkspace {
  google_dominio: string | null;
  google_verificado_en: Date | null;
  google_error: string | null;
  google_error_en: Date | null;
}

/**
 * El Google Workspace de cada colegio.
 *
 * El administrador del colegio autoriza la cuenta de servicio de Kooaly en
 * su consola de Google —delegación de todo el dominio— y aquí escribe su
 * dominio y prueba la conexión. Desde ahí, cada clase en vivo se crea en el
 * calendario de su docente, que queda como anfitrión de la reunión.
 *
 * Kooaly solo actúa como usuarios de ese colegio con un correo de ese
 * dominio. La autorización de Google alcanza a todo el dominio, así que el
 * límite lo pone este servicio. Y un dominio pertenece a un solo colegio
 * (índice único en la base), para que nadie se atribuya el de otro.
 */
@Injectable()
export class GoogleWorkspaceService {
  private readonly log = new Logger('GoogleWorkspace');

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly google: GoogleAuthService,
    private readonly calendario: GoogleCalendarService,
  ) {}

  async estado(institucionId: string): Promise<EstadoGoogleWorkspace> {
    const fila = await this.fila(institucionId);
    const docentes = await this.bd.uno<{ total: string; con_dominio: string }>(
      `SELECT count(*) AS total,
              count(*) FILTER (WHERE $2::text IS NOT NULL AND lower(u.email) LIKE '%@' || $2) AS con_dominio
         FROM docentes d
         JOIN usuarios u ON u.id = d.usuario_id
        WHERE u.institucion_id = $1 AND u.estado = 'activo'
          AND u.eliminado_en IS NULL AND d.eliminado_en IS NULL`,
      [institucionId, fila.google_dominio],
    );
    return {
      disponible: this.google.delegacionDisponible,
      clienteId: this.google.clienteIdDelegacion,
      permisos: [...ALCANCES_WORKSPACE],
      dominio: fila.google_dominio,
      verificadoEn: fila.google_verificado_en?.toISOString() ?? null,
      ultimoError: fila.google_error,
      ultimoErrorEn: fila.google_error_en?.toISOString() ?? null,
      docentes: {
        total: Number(docentes?.total ?? 0),
        conDominio: Number(docentes?.con_dominio ?? 0),
      },
    };
  }

  /**
   * Guarda el dominio. Si cambia, la conexión vuelve a quedar sin verificar:
   * la autorización es por dominio y hay que probarla otra vez.
   */
  async guardarDominio(
    actor: Actor,
    entrada: string,
  ): Promise<EstadoGoogleWorkspace> {
    const dominio = normalizarDominio(entrada);
    try {
      await this.bd.consultar(
        `UPDATE instituciones
            SET google_verificado_en = CASE WHEN google_dominio IS DISTINCT FROM $2 THEN NULL ELSE google_verificado_en END,
                google_error = CASE WHEN google_dominio IS DISTINCT FROM $2 THEN NULL ELSE google_error END,
                google_error_en = CASE WHEN google_dominio IS DISTINCT FROM $2 THEN NULL ELSE google_error_en END,
                google_dominio = $2,
                actualizado_en = now()
          WHERE id = $1`,
        [actor.institucionId, dominio],
      );
    } catch (causa) {
      if ((causa as { code?: string }).code === '23505') {
        throw new ReglaViolada(
          `El dominio ${dominio} ya está conectado a otro colegio en Kooaly. Si es el de tu colegio, escríbenos a soporte.`,
        );
      }
      throw causa;
    }
    return this.estado(actor.institucionId);
  }

  /** Desconecta el Workspace: las clases vuelven a la cuenta de Kooaly. */
  async quitar(actor: Actor): Promise<EstadoGoogleWorkspace> {
    await this.bd.consultar(
      `UPDATE instituciones
          SET google_dominio = NULL, google_verificado_en = NULL,
              google_error = NULL, google_error_en = NULL, actualizado_en = now()
        WHERE id = $1`,
      [actor.institucionId],
    );
    return this.estado(actor.institucionId);
  }

  /**
   * Prueba la conexión como una cuenta del colegio: crea un evento con Meet
   * en su calendario y lo borra. Sin correo, se prueba con quien la pide si
   * su correo es del dominio, o con el primer docente que lo tenga.
   */
  async probar(actor: Actor, correo?: string): Promise<ResultadoPruebaGoogle> {
    if (!this.google.delegacionDisponible) {
      throw new ReglaViolada(
        'Kooaly todavía no activó la conexión con Google Workspace en el servidor. Escríbenos a soporte.',
      );
    }
    const { google_dominio: dominio } = await this.fila(actor.institucionId);
    if (!dominio) {
      throw new ReglaViolada(
        'Primero guarda el dominio de tu Google Workspace.',
      );
    }
    const cuenta = await this.cuentaDePrueba(actor, dominio, correo);

    try {
      await this.calendario.probarDelegacion(cuenta);
    } catch (causa) {
      const { motivo, mensaje } = clasificarErrorGoogle(causa);
      this.log.warn(
        `Prueba de Google Workspace fallida (${dominio}, ${cuenta}): ${textoDe(causa)}`,
      );
      await this.bd.consultar(
        `UPDATE instituciones SET google_verificado_en = NULL WHERE id = $1`,
        [actor.institucionId],
      );
      return { ok: false, correo: cuenta, mensaje, motivo, verificadoEn: null };
    }

    const fila = await this.bd.uno<{ verificado: Date }>(
      `UPDATE instituciones
          SET google_verificado_en = now(), google_error = NULL, google_error_en = NULL
        WHERE id = $1
        RETURNING google_verificado_en AS verificado`,
      [actor.institucionId],
    );
    return {
      ok: true,
      correo: cuenta,
      mensaje: `Conexión correcta: Kooaly creó y borró una reunión de prueba en el calendario de ${cuenta}.`,
      verificadoEn: fila?.verificado.toISOString() ?? null,
    };
  }

  /**
   * Con qué cuenta se crea la clase de un docente: la suya, si el colegio
   * conectó y verificó su Workspace y su correo es de ese dominio; si no,
   * nulo, y la clase usa la cuenta organizadora de Kooaly.
   */
  async organizadorPara(
    institucionId: string,
    correoDocente: string | null | undefined,
  ): Promise<string | null> {
    if (!this.google.delegacionDisponible || !correoDocente) return null;
    const fila = await this.fila(institucionId);
    if (!fila.google_dominio || !fila.google_verificado_en) return null;
    return esDelDominio(correoDocente, fila.google_dominio)
      ? correoDocente.trim().toLowerCase()
      : null;
  }

  /** Una clase no pudo crearse con el Workspace del colegio: se le cuenta. */
  async registrarFallo(institucionId: string, mensaje: string): Promise<void> {
    await this.bd.consultar(
      `UPDATE instituciones SET google_error = $2, google_error_en = now() WHERE id = $1`,
      [institucionId, mensaje.slice(0, 300)],
    );
  }

  /** Volvió a funcionar: se borra el aviso, si había. */
  async registrarExito(institucionId: string): Promise<void> {
    await this.bd.consultar(
      `UPDATE instituciones SET google_error = NULL, google_error_en = NULL
        WHERE id = $1 AND google_error IS NOT NULL`,
      [institucionId],
    );
  }

  private async fila(institucionId: string): Promise<FilaWorkspace> {
    const fila = await this.bd.uno<FilaWorkspace>(
      `SELECT google_dominio, google_verificado_en, google_error, google_error_en
         FROM instituciones WHERE id = $1`,
      [institucionId],
    );
    return (
      fila ?? {
        google_dominio: null,
        google_verificado_en: null,
        google_error: null,
        google_error_en: null,
      }
    );
  }

  /**
   * La cuenta con que se prueba. Siempre un usuario activo de este colegio y
   * con correo del dominio: nunca un correo cualquiera del Workspace.
   */
  private async cuentaDePrueba(
    actor: Actor,
    dominio: string,
    pedido?: string,
  ): Promise<string> {
    if (pedido) {
      const correo = pedido.trim().toLowerCase();
      if (!esDelDominio(correo, dominio)) {
        throw new ReglaViolada(`Usa un correo @${dominio}.`);
      }
      const existe = await this.bd.uno(
        `SELECT 1 FROM usuarios
          WHERE institucion_id = $1 AND lower(email) = $2
            AND estado = 'activo' AND eliminado_en IS NULL`,
        [actor.institucionId, correo],
      );
      if (!existe) {
        throw new ReglaViolada(
          `${correo} no es un usuario activo de tu colegio en Kooaly.`,
        );
      }
      return correo;
    }

    const propio = await this.bd.uno<{ email: string }>(
      `SELECT email FROM usuarios WHERE id = $1`,
      [actor.usuarioId],
    );
    if (propio && esDelDominio(propio.email, dominio)) {
      return propio.email.trim().toLowerCase();
    }

    const docente = await this.bd.uno<{ email: string }>(
      `SELECT u.email
         FROM docentes d
         JOIN usuarios u ON u.id = d.usuario_id
        WHERE u.institucion_id = $1 AND u.estado = 'activo'
          AND u.eliminado_en IS NULL AND d.eliminado_en IS NULL
          AND lower(u.email) LIKE '%@' || $2
        ORDER BY u.nombres, u.apellidos
        LIMIT 1`,
      [actor.institucionId, dominio],
    );
    if (!docente) {
      throw new ReglaViolada(
        `Ningún docente ni tu propia cuenta usa un correo @${dominio} en Kooaly. Escribe el correo de un docente para probar.`,
      );
    }
    return docente.email.trim().toLowerCase();
  }
}
