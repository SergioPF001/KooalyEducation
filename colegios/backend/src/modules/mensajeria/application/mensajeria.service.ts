import { Inject, Injectable } from '@nestjs/common';
import { In, IsNull } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { CacheService } from '../../../shared/cache/cache.service';
import {
  SALA,
  TiempoRealService,
} from '../../../shared/tiempo-real/tiempo-real.service';
import type { Actor } from '../../../shared/autorizacion/actor';
import { administra } from '../../../shared/autorizacion/actor';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import {
  armarPagina,
  decodificarCursor,
  normalizarLimite,
  type PaginaCursor,
} from '../../../shared/common/paginacion/cursor';
import {
  ArchivosService,
  type ArchivoResumen,
} from '../../archivos/application/archivos.service';
import {
  Conversacion,
  ConversacionParticipante,
  Mensaje,
  MensajeAdjunto,
  type TipoConversacion,
} from '../infrastructure/entities/mensajeria.entity';

export interface Participante {
  usuarioId: string;
  nombre: string;
  avatarUrl: string | null;
}

/** Lo que adjuntó el último mensaje: la lista lo muestra como una píldora. */
export interface AdjuntoUltimo {
  /** `imagen` si todos son imágenes; si hay algún otro archivo, `archivo`. */
  tipo: 'imagen' | 'archivo';
  cantidad: number;
}

/** Chat de la lista lateral, con lo justo para pintarlo. */
export interface ChatResumen {
  id: string;
  tipo: TipoConversacion;
  titulo: string;
  ultimoMensaje: string | null;
  ultimoMensajeEn: string | null;
  /** Quién lo escribió: la lista lo antepone como «Tú:» o con su nombre. */
  ultimoAutorId: string | null;
  ultimoAdjunto: AdjuntoUltimo | null;
  sinLeer: number;
  /** Sin avisos para quien pregunta; el hilo sigue abierto. */
  silenciada: boolean;
  /** Bloqueado por quien pregunta: puede leer, no puede escribir. */
  bloqueada: boolean;
  /**
   * Quiénes están dentro, uno mismo incluido.
   *
   * Viaja con el resumen y no en una llamada aparte porque la lista de chats
   * ya los necesita para pintar la pila de avatares: pedirlos después serían
   * tantas llamadas como conversaciones tenga el usuario.
   */
  participantes: Participante[];
}

/**
 * Un mensaje tal como lo pinta el portal.
 *
 * Es la entidad más sus adjuntos ya resueltos. Van juntos a propósito: una
 * conversación se lee de un tirón, y pedir después la ficha de cada archivo
 * serían tantas llamadas como adjuntos tenga el hilo abierto.
 */
export interface MensajeVista {
  id: string;
  conversacionId: string;
  autorId: string;
  cuerpo: string;
  respondeAId: string | null;
  enviadoEn: string;
  editadoEn: string | null;
  adjuntos: ArchivoResumen[];
}

/** Alguien a quien se le puede escribir. */
export interface Contacto {
  usuarioId: string;
  nombre: string;
  email: string;
  avatarUrl: string | null;
  /** Qué es de mí: «Docente de Física», «Apoderada de Carlos»… */
  relacion: string;
  /** Solo para apoderados: de qué hijo es docente o tutor. */
  alumnoId?: string;
  /** Nombre de pila de ese hijo, para agrupar la lista. */
  alumno?: string;
  /** Si es el tutor del aula de ese hijo. */
  esTutor?: boolean;
}

/**
 * El último mensaje visible de cada chat (`c`), con su autor y lo que
 * adjuntó. Un adjunto cuyo archivo se borró no cuenta, igual que en el hilo
 * (allí se omite en vez de romperlo).
 */
const ULTIMO_MENSAJE = `
  LEFT JOIN LATERAL (
    SELECT m.id, m.cuerpo, m.autor_id
      FROM mensajes m
     WHERE m.conversacion_id = c.id AND m.eliminado_en IS NULL
     ORDER BY m.enviado_en DESC, m.id DESC
     LIMIT 1
  ) ult ON true
  LEFT JOIN LATERAL (
    SELECT count(*)::int AS cantidad,
           bool_and(a.mime LIKE 'image/%') AS solo_imagenes
      FROM mensaje_adjuntos ma
      JOIN archivos a ON a.id = ma.archivo_id AND a.eliminado_en IS NULL
     WHERE ma.mensaje_id = ult.id AND ma.eliminado_en IS NULL
  ) adj ON true`;

interface FilaUltimo {
  ultimo_mensaje: string | null;
  ultimo_autor_id: string | null;
  adjuntos: number | null;
  solo_imagenes: boolean | null;
}

function adjuntoUltimo(fila: FilaUltimo): AdjuntoUltimo | null {
  return fila.adjuntos
    ? {
        tipo: fila.solo_imagenes ? 'imagen' : 'archivo',
        cantidad: fila.adjuntos,
      }
    : null;
}

@Injectable()
export class MensajeriaService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly tiempoReal: TiempoRealService,
    private readonly archivos: ArchivosService,
  ) {}

  /**
   * Los chats del usuario.
   *
   * El «sin leer» sale de comparar la marca de agua del participante con la
   * fecha de los mensajes, no de una tabla de lecturas: esa crecería con el
   * producto de mensajes por participantes.
   */
  async chatsDe(usuarioId: string): Promise<ChatResumen[]> {
    const filas: (FilaUltimo & {
      id: string;
      tipo: TipoConversacion;
      titulo: string | null;
      ultimo_mensaje_en: Date | null;
      sin_leer: string;
      otro_nombre: string | null;
      silenciada: boolean;
      bloqueada: boolean;
    })[] = await this.bd.consultar(
      `SELECT c.id, c.tipo, c.titulo, c.ultimo_mensaje_en,
              p.silenciada, p.bloqueada,
              ult.cuerpo AS ultimo_mensaje, ult.autor_id AS ultimo_autor_id,
              adj.cantidad AS adjuntos, adj.solo_imagenes,
              (SELECT COUNT(*) FROM mensajes m
                WHERE m.conversacion_id = c.id
                  AND m.eliminado_en IS NULL
                  AND m.autor_id <> $1
                  AND (p.leido_hasta IS NULL OR m.enviado_en > p.leido_hasta)) AS sin_leer,
              (SELECT u.nombres || ' ' || u.apellidos
                 FROM conversacion_participantes p2
                 JOIN usuarios u ON u.id = p2.usuario_id
                WHERE p2.conversacion_id = c.id AND p2.usuario_id <> $1
                LIMIT 1) AS otro_nombre
         FROM conversacion_participantes p
         JOIN conversaciones c ON c.id = p.conversacion_id
         ${ULTIMO_MENSAJE}
        WHERE p.usuario_id = $1
          AND p.salio_en IS NULL
          AND p.archivada = false
          AND c.eliminado_en IS NULL
        ORDER BY c.ultimo_mensaje_en DESC NULLS LAST
        LIMIT 100`,
      [usuarioId],
    );

    if (filas.length === 0) return [];

    /* Los participantes de todas las conversaciones en una sola consulta: uno
       por chat sería N+1 viajes para pintar una lista lateral. */
    const gente = await this.bd.consultar<{
      conversacion_id: string;
      usuario_id: string;
      nombre: string;
      avatar_url: string | null;
    }>(
      `SELECT p.conversacion_id, p.usuario_id,
              u.nombres || ' ' || u.apellidos AS nombre, u.avatar_url
         FROM conversacion_participantes p
         JOIN usuarios u ON u.id = p.usuario_id
        WHERE p.conversacion_id = ANY($1) AND p.salio_en IS NULL`,
      [filas.map((f) => f.id)],
    );

    const porChat = new Map<string, Participante[]>();
    for (const g of gente) {
      const lista = porChat.get(g.conversacion_id) ?? [];
      lista.push({
        usuarioId: g.usuario_id,
        nombre: g.nombre,
        avatarUrl: g.avatar_url,
      });
      porChat.set(g.conversacion_id, lista);
    }

    return filas.map((f) => ({
      id: f.id,
      tipo: f.tipo,
      /*
       * Una conversación directa se titula siempre con el nombre de la otra
       * persona, aunque tenga título guardado: un título fijo sale igual para
       * los dos lados, y entonces el docente ve su propio nombre en la lista
       * de sus chats. Solo los grupos tienen un título que vale para todos.
       */
      titulo:
        f.tipo === 'directa'
          ? (f.otro_nombre ?? 'Conversación')
          : (f.titulo ?? 'Grupo'),
      ultimoMensaje: f.ultimo_mensaje,
      ultimoMensajeEn: f.ultimo_mensaje_en?.toISOString() ?? null,
      ultimoAutorId: f.ultimo_autor_id,
      ultimoAdjunto: adjuntoUltimo(f),
      sinLeer: Number(f.sin_leer),
      silenciada: f.silenciada,
      bloqueada: f.bloqueada,
      participantes: porChat.get(f.id) ?? [],
    }));
  }

  /**
   * Índice de auditoría para administración. No añade al administrador como
   * participante ni permite enviar: conserva la separación entre supervisar
   * y conversar, y evita alterar los contadores de lectura de las familias.
   */
  async chatsDeCuentaParaAdmin(usuarioId: string): Promise<ChatResumen[]> {
    const filas = await this.bd.consultar<
      FilaUltimo & {
        id: string;
        tipo: TipoConversacion;
        titulo: string | null;
        ultimo_mensaje_en: Date | null;
      }
    >(
      `SELECT c.id, c.tipo, c.titulo, c.ultimo_mensaje_en,
              ult.cuerpo AS ultimo_mensaje, ult.autor_id AS ultimo_autor_id,
              adj.cantidad AS adjuntos, adj.solo_imagenes
         FROM conversacion_participantes objetivo
         JOIN conversaciones c ON c.id = objetivo.conversacion_id
         ${ULTIMO_MENSAJE}
        WHERE objetivo.usuario_id = $1 AND objetivo.salio_en IS NULL
          AND c.eliminado_en IS NULL
        ORDER BY c.ultimo_mensaje_en DESC NULLS LAST
        LIMIT 100`,
      [usuarioId],
    );
    if (filas.length === 0) return [];

    const gente = await this.bd.consultar<{
      conversacion_id: string;
      usuario_id: string;
      nombre: string;
      avatar_url: string | null;
    }>(
      `SELECT p.conversacion_id, p.usuario_id,
              u.nombres || ' ' || u.apellidos AS nombre, u.avatar_url
         FROM conversacion_participantes p
         JOIN usuarios u ON u.id = p.usuario_id
        WHERE p.conversacion_id = ANY($1) AND p.salio_en IS NULL`,
      [filas.map((f) => f.id)],
    );
    const porChat = new Map<string, Participante[]>();
    for (const persona of gente) {
      const lista = porChat.get(persona.conversacion_id) ?? [];
      lista.push({
        usuarioId: persona.usuario_id,
        nombre: persona.nombre,
        avatarUrl: persona.avatar_url,
      });
      porChat.set(persona.conversacion_id, lista);
    }
    return filas.map((fila) => ({
      id: fila.id,
      tipo: fila.tipo,
      titulo:
        fila.tipo === 'directa'
          ? (porChat.get(fila.id) ?? []).map((p) => p.nombre).join(' · ')
          : (fila.titulo ?? 'Grupo'),
      ultimoMensaje: fila.ultimo_mensaje,
      ultimoMensajeEn: fila.ultimo_mensaje_en?.toISOString() ?? null,
      ultimoAutorId: fila.ultimo_autor_id,
      ultimoAdjunto: adjuntoUltimo(fila),
      sinLeer: 0,
      silenciada: false,
      bloqueada: true,
      participantes: porChat.get(fila.id) ?? [],
    }));
  }

  /**
   * A quién puede escribir el actor.
   *
   * No es «todo el colegio»: un alumno escribe a sus docentes, un docente a
   * los alumnos que le tocan y a sus apoderados, y un apoderado a los docentes
   * de sus hijos. Abrir el directorio entero convertiría el chat en un canal
   * para que cualquiera contacte a cualquiera, que es justo lo que un colegio
   * no quiere.
   */
  async contactosDe(actor: Actor): Promise<Contacto[]> {
    if (actor.alumnoId) {
      return this.bd.consultar<Contacto>(
        `SELECT DISTINCT u.id AS "usuarioId",
                u.nombres || ' ' || u.apellidos AS nombre,
                u.email::text AS email, u.avatar_url AS "avatarUrl",
                'Docente de ' || c.nombre AS relacion
           FROM matriculas m
           JOIN asignaciones a ON a.aula_id = m.aula_id AND a.eliminado_en IS NULL
           JOIN cursos c  ON c.id = a.curso_id
           JOIN docentes d ON d.id = a.docente_id
           JOIN usuarios u ON u.id = d.usuario_id
          WHERE m.alumno_id = $1 AND m.estado = 'activa' AND m.eliminado_en IS NULL
          ORDER BY nombre`,
        [actor.alumnoId],
      );
    }

    if (actor.docenteId) {
      return this.bd.consultar<Contacto>(
        `SELECT DISTINCT u.id AS "usuarioId",
                u.nombres || ' ' || u.apellidos AS nombre,
                u.email::text AS email, u.avatar_url AS "avatarUrl",
                g.nombre || ' ' || au.letra AS relacion
           FROM asignaciones a
           JOIN aulas au  ON au.id = a.aula_id
           JOIN grados g  ON g.id = au.grado_id
           JOIN matriculas m ON m.aula_id = a.aula_id
                            AND m.estado = 'activa'
                            AND m.eliminado_en IS NULL
           JOIN alumnos al ON al.id = m.alumno_id
           JOIN usuarios u ON u.id = al.usuario_id
          WHERE a.docente_id = $1 AND a.eliminado_en IS NULL
          ORDER BY nombre`,
        [actor.docenteId],
      );
    }

    /* Los docentes de los cursos de cada hijo y el tutor de su aula. Sale una
       fila por docente y por hijo —con varios hijos, la familia necesita saber
       de cuál le habla cada uno—; quien dicta dos cursos al mismo hijo o es
       además su tutor aparece una sola vez, con todo junto. */
    if (actor.apoderadoId) {
      return this.bd.consultar<Contacto>(
        `WITH hijos AS (
           SELECT DISTINCT ON (m.alumno_id)
                  m.alumno_id, m.aula_id, au.tutor_docente_id,
                  split_part(ua.nombres, ' ', 1) AS hijo, g.nombre || ' ' || au.letra AS aula
             FROM apoderado_alumno v
             JOIN matriculas m ON m.alumno_id = v.alumno_id
                              AND m.estado = 'activa'
                              AND m.eliminado_en IS NULL
             JOIN aulas au ON au.id = m.aula_id AND au.eliminado_en IS NULL
             JOIN grados g ON g.id = au.grado_id
             JOIN anios_lectivos an ON an.id = au.anio_lectivo_id
                                  AND an.eliminado_en IS NULL
             JOIN alumnos al ON al.id = m.alumno_id
             JOIN usuarios ua ON ua.id = al.usuario_id
            WHERE v.apoderado_id = $1
              AND an.institucion_id = $2
              AND v.eliminado_en IS NULL
              AND v.desde <= CURRENT_DATE
              AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
            ORDER BY m.alumno_id, an.anio DESC
         ),
         papeles AS (
           SELECT h.alumno_id, h.tutor_docente_id AS docente_id, NULL::text AS curso
             FROM hijos h
            WHERE h.tutor_docente_id IS NOT NULL
           UNION
           SELECT h.alumno_id, a.docente_id, c.nombre
             FROM hijos h
             JOIN asignaciones a ON a.aula_id = h.aula_id AND a.eliminado_en IS NULL
             JOIN cursos c ON c.id = a.curso_id
         )
         SELECT u.id AS "usuarioId",
                u.nombres || ' ' || u.apellidos AS nombre,
                u.email::text AS email, u.avatar_url AS "avatarUrl",
                COALESCE(
                  'Docente de ' || string_agg(p.curso, ', ' ORDER BY p.curso),
                  'Tutor de ' || h.aula
                ) AS relacion,
                h.alumno_id AS "alumnoId",
                h.hijo AS alumno,
                bool_or(p.curso IS NULL) AS "esTutor"
           FROM papeles p
           JOIN hijos h ON h.alumno_id = p.alumno_id
           JOIN docentes d ON d.id = p.docente_id
           JOIN usuarios u ON u.id = d.usuario_id AND u.eliminado_en IS NULL
          GROUP BY u.id, u.nombres, u.apellidos, u.email, u.avatar_url,
                   h.alumno_id, h.hijo, h.aula
          ORDER BY h.hijo, "esTutor" DESC, nombre`,
        [actor.apoderadoId, actor.institucionId],
      );
    }

    /* Administración habla con todo el personal; no con los alumnos, que
       tienen a su tutor para eso. */
    return this.bd.consultar<Contacto>(
      `SELECT u.id AS "usuarioId",
              u.nombres || ' ' || u.apellidos AS nombre,
              u.email::text AS email, u.avatar_url AS "avatarUrl",
              COALESCE(d.especialidad, 'Personal') AS relacion
         FROM docentes d
         JOIN usuarios u ON u.id = d.usuario_id
        WHERE d.eliminado_en IS NULL
          AND u.institucion_id = $1 AND u.eliminado_en IS NULL
        ORDER BY nombre`,
      [actor.institucionId],
    );
  }

  /** Mensajes de un hilo, del más nuevo al más viejo, por cursor. */
  async mensajesDe(
    conversacionId: string,
    usuarioId: string,
    opciones: { limite?: number; cursor?: string },
  ): Promise<PaginaCursor<MensajeVista>> {
    await this.exigirParticipante(conversacionId, usuarioId);

    const limite = normalizarLimite(opciones.limite);
    const cursor = decodificarCursor(opciones.cursor);

    const consulta = this.uow
      .repositorio(Mensaje)
      .createQueryBuilder('m')
      .where('m.conversacion_id = :conversacionId', { conversacionId })
      .andWhere('m.eliminado_en IS NULL')
      .orderBy('m.enviado_en', 'DESC')
      .addOrderBy('m.id', 'DESC')
      .take(limite + 1);

    if (cursor) {
      consulta.andWhere('(m.enviado_en, m.id) < (:fecha, :id)', {
        fecha: cursor.fecha,
        id: cursor.id,
      });
    }

    const filas = await consulta.getMany();
    const pagina = armarPagina(filas, limite, (m) => ({
      fecha: m.enviadoEn,
      id: m.id,
    }));

    return {
      ...pagina,
      datos: await this.conAdjuntos(pagina.datos),
    };
  }

  /** Mismo historial paginado, pero sin la condición de participante. */
  async mensajesParaAdmin(
    conversacionId: string,
    opciones: { limite?: number; cursor?: string },
  ): Promise<PaginaCursor<MensajeVista>> {
    const limite = normalizarLimite(opciones.limite);
    const cursor = decodificarCursor(opciones.cursor);
    const consulta = this.uow
      .repositorio(Mensaje)
      .createQueryBuilder('m')
      .where('m.conversacion_id = :conversacionId', { conversacionId })
      .andWhere('m.eliminado_en IS NULL')
      .orderBy('m.enviado_en', 'DESC')
      .addOrderBy('m.id', 'DESC')
      .take(limite + 1);
    if (cursor) {
      consulta.andWhere('(m.enviado_en, m.id) < (:fecha, :id)', {
        fecha: cursor.fecha,
        id: cursor.id,
      });
    }
    const pagina = armarPagina(await consulta.getMany(), limite, (m) => ({
      fecha: m.enviadoEn,
      id: m.id,
    }));
    return { ...pagina, datos: await this.conAdjuntos(pagina.datos) };
  }

  /**
   * Resuelve los adjuntos de una tanda de mensajes.
   *
   * Dos consultas para toda la página —los enlaces y luego las fichas— en vez
   * de dos por mensaje. Se comprueba nada aquí: quien llega hasta este punto
   * ya pasó por `exigirParticipante`, y los adjuntos de un hilo son visibles
   * para quien está dentro.
   */
  private async conAdjuntos(
    mensajes: readonly Mensaje[],
  ): Promise<MensajeVista[]> {
    const vista = (m: Mensaje, adjuntos: ArchivoResumen[]): MensajeVista => ({
      id: m.id,
      conversacionId: m.conversacionId,
      autorId: m.autorId,
      cuerpo: m.cuerpo,
      respondeAId: m.respondeAId,
      enviadoEn: m.enviadoEn.toISOString(),
      editadoEn: m.editadoEn?.toISOString() ?? null,
      adjuntos,
    });

    if (mensajes.length === 0) return [];

    const enlaces = await this.uow.repositorio(MensajeAdjunto).find({
      where: {
        mensajeId: In(mensajes.map((m) => m.id)),
        eliminadoEn: IsNull(),
      },
    });

    if (enlaces.length === 0) return mensajes.map((m) => vista(m, []));

    const fichas = await this.archivos.resumenDe(
      enlaces.map((e) => e.archivoId),
    );
    const porArchivo = new Map(fichas.map((f) => [f.id, f]));

    const porMensaje = new Map<string, ArchivoResumen[]>();
    for (const enlace of enlaces) {
      const ficha = porArchivo.get(enlace.archivoId);
      /* El archivo pudo borrarse después de adjuntarse; el mensaje sigue
         valiendo, así que se omite el adjunto en vez de romper el hilo. */
      if (!ficha) continue;
      const lista = porMensaje.get(enlace.mensajeId) ?? [];
      lista.push(ficha);
      porMensaje.set(enlace.mensajeId, lista);
    }

    return mensajes.map((m) => vista(m, porMensaje.get(m.id) ?? []));
  }

  /**
   * Envía un mensaje.
   *
   * Aquí sí se emite por WebSocket desde el caso de uso y no por la bandeja de
   * salida: un chat necesita latencia de milisegundos, y pasar por el
   * despachador añadiría el intervalo de barrido. El precio es que un mensaje
   * podría no llegar en vivo si el socket falla —pero quedó guardado y aparece
   * al recargar—, y para un chat esa es la compensación correcta. Una nota o
   * un cargo no la aceptarían, y por eso sí van por eventos.
   */
  async enviar(
    datos: {
      conversacionId: string;
      cuerpo: string;
      respondeAId?: string;
      archivoIds?: string[];
    },
    actor: Actor,
  ): Promise<MensajeVista> {
    if (administra(actor, 'mensajeria')) {
      throw new SinPermiso(
        'Administración solo puede supervisar conversaciones',
      );
    }
    await this.exigirParticipante(datos.conversacionId, actor.usuarioId, {
      paraEscribir: true,
    });

    /*
     * Los adjuntos tienen que ser suyos. Sin esto, bastaría con mandar el
     * identificador de un archivo ajeno para que el guardián de mensajería
     * abriera la puerta después: uno se adjunta a sí mismo lo que no puede
     * ver y lo lee desde su propia conversación.
     */
    const adjuntos = await this.archivos.exigirPropios(
      datos.archivoIds ?? [],
      actor,
    );

    return this.uow.ejecutar(async (gestor) => {
      const mensaje = new Mensaje();
      mensaje.id = uuidv7();
      mensaje.conversacionId = datos.conversacionId;
      mensaje.autorId = actor.usuarioId;
      mensaje.cuerpo = datos.cuerpo;
      mensaje.respondeAId = datos.respondeAId ?? null;
      mensaje.enviadoEn = new Date();
      mensaje.editadoEn = null;

      await gestor.getRepository(Mensaje).save(mensaje);

      if (adjuntos.length > 0) {
        await gestor.getRepository(MensajeAdjunto).save(
          adjuntos.map((archivo) => {
            const fila = new MensajeAdjunto();
            fila.id = uuidv7();
            fila.mensajeId = mensaje.id;
            fila.archivoId = archivo.id;
            return fila;
          }),
        );
      }

      await gestor
        .getRepository(Conversacion)
        .update(
          { id: datos.conversacionId },
          { ultimoMensajeEn: mensaje.enviadoEn },
        );

      const fichas = await this.archivos.resumenDe(adjuntos.map((a) => a.id));

      this.tiempoReal.emitir(
        SALA.conversacion(datos.conversacionId),
        'mensaje',
        {
          id: mensaje.id,
          conversacionId: mensaje.conversacionId,
          autorId: mensaje.autorId,
          cuerpo: mensaje.cuerpo,
          enviadoEn: mensaje.enviadoEn.toISOString(),
          adjuntos: fichas,
        },
      );

      const otros = await this.participantesDe(
        datos.conversacionId,
        actor.usuarioId,
      );

      /* Además del aviso a la sala del hilo, cada otro participante recibe un
         toque en su canal personal: es lo que permite refrescar la lista
         lateral de chats de quien no tiene esta conversación abierta. */
      this.tiempoReal.emitirAVarias(
        otros.map((id) => SALA.usuario(id)),
        'chats:cambio',
        { conversacionId: datos.conversacionId },
      );
      /* Dirección supervisa el hilo sin convertirse en participante. El
         cliente administrativo recibe solo un aviso y vuelve a pedir la API. */
      this.tiempoReal.emitir(
        SALA.administracion(actor.institucionId),
        'sincronizacion:cambio',
        {
          tipo: 'mensajeria.mensaje_enviado',
          actorId: actor.usuarioId,
        },
      );

      await Promise.all(
        otros.map((id) =>
          this.cache.invalidar('mensaje.enviado', { usuario: id }),
        ),
      );

      return {
        id: mensaje.id,
        conversacionId: mensaje.conversacionId,
        autorId: mensaje.autorId,
        cuerpo: mensaje.cuerpo,
        respondeAId: mensaje.respondeAId,
        enviadoEn: mensaje.enviadoEn.toISOString(),
        editadoEn: null,
        adjuntos: fichas,
      };
    });
  }

  /**
   * Silenciar o archivar un chat.
   *
   * Es preferencia del participante, no de la conversación: silenciar para uno
   * no puede silenciar para los demás, y por eso vive en la fila que une al
   * usuario con el hilo. «Archivada» hace las veces de borrar: el historial
   * sigue ahí —hace falta si alguien reclama— pero desaparece de la lista.
   */
  async ajustarChat(
    conversacionId: string,
    usuarioId: string,
    cambios: { silenciada?: boolean; archivada?: boolean; bloqueada?: boolean },
  ): Promise<void> {
    await this.exigirParticipante(conversacionId, usuarioId);

    await this.uow
      .repositorio(ConversacionParticipante)
      .update({ conversacionId, usuarioId }, cambios);

    await this.cache.invalidar('mensajes.leidos', { usuario: usuarioId });

    /* Los demás dispositivos de quien lo ajustó —la web, la app— releen su
       lista al instante: silenciar en el teléfono se ve en la computadora. */
    this.tiempoReal.emitir(SALA.usuario(usuarioId), 'chats:cambio', {
      conversacionId,
    });
  }

  /** Abre —o recupera— la conversación directa entre dos personas. */
  async abrirDirecta(
    usuarioId: string,
    otroUsuarioId: string,
  ): Promise<Conversacion> {
    return this.uow.ejecutar(async (gestor) => {
      const existente: { id: string }[] = await gestor.query(
        `SELECT c.id
           FROM conversaciones c
           JOIN conversacion_participantes p1 ON p1.conversacion_id = c.id AND p1.usuario_id = $1
           JOIN conversacion_participantes p2 ON p2.conversacion_id = c.id AND p2.usuario_id = $2
          WHERE c.tipo = 'directa' AND c.eliminado_en IS NULL
          LIMIT 1`,
        [usuarioId, otroUsuarioId],
      );

      if (existente[0]) {
        const previa = await gestor
          .getRepository(Conversacion)
          .findOne({ where: { id: existente[0].id } });
        if (previa) return previa;
      }

      const conversacion = new Conversacion();
      conversacion.id = uuidv7();
      conversacion.tipo = 'directa';
      conversacion.titulo = null;
      conversacion.contextoTipo = null;
      conversacion.contextoId = null;
      conversacion.ultimoMensajeEn = null;

      await gestor.getRepository(Conversacion).save(conversacion);
      await gestor.getRepository(ConversacionParticipante).save(
        [usuarioId, otroUsuarioId].map((id) => {
          const p = new ConversacionParticipante();
          p.id = uuidv7();
          p.conversacionId = conversacion.id;
          p.usuarioId = id;
          p.leidoHasta = null;
          p.silenciada = false;
          p.archivada = false;
          p.salioEn = null;
          return p;
        }),
      );

      return conversacion;
    });
  }

  /** Mueve la marca de agua de lectura hasta ahora. */
  async marcarLeido(conversacionId: string, usuarioId: string): Promise<void> {
    await this.uow
      .repositorio(ConversacionParticipante)
      .update({ conversacionId, usuarioId }, { leidoHasta: new Date() });
    await this.cache.invalidar('mensajes.leidos', { usuario: usuarioId });

    /* Leer en el teléfono apaga el punto de «no leído» en la computadora, y
       al revés: los demás dispositivos de la cuenta releen su lista. */
    this.tiempoReal.emitir(SALA.usuario(usuarioId), 'chats:cambio', {
      conversacionId,
    });
  }

  private async exigirParticipante(
    conversacionId: string,
    usuarioId: string,
    opciones: { paraEscribir?: boolean } = {},
  ): Promise<void> {
    const participa = await this.uow
      .repositorio(ConversacionParticipante)
      .findOne({
        where: {
          conversacionId,
          usuarioId,
          salioEn: IsNull(),
          eliminadoEn: IsNull(),
        },
      });
    if (!participa) throw new SinPermiso('No participas en esa conversación');

    /* Leer sí, escribir no: el bloqueo no borra el historial, y el propio
       bloqueador tiene que poder consultarlo mientras decide. */
    if (opciones.paraEscribir && participa.bloqueada) {
      throw new ReglaViolada(
        'Bloqueaste esta conversación; desbloquéala para escribir',
      );
    }
  }

  private async participantesDe(
    conversacionId: string,
    excepto: string,
  ): Promise<string[]> {
    const filas = await this.uow
      .repositorio(ConversacionParticipante)
      .find({ where: { conversacionId, salioEn: IsNull() } });
    return filas.map((p) => p.usuarioId).filter((id) => id !== excepto);
  }
}
