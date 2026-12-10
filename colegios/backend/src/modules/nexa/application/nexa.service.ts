import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import { v7 as uuidv7 } from 'uuid';
import type { Actor } from '../../../shared/autorizacion/actor';
import { PREFIJO_ROL_MODULO } from '../../../shared/autorizacion/modulos';
import { REDIS_CACHE } from '../../../shared/cache/cache.module';
import {
  DependenciaCaida,
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import { AppConfig } from '../../../shared/config/config.module';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { ClienteGemini, type TurnoIA } from './cliente-gemini';
import { HerramientasNexa } from './herramientas';
import {
  esquemaDeRespuesta,
  instruccionesDeNexa,
  procesarRespuesta,
  resolverSecciones,
  type PortalNexa,
  type SeccionPortal,
} from './guia-portales';

/** Una conversación en el historial. */
export interface ConversacionNexa {
  id: string;
  creadaEn: string;
  actualizadaEn: string;
  archivada: boolean;
  /** El comienzo de la última respuesta de Nexa, para reconocerla en la lista. */
  vistaPrevia: string;
}

export interface MensajeNexa {
  id: string;
  rol: 'usuario' | 'asistente';
  contenido: string;
  creadoEn: string;
  /** Cuánto tardó Nexa en responder; nulo en las preguntas. */
  pensamientoMs: number | null;
  /** Las secciones a las que Nexa sugiere ir, con su botón. */
  secciones: SeccionPortal[];
}

/** Un mensaje como sale de la base: las secciones, por id. */
type FilaMensaje = Omit<MensajeNexa, 'secciones'> & { secciones: string[] };

export interface RespuestaNexa {
  conversacion: ConversacionNexa;
  /** La pregunta y la respuesta, tal como quedaron guardadas. */
  mensajes: [MensajeNexa, MensajeNexa];
}

/** Cuántos mensajes anteriores se le pasan a Nexa: contexto sin desbordar. */
const HISTORIAL_MAXIMO = 20;

/**
 * Cuántas conversaciones guarda cada cuenta en cada portal. Las activas se
 * van reemplazando: al empezar una nueva, la que lleva más tiempo sin usarse
 * se elimina. Las archivadas son las que la persona eligió conservar, así
 * que nunca se eliminan solas: con el tope lleno, no se archiva otra.
 */
export const MAXIMO_ACTIVAS = 5;
export const MAXIMO_ARCHIVADAS = 5;

/** Lo que hace falta de una transacción para recortar el historial. */
interface Consultor {
  query: (sql: string, parametros?: unknown[]) => Promise<unknown>;
}
const VISTA_PREVIA = 160;

const COLUMNAS_CONVERSACION = `
  c.id,
  c.creado_en AS "creadaEn",
  c.actualizado_en AS "actualizadaEn",
  c.archivada_en IS NOT NULL AS archivada,
  COALESCE((
    SELECT left(m.contenido, ${VISTA_PREVIA})
      FROM nexa_mensajes m
     WHERE m.conversacion_id = c.id AND m.rol = 'asistente'
     ORDER BY m.creado_en DESC
     LIMIT 1
  ), '') AS "vistaPrevia"`;

const COLUMNAS_MENSAJE = `
  id, rol, contenido, creado_en AS "creadoEn", pensamiento_ms AS "pensamientoMs",
  secciones`;

/**
 * Nexa, la asistente de los portales.
 *
 * Cada cuenta ve solo sus conversaciones, y en cada portal las de ese
 * portal. La respuesta la da Gemini con el catálogo de secciones del portal:
 * Nexa explica dónde está cada cosa y sugiere a dónde ir, no ve los datos de
 * la cuenta y no contesta lo que no sea del portal. El nivel gratuito de
 * Gemini tiene cupo, así que hay uno por cuenta y por hora, aparte del
 * límite general.
 */
@Injectable()
export class NexaService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    @Inject(REDIS_CACHE) private readonly redis: Redis,
    private readonly config: AppConfig,
    private readonly gemini: ClienteGemini,
    private readonly herramientas: HerramientasNexa,
  ) {}

  async listar(
    actor: Actor,
    portal: PortalNexa,
    archivadas: boolean,
  ): Promise<ConversacionNexa[]> {
    this.exigirPortal(actor, portal);
    return this.bd.consultar<ConversacionNexa>(
      `SELECT ${COLUMNAS_CONVERSACION}
         FROM nexa_conversaciones c
        WHERE c.usuario_id = $1 AND c.institucion_id = $2 AND c.portal = $3
          AND c.eliminado_en IS NULL
          AND (c.archivada_en IS NOT NULL) = $4
        ORDER BY c.actualizado_en DESC
        LIMIT 100`,
      [actor.usuarioId, actor.institucionId, portal, archivadas],
    );
  }

  async mensajes(actor: Actor, id: string): Promise<MensajeNexa[]> {
    const portal = await this.exigirPropia(actor, id);
    const filas = await this.bd.consultar<FilaMensaje>(
      `SELECT ${COLUMNAS_MENSAJE}
         FROM nexa_mensajes
        WHERE conversacion_id = $1
        ORDER BY creado_en, rol DESC`,
      [id],
    );
    return filas.map((f) => this.conSecciones(portal, f));
  }

  /** Los ids guardados, como secciones con ruta y título. */
  private conSecciones(portal: PortalNexa, fila: FilaMensaje): MensajeNexa {
    return { ...fila, secciones: resolverSecciones(portal, fila.secciones) };
  }

  /**
   * Una pregunta a Nexa. Sin conversación, empieza una. La pregunta y la
   * respuesta se guardan juntas y solo si la respuesta llegó: si Gemini
   * falla, el portal muestra el motivo y reintentar no duplica nada.
   */
  async preguntar(
    actor: Actor,
    portal: PortalNexa,
    texto: string,
    conversacionId?: string,
  ): Promise<RespuestaNexa> {
    this.exigirPortal(actor, portal);
    const pregunta = texto.trim();
    if (!pregunta) throw new ReglaViolada('Escribí una pregunta para Nexa');

    let previos: TurnoIA[] = [];
    if (conversacionId) {
      await this.exigirPropia(actor, conversacionId, portal);
      const filas = await this.bd.consultar<{ rol: string; contenido: string }>(
        `SELECT rol, contenido FROM (
           SELECT rol, contenido, creado_en FROM nexa_mensajes
            WHERE conversacion_id = $1
            ORDER BY creado_en DESC, rol
            LIMIT ${HISTORIAL_MAXIMO}
         ) ultimos ORDER BY creado_en, rol DESC`,
        [conversacionId],
      );
      previos = filas.map((f) => ({
        rol: f.rol === 'asistente' ? 'asistente' : 'usuario',
        texto: f.contenido,
      }));
      /* La API pide que el historial empiece con una pregunta. */
      while (previos[0]?.rol === 'asistente') previos.shift();
    }

    await this.consumirCupo(actor);

    /* Lo que puede consultar lo decide el servidor: los datos de quien
       pregunta, y los del colegio solo la administración principal. */
    const { herramientas, colegio } = await this.herramientas.disponibles(
      actor,
      portal,
    );
    const inicio = Date.now();
    const crudo = await this.gemini.responderJson(
      instruccionesDeNexa(portal, {
        propios: herramientas.length > 0,
        colegio,
      }),
      [...previos, { rol: 'usuario', texto: pregunta }],
      esquemaDeRespuesta(portal),
      herramientas,
    );
    const pensamientoMs = Date.now() - inicio;
    const respuesta = procesarRespuesta(portal, crudo);
    /* Vino algo que no respeta el molde: para quien pregunta es lo mismo que
       no haber recibido respuesta. */
    if (!respuesta) throw new DependenciaCaida('Nexa', 'sin_respuesta');

    const id = conversacionId ?? uuidv7();
    const idPregunta = uuidv7();
    const idRespuesta = uuidv7();
    await this.uow.ejecutar(async (gestor) => {
      if (!conversacionId) {
        await gestor.query(
          `INSERT INTO nexa_conversaciones
             (id, institucion_id, usuario_id, portal, creado_por)
           VALUES ($1, $2, $3, $4, $3)`,
          [id, actor.institucionId, actor.usuarioId, portal],
        );
      }
      /* La respuesta va un instante después: el orden queda claro aunque
         las dos filas se escriban en la misma transacción. */
      await gestor.query(
        `INSERT INTO nexa_mensajes
           (id, conversacion_id, rol, contenido, creado_en, pensamiento_ms,
            secciones)
         VALUES ($1, $2, 'usuario', $3, clock_timestamp(), NULL, '{}'),
                ($4, $2, 'asistente', $5,
                 clock_timestamp() + interval '1 millisecond', $6, $7)`,
        [
          idPregunta,
          id,
          pregunta,
          idRespuesta,
          respuesta.texto,
          pensamientoMs,
          respuesta.secciones,
        ],
      );
      await gestor.query(
        `UPDATE nexa_conversaciones SET actualizado_en = now() WHERE id = $1`,
        [id],
      );
      /* Una conversación nueva puede pasar el tope: se va la más vieja. */
      if (!conversacionId)
        await this.recortarActivas(gestor, actor, portal, id);
    });

    const [conversacion] = await this.bd.consultar<ConversacionNexa>(
      `SELECT ${COLUMNAS_CONVERSACION} FROM nexa_conversaciones c WHERE c.id = $1`,
      [id],
    );
    const guardados = (
      await this.bd.consultar<FilaMensaje>(
        `SELECT ${COLUMNAS_MENSAJE} FROM nexa_mensajes WHERE id = ANY($1::uuid[])
          ORDER BY creado_en`,
        [[idPregunta, idRespuesta]],
      )
    ).map((f) => this.conSecciones(portal, f));
    return { conversacion, mensajes: [guardados[0], guardados[1]] };
  }

  /**
   * Archiva o desarchiva. Archivar con el tope lleno no se puede: la cuenta
   * en el mismo `UPDATE` evita que dos clics seguidos pasen los dos.
   * Desarchivar la vuelve activa: si ya había el tope, se reemplaza la activa
   * más vieja, nunca la que se está recuperando.
   */
  async archivar(actor: Actor, id: string, archivada: boolean): Promise<void> {
    const portal = await this.exigirPropia(actor, id);
    if (archivada) {
      const [actual] = await this.bd.consultar<{ archivada: boolean }>(
        `SELECT archivada_en IS NOT NULL AS archivada FROM nexa_conversaciones WHERE id = $1`,
        [id],
      );
      if (actual?.archivada) return;
      /* Va dentro de un SELECT: un UPDATE suelto devuelve [filas, cantidad]
         y no se podría saber si archivó. */
      const hechas = await this.bd.consultar<{ id: string }>(
        `WITH hechas AS (
           UPDATE nexa_conversaciones c
              SET archivada_en = now()
            WHERE c.id = $1 AND c.archivada_en IS NULL
              AND (SELECT count(*) FROM nexa_conversaciones o
                    WHERE o.usuario_id = $2 AND o.institucion_id = $3 AND o.portal = $4
                      AND o.eliminado_en IS NULL AND o.archivada_en IS NOT NULL) < $5
            RETURNING c.id
         )
         SELECT id FROM hechas`,
        [id, actor.usuarioId, actor.institucionId, portal, MAXIMO_ARCHIVADAS],
      );
      if (!hechas.length) {
        throw new ReglaViolada(
          `Ya tenés ${MAXIMO_ARCHIVADAS} conversaciones archivadas. Eliminá una para archivar esta.`,
          { causa: 'archivadas_llenas', maximo: MAXIMO_ARCHIVADAS },
        );
      }
      return;
    }
    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE nexa_conversaciones SET archivada_en = NULL WHERE id = $1`,
        [id],
      );
      await this.recortarActivas(gestor, actor, portal, id);
    });
  }

  /**
   * Deja como mucho `MAXIMO_ACTIVAS` conversaciones activas: elimina las que
   * llevan más tiempo sin usarse. `conservar` —la recién empezada o la recién
   * desarchivada— queda siempre.
   */
  private async recortarActivas(
    consultor: Consultor,
    actor: Actor,
    portal: PortalNexa,
    conservar: string,
  ): Promise<void> {
    await consultor.query(
      `UPDATE nexa_conversaciones SET eliminado_en = now()
        WHERE id IN (
          SELECT id FROM nexa_conversaciones
           WHERE usuario_id = $1 AND institucion_id = $2 AND portal = $3
             AND eliminado_en IS NULL AND archivada_en IS NULL AND id <> $4
           ORDER BY actualizado_en DESC, creado_en DESC
           OFFSET $5
        )`,
      [
        actor.usuarioId,
        actor.institucionId,
        portal,
        conservar,
        MAXIMO_ACTIVAS - 1,
      ],
    );
  }

  async eliminar(actor: Actor, id: string): Promise<void> {
    await this.exigirPropia(actor, id);
    await this.bd.consultar(
      `UPDATE nexa_conversaciones SET eliminado_en = now() WHERE id = $1`,
      [id],
    );
  }

  /** Cada portal, solo para quien entra a él. */
  private exigirPortal(actor: Actor, portal: PortalNexa): void {
    const roles = actor.roles;
    const puede =
      portal === 'admin'
        ? actor.superAdmin ||
          roles.some(
            (r) =>
              r === 'admin' ||
              r === 'tesoreria' ||
              r.startsWith(PREFIJO_ROL_MODULO),
          )
        : roles.includes(portal);
    if (!puede) throw new SinPermiso('No tenés acceso a Nexa en este portal');
  }

  /** La conversación existe, no está eliminada y es de quien pregunta. */
  private async exigirPropia(
    actor: Actor,
    id: string,
    portal?: PortalNexa,
  ): Promise<PortalNexa> {
    const [fila] = await this.bd.consultar<{ portal: string }>(
      `SELECT portal FROM nexa_conversaciones
        WHERE id = $1 AND usuario_id = $2 AND institucion_id = $3
          AND eliminado_en IS NULL`,
      [id, actor.usuarioId, actor.institucionId],
    );
    if (!fila || (portal && fila.portal !== portal)) {
      throw new NoEncontrado('la conversación', id);
    }
    return fila.portal as PortalNexa;
  }

  /**
   * El cupo de preguntas por cuenta y por hora. Se cuenta antes de llamar a
   * Gemini: quien insiste con una pregunta que falla también lo gasta, que
   * es justo lo que el cupo quiere frenar.
   */
  private async consumirCupo(actor: Actor): Promise<void> {
    const limite = this.config.get('NEXA_PREGUNTAS_POR_HORA');
    const horaMs = 3_600_000;
    const ventana = Math.floor(Date.now() / horaMs);
    const clave = `nexa:cupo:${actor.usuarioId}:${ventana}`;
    const usadas = Number(
      await this.redis.eval(
        "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('PEXPIRE',KEYS[1],ARGV[1]) end; return n",
        1,
        clave,
        horaMs,
      ),
    );
    if (usadas > limite) {
      const minutos = Math.max(
        1,
        Math.ceil(((ventana + 1) * horaMs - Date.now()) / 60_000),
      );
      throw new ReglaViolada('Hiciste muchas preguntas seguidas', {
        causa: 'limite',
        minutos,
      });
    }
  }
}
