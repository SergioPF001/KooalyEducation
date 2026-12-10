import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { esAdmin, type Actor } from '../../../shared/autorizacion/actor';
import { CacheService } from '../../../shared/cache/cache.service';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { Despachador } from '../../../shared/eventos/despachador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import {
  ForoCategoria,
  ForoPost,
  ForoPostCategoria,
  ForoRespuesta,
  ForoVoto,
} from '../infrastructure/entities/foro.entity';

/** Publicación tal como la pinta el listado del foro. */
export interface PostResumen {
  id: string;
  titulo: string;
  cuerpo: string;
  autorNombre: string;
  /** Quien escribe es docente: la interfaz lo destaca con su rótulo. */
  autorEsDocente: boolean;
  votos: number;
  respuestas: number;
  fijado: boolean;
  creadoEn: string;
  categorias: string[];
  /** Si quien pregunta ya votó; el botón sale marcado. */
  votado: boolean;
  /** Si quien mira es el tutor del aula: puede fijar y borrar. */
  puedoModerar: boolean;
}

export interface RespuestaDetalle {
  id: string;
  /** La respuesta a la que contesta; nula si contesta al tema. */
  respondeAId: string | null;
  autorNombre: string;
  autorEsDocente: boolean;
  cuerpo: string;
  votos: number;
  creadoEn: string;
  votado: boolean;
}

export interface PostDetalle extends PostResumen {
  autorId: string;
  cerrado: boolean;
  /** Plano y en orden de llegada; la pantalla lo arma en árbol. */
  hilo: RespuestaDetalle[];
}

/* Lo que se guarda en Redis: lo mismo para todos los del aula. Lo que depende
   de quién mira —si votó, si modera— se agrega después de leerlo. */
type TemaEnCache = Omit<PostResumen, 'votado' | 'puedoModerar'>;
type RespuestaEnCache = Omit<RespuestaDetalle, 'votado'>;
interface HiloEnCache extends TemaEnCache {
  autorId: string;
  aulaId: string;
  cerrado: boolean;
  hilo: RespuestaEnCache[];
}

@Injectable()
export class ComunidadService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly alcance: AlcanceService,
    private readonly publicador: Publicador,
    private readonly despachador: Despachador,
    private readonly cache: CacheService,
  ) {}

  /**
   * ¿Puede moderar el foro de esta aula? Su tutor, y la administración.
   *
   * Moderar es fijar temas y borrar lo que se publicó. Un docente que dicta
   * en el aula pero no es su tutor no entra al foro, así que menos modera.
   */
  private async puedeModerar(actor: Actor, aulaId: string): Promise<boolean> {
    if (esAdmin(actor)) return true;
    if (!actor.docenteId) return false;
    const filas: unknown[] = await this.bd.consultar(
      `SELECT 1 FROM aulas
        WHERE id = $1 AND tutor_docente_id = $2 AND eliminado_en IS NULL`,
      [aulaId, actor.docenteId],
    );
    return filas.length > 0;
  }

  private async exigirModerador(actor: Actor, aulaId: string): Promise<void> {
    if (!(await this.puedeModerar(actor, aulaId))) {
      throw new SinPermiso('Solo el tutor del aula puede moderar su foro');
    }
  }

  /** Lo votado por el actor entre estos ids, en una sola consulta. */
  private async votadosPor(actor: Actor, ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const filas: { objetivo_id: string }[] = await this.bd.consultar(
      `SELECT objetivo_id FROM foro_votos
        WHERE usuario_id = $1 AND objetivo_id = ANY($2::uuid[])
          AND eliminado_en IS NULL`,
      [actor.usuarioId, ids],
    );
    return new Set(filas.map((f) => f.objetivo_id));
  }

  /**
   * Tras escribir: tira la caché del foro del aula.
   *
   * Sube la versión, no borra claves —así lo hace `CacheService`—, y va
   * después de confirmar la transacción: invalidar antes dejaría una ventana
   * en la que otro lector vuelve a cachear el dato viejo.
   */
  private invalidarForo(aulaId: string): Promise<void> {
    return this.cache.invalidar('foro.modificado', { foro: aulaId });
  }

  /** El aula de un post; también sirve de comprobación de que existe. */
  private async aulaDelPost(postId: string): Promise<string | null> {
    const [fila] = await this.bd.consultar<{ aula_id: string }>(
      `SELECT aula_id FROM foro_posts WHERE id = $1 AND eliminado_en IS NULL`,
      [postId],
    );
    return fila?.aula_id ?? null;
  }

  /**
   * Resuelve a qué aula se refiere la petición.
   *
   * Si viene un `aulaId` explícito, se valida el acceso real. Si no, se
   * resuelve por `misAulasDe`: sin aulas, `null` —quien llama decide si eso
   * es «lista vacía» o un error, según si es lectura o escritura—; con más de
   * una —solo le pasa a un docente tutor de varias secciones— hace falta que
   * el cliente elija, así que se corta acá con un error claro en vez de
   * adivinar una.
   */
  private async resolverAula(
    actor: Actor,
    aulaId?: string,
  ): Promise<string | null> {
    if (aulaId) {
      await this.alcance.exigirAccesoAula(actor, aulaId);
      return aulaId;
    }

    const aulas = await this.alcance.misAulasDe(actor);
    if (aulas.length === 0) return null;
    if (aulas.length > 1) {
      throw new ReglaViolada(
        'Tienes más de un aula asociada; especifica aulaId',
      );
    }
    return aulas[0].aulaId;
  }

  /** Las aulas del actor, para el selector del foro cuando hay más de una. */
  async misAulas(actor: Actor): Promise<{ aulaId: string; nombre: string }[]> {
    return this.alcance.misAulasDe(actor);
  }

  /** Listado del foro, ordenado por lo fijado y luego por actividad o votos. */
  async listar(
    actor: Actor,
    opciones: {
      aulaId?: string;
      categoriaId?: string;
      orden?: 'reciente' | 'votados';
      limite?: number;
    },
  ): Promise<PostResumen[]> {
    const aulaId = await this.resolverAula(actor, opciones.aulaId);
    if (!aulaId) return [];

    const limite = Math.min(opciones.limite ?? 30, 100);
    const orden = opciones.orden === 'votados' ? 'votados' : 'reciente';

    const temas = await this.cache.envolver({
      lectura: 'foro:temas',
      de: { foro: aulaId },
      partes: [orden, opciones.categoriaId ?? 'todas', limite],
      cargar: () =>
        this.cargarTemas(aulaId, orden, opciones.categoriaId ?? null, limite),
    });

    const [votados, moderador] = await Promise.all([
      this.votadosPor(
        actor,
        temas.map((t) => t.id),
      ),
      this.puedeModerar(actor, aulaId),
    ]);
    return temas.map((t) => ({
      ...t,
      votado: votados.has(t.id),
      puedoModerar: moderador,
    }));
  }

  private async cargarTemas(
    aulaId: string,
    orden: 'reciente' | 'votados',
    categoriaId: string | null,
    limite: number,
  ): Promise<TemaEnCache[]> {
    const filas: {
      id: string;
      titulo: string;
      cuerpo: string;
      autor_nombre: string;
      autor_es_docente: boolean;
      votos: number;
      respuestas_cuenta: number;
      fijado: boolean;
      creado_en: Date;
      categorias: string[] | null;
    }[] = await this.bd.consultar(
      `SELECT p.id, p.titulo, p.cuerpo, p.votos, p.respuestas_cuenta, p.fijado, p.creado_en,
              (u.nombres || ' ' || u.apellidos) AS autor_nombre,
              EXISTS (SELECT 1 FROM docentes d
                       WHERE d.usuario_id = p.autor_id AND d.eliminado_en IS NULL) AS autor_es_docente,
              ARRAY_REMOVE(ARRAY_AGG(fc.nombre), NULL) AS categorias
         FROM foro_posts p
         JOIN usuarios u ON u.id = p.autor_id
         LEFT JOIN foro_post_categorias pc ON pc.post_id = p.id AND pc.eliminado_en IS NULL
         LEFT JOIN foro_categorias fc      ON fc.id = pc.categoria_id
        WHERE p.eliminado_en IS NULL
          AND p.aula_id = $3
          AND ($1::uuid IS NULL OR EXISTS (
                SELECT 1 FROM foro_post_categorias x
                 WHERE x.post_id = p.id AND x.categoria_id = $1 AND x.eliminado_en IS NULL))
        GROUP BY p.id, u.nombres, u.apellidos
        ORDER BY p.fijado DESC, ${orden === 'votados' ? 'p.votos DESC' : 'p.creado_en DESC'}
        LIMIT $2`,
      [categoriaId, limite, aulaId],
    );

    return filas.map((f) => ({
      id: f.id,
      titulo: f.titulo,
      cuerpo: f.cuerpo,
      autorNombre: f.autor_nombre,
      autorEsDocente: f.autor_es_docente,
      votos: f.votos,
      respuestas: f.respuestas_cuenta,
      fijado: f.fijado,
      creadoEn: f.creado_en.toISOString(),
      categorias: f.categorias ?? [],
    }));
  }

  /**
   * Un hilo con sus respuestas.
   *
   * En dos consultas y no en una con `JOIN`: unir el post con sus respuestas
   * repetiría el cuerpo del post en cada fila, y en un hilo largo eso es
   * mandar el mismo párrafo veinte veces por la red.
   */
  async detalle(actor: Actor, postId: string): Promise<PostDetalle> {
    /* Una lectura por clave primaria antes de la caché: sin el aula no se
       sabe ni a quién preguntar por el acceso ni qué versión de la caché
       mirar. No revelar que el post existe en un aula ajena: «no existe» y
       no «prohibido», como en el resto del código. */
    const aulaId = await this.aulaDelPost(postId);
    if (!aulaId) throw new NoEncontrado('el post', postId);
    try {
      await this.alcance.exigirAccesoAula(actor, aulaId);
    } catch (error) {
      if (error instanceof SinPermiso)
        throw new NoEncontrado('el post', postId);
      throw error;
    }

    const hilo = await this.cache.envolver({
      lectura: 'foro:hilo',
      de: { foro: aulaId },
      partes: [postId],
      cargar: () => this.cargarHilo(postId),
    });
    if (!hilo) throw new NoEncontrado('el post', postId);

    const [votados, moderador] = await Promise.all([
      this.votadosPor(actor, [hilo.id, ...hilo.hilo.map((r) => r.id)]),
      this.puedeModerar(actor, aulaId),
    ]);

    const { aulaId: _aula, ...publico } = hilo;
    void _aula;
    return {
      ...publico,
      votado: votados.has(hilo.id),
      puedoModerar: moderador,
      hilo: hilo.hilo.map((r) => ({ ...r, votado: votados.has(r.id) })),
    };
  }

  /**
   * Un hilo con sus respuestas, tal como se guarda en caché.
   *
   * En dos consultas y no en una con `JOIN`: unir el post con sus respuestas
   * repetiría el cuerpo del post en cada fila, y en un hilo largo eso es
   * mandar el mismo párrafo veinte veces.
   */
  private async cargarHilo(postId: string): Promise<HiloEnCache | null> {
    const [post] = await this.bd.consultar<{
      id: string;
      autor_id: string;
      aula_id: string;
      titulo: string;
      cuerpo: string;
      autor_nombre: string;
      autor_es_docente: boolean;
      votos: number;
      respuestas_cuenta: number;
      fijado: boolean;
      cerrado: boolean;
      creado_en: Date;
      categorias: string[] | null;
    }>(
      `SELECT p.id, p.autor_id, p.aula_id, p.titulo, p.cuerpo, p.votos, p.respuestas_cuenta,
              p.fijado, p.cerrado, p.creado_en,
              (u.nombres || ' ' || u.apellidos) AS autor_nombre,
              EXISTS (SELECT 1 FROM docentes d
                       WHERE d.usuario_id = p.autor_id AND d.eliminado_en IS NULL) AS autor_es_docente,
              ARRAY_REMOVE(ARRAY_AGG(fc.nombre), NULL) AS categorias
         FROM foro_posts p
         JOIN usuarios u ON u.id = p.autor_id
         LEFT JOIN foro_post_categorias pc ON pc.post_id = p.id AND pc.eliminado_en IS NULL
         LEFT JOIN foro_categorias fc      ON fc.id = pc.categoria_id
        WHERE p.id = $1 AND p.eliminado_en IS NULL
        GROUP BY p.id, u.nombres, u.apellidos`,
      [postId],
    );
    if (!post) return null;

    /* En orden de llegada: la pantalla arma el árbol, y dentro de cada rama
       lo natural es leer la conversación como ocurrió. */
    const respuestas = await this.bd.consultar<{
      id: string;
      responde_a_id: string | null;
      autor_nombre: string;
      autor_es_docente: boolean;
      cuerpo: string;
      votos: number;
      creado_en: Date;
    }>(
      `SELECT r.id, r.responde_a_id, r.cuerpo, r.votos, r.creado_en,
              (u.nombres || ' ' || u.apellidos) AS autor_nombre,
              EXISTS (SELECT 1 FROM docentes d
                       WHERE d.usuario_id = r.autor_id AND d.eliminado_en IS NULL) AS autor_es_docente
         FROM foro_respuestas r
         JOIN usuarios u ON u.id = r.autor_id
        WHERE r.post_id = $1 AND r.eliminado_en IS NULL
        ORDER BY r.creado_en`,
      [postId],
    );

    return {
      id: post.id,
      autorId: post.autor_id,
      aulaId: post.aula_id,
      titulo: post.titulo,
      cuerpo: post.cuerpo,
      autorNombre: post.autor_nombre,
      autorEsDocente: post.autor_es_docente,
      votos: post.votos,
      respuestas: post.respuestas_cuenta,
      fijado: post.fijado,
      cerrado: post.cerrado,
      creadoEn: post.creado_en.toISOString(),
      categorias: post.categorias ?? [],
      hilo: respuestas.map((r) => ({
        id: r.id,
        respondeAId: r.responde_a_id,
        autorNombre: r.autor_nombre,
        autorEsDocente: r.autor_es_docente,
        cuerpo: r.cuerpo,
        votos: r.votos,
        creadoEn: r.creado_en.toISOString(),
      })),
    };
  }

  async categorias(): Promise<ForoCategoria[]> {
    return this.uow.repositorio(ForoCategoria).find({
      where: { eliminadoEn: IsNull() },
      order: { grupo: 'ASC', nombre: 'ASC' },
    });
  }

  async publicar(
    datos: {
      titulo: string;
      cuerpo: string;
      categoriaIds?: string[];
      aulaId?: string;
    },
    actor: Actor,
  ): Promise<ForoPost> {
    const aulaId = await this.resolverAula(actor, datos.aulaId);
    if (!aulaId) {
      throw new ReglaViolada(
        'No tienes ningún aula asociada para publicar en el foro',
      );
    }

    const creado = await this.uow.ejecutar(async (gestor) => {
      const post = new ForoPost();
      post.id = uuidv7();
      post.autorId = actor.usuarioId;
      post.aulaId = aulaId;
      post.titulo = datos.titulo;
      post.cuerpo = datos.cuerpo;
      post.votos = 0;
      post.respuestasCuenta = 0;
      post.fijado = false;
      post.cerrado = false;

      await gestor.getRepository(ForoPost).save(post);

      if (datos.categoriaIds?.length) {
        await gestor.getRepository(ForoPostCategoria).save(
          datos.categoriaIds.map((categoriaId) => {
            const fila = new ForoPostCategoria();
            fila.id = uuidv7();
            fila.postId = post.id;
            fila.categoriaId = categoriaId;
            return fila;
          }),
        );
      }

      await this.publicador.publicar(
        evento(EVENTOS.ForoPostPublicado, 'foro_post', post.id, {
          postId: post.id,
          aulaId,
        }),
      );

      return post;
    });

    await this.invalidarForo(aulaId);
    void this.despachador.barrer();
    return creado;
  }

  /**
   * Responde al tema o, con `respondeAId`, a otra respuesta del mismo hilo.
   *
   * La respuesta a la que se contesta tiene que ser de este post y seguir
   * publicada: si no, el árbol quedaría colgando de una rama de otro hilo.
   */
  async responder(
    postId: string,
    cuerpo: string,
    actor: Actor,
    respondeAId: string | null = null,
  ): Promise<ForoRespuesta> {
    let aulaDelHilo = '';
    const creada = await this.uow.ejecutar(async (gestor) => {
      const post = await gestor
        .getRepository(ForoPost)
        .findOne({ where: { id: postId } });
      if (!post) throw new NoEncontrado('la publicación', postId);

      /* Mismo criterio que `detalle`: no revelar que el post existe en un
         aula ajena. */
      try {
        await this.alcance.exigirAccesoAula(actor, post.aulaId);
      } catch (error) {
        if (error instanceof SinPermiso) {
          throw new NoEncontrado('la publicación', postId);
        }
        throw error;
      }

      if (post.cerrado) throw new ReglaViolada('Esta discusión está cerrada');
      if (post.eliminadoEn) throw new NoEncontrado('la publicación', postId);

      if (respondeAId) {
        const padre: unknown[] = await gestor.query(
          `SELECT 1 FROM foro_respuestas
            WHERE id = $1 AND post_id = $2 AND eliminado_en IS NULL`,
          [respondeAId, postId],
        );
        if (padre.length === 0) {
          throw new NoEncontrado('la respuesta', respondeAId);
        }
      }
      aulaDelHilo = post.aulaId;

      const respuesta = new ForoRespuesta();
      respuesta.id = uuidv7();
      respuesta.postId = postId;
      respuesta.autorId = actor.usuarioId;
      respuesta.cuerpo = cuerpo;
      respuesta.respondeAId = respondeAId;
      respuesta.votos = 0;

      /* El recuento del hilo lo mantiene el disparador de la base: si lo
         llevara este servicio, bastaría un camino que lo olvidara para que el
         listado mostrara números que no cuadran. */
      await gestor.getRepository(ForoRespuesta).save(respuesta);

      await this.publicador.publicar(
        evento(EVENTOS.ForoPostRespondido, 'foro_post', postId, {
          postId,
          aulaId: post.aulaId,
        }),
      );

      return respuesta;
    });

    await this.invalidarForo(aulaDelHilo);
    void this.despachador.barrer();
    return creada;
  }

  /** El aula y el hilo de un post o de una respuesta, para autorizar el voto. */
  private async ubicarObjetivo(
    objetivoTipo: 'post' | 'respuesta',
    objetivoId: string,
  ): Promise<{ aulaId: string; postId: string } | null> {
    const filas: { aula_id: string; post_id: string }[] =
      objetivoTipo === 'post'
        ? await this.bd.consultar(
            `SELECT aula_id, id AS post_id
               FROM foro_posts
              WHERE id = $1 AND eliminado_en IS NULL`,
            [objetivoId],
          )
        : await this.bd.consultar(
            `SELECT p.aula_id, p.id AS post_id
               FROM foro_respuestas r
               JOIN foro_posts p ON p.id = r.post_id
              WHERE r.id = $1 AND r.eliminado_en IS NULL AND p.eliminado_en IS NULL`,
            [objetivoId],
          );

    return filas[0]
      ? { aulaId: filas[0].aula_id, postId: filas[0].post_id }
      : null;
  }

  /**
   * Vota una publicación o una respuesta.
   *
   * Volver a votar lo mismo retira el voto, y votar al revés lo cambia: es lo
   * que la gente espera de un botón de voto. El único por usuario y objetivo
   * impide sumar dos veces.
   */
  async votar(
    datos: {
      objetivoTipo: 'post' | 'respuesta';
      objetivoId: string;
      valor: 1 | -1;
    },
    actor: Actor,
  ): Promise<{ votos: number }> {
    const ubicacion = await this.ubicarObjetivo(
      datos.objetivoTipo,
      datos.objetivoId,
    );
    if (!ubicacion) {
      throw new NoEncontrado(
        datos.objetivoTipo === 'post' ? 'la publicación' : 'la respuesta',
        datos.objetivoId,
      );
    }
    const { aulaId, postId } = ubicacion;
    await this.alcance.exigirAccesoAula(actor, aulaId);

    const resultado = await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(ForoVoto);
      const previo = await repo.findOne({
        where: {
          usuarioId: actor.usuarioId,
          objetivoTipo: datos.objetivoTipo,
          objetivoId: datos.objetivoId,
        },
      });

      if (previo && previo.valor === datos.valor) {
        await repo.delete({ id: previo.id });
      } else if (previo) {
        previo.valor = datos.valor;
        await repo.save(previo);
      } else {
        const voto = new ForoVoto();
        voto.id = uuidv7();
        voto.usuarioId = actor.usuarioId;
        voto.objetivoTipo = datos.objetivoTipo;
        voto.objetivoId = datos.objetivoId;
        voto.valor = datos.valor;
        await repo.save(voto);
      }

      const tabla =
        datos.objetivoTipo === 'post' ? 'foro_posts' : 'foro_respuestas';
      const filas: { votos: number }[] = await gestor.query(
        `SELECT votos FROM ${tabla} WHERE id = $1`,
        [datos.objetivoId],
      );

      await this.publicador.publicar(
        evento(EVENTOS.ForoVotoCambiado, 'foro_post', postId, {
          postId,
          aulaId,
        }),
      );

      return { votos: filas[0]?.votos ?? 0 };
    });

    await this.invalidarForo(aulaId);
    void this.despachador.barrer();
    return resultado;
  }

  /**
   * Fija o suelta un tema. Lo fijado va primero en el listado, con su fondo
   * de color, y así se queda aunque lleguen temas nuevos.
   */
  async fijar(
    postId: string,
    fijado: boolean,
    actor: Actor,
  ): Promise<{ fijado: boolean }> {
    const aulaId = await this.aulaDelPost(postId);
    if (!aulaId) throw new NoEncontrado('la publicación', postId);
    await this.exigirModerador(actor, aulaId);

    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE foro_posts SET fijado = $2, actualizado_en = now() WHERE id = $1`,
        [postId, fijado],
      );
      await this.publicador.publicar(
        evento(EVENTOS.ForoPostFijado, 'foro_post', postId, {
          postId,
          aulaId,
          fijado,
        }),
      );
    });

    await this.invalidarForo(aulaId);
    void this.despachador.barrer();
    return { fijado };
  }

  /**
   * Borra un tema con todo su hilo. Es del tutor: modera lo que publican sus
   * alumnos. Se da de baja con fecha y no se borra la fila: queda el rastro
   * de qué se quitó y cuándo.
   */
  async eliminarPost(postId: string, actor: Actor): Promise<void> {
    const aulaId = await this.aulaDelPost(postId);
    if (!aulaId) throw new NoEncontrado('la publicación', postId);
    await this.exigirModerador(actor, aulaId);

    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE foro_posts SET eliminado_en = now(), actualizado_en = now()
          WHERE id = $1`,
        [postId],
      );
      await gestor.query(
        `UPDATE foro_respuestas SET eliminado_en = now(), actualizado_en = now()
          WHERE post_id = $1 AND eliminado_en IS NULL`,
        [postId],
      );
      await this.publicador.publicar(
        evento(EVENTOS.ForoPostEliminado, 'foro_post', postId, {
          postId,
          aulaId,
        }),
      );
    });

    await this.invalidarForo(aulaId);
    void this.despachador.barrer();
  }

  /**
   * Borra una respuesta y todo lo que cuelga de ella: dejar las contestaciones
   * a algo que ya no está sería dejar media conversación sin contexto.
   */
  async eliminarRespuesta(respuestaId: string, actor: Actor): Promise<void> {
    const ubicacion = await this.ubicarObjetivo('respuesta', respuestaId);
    if (!ubicacion) throw new NoEncontrado('la respuesta', respuestaId);
    const { aulaId, postId } = ubicacion;
    await this.exigirModerador(actor, aulaId);

    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `WITH RECURSIVE rama AS (
           SELECT id FROM foro_respuestas WHERE id = $1
           UNION ALL
           SELECT r.id FROM foro_respuestas r JOIN rama ON r.responde_a_id = rama.id
         )
         UPDATE foro_respuestas SET eliminado_en = now(), actualizado_en = now()
          WHERE id IN (SELECT id FROM rama) AND eliminado_en IS NULL`,
        [respuestaId],
      );
      await this.publicador.publicar(
        evento(EVENTOS.ForoRespuestaEliminada, 'foro_post', postId, {
          postId,
          aulaId,
        }),
      );
    });

    await this.invalidarForo(aulaId);
    void this.despachador.barrer();
  }
}
