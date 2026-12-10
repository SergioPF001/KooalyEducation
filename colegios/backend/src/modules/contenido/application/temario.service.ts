import { Inject, Injectable } from '@nestjs/common';
import { In, IsNull } from 'typeorm';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { CacheService } from '../../../shared/cache/cache.service';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { Despachador } from '../../../shared/eventos/despachador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import {
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import { administra } from '../../../shared/autorizacion/actor';
import { Asignacion } from '../../programacion/infrastructure/entities/programacion.entity';
import { ArchivosService } from '../../archivos/application/archivos.service';
import { depurarContenido, archivoDe } from '../domain/bloque';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  BloqueContenido,
  Leccion,
  Unidad,
  type TipoBloqueContenido,
} from '../infrastructure/entities/contenido.entity';

/**
 * Edición del temario: unidades, lecciones y bloques.
 *
 * Aparte de `ContenidoService`, que es la lectura. Se separan porque son dos
 * públicos distintos —el alumno lee, el docente arma— y dos conjuntos de
 * reglas distintos: la lectura filtra por publicado, la escritura comprueba
 * quién dicta la asignación. Juntarlos daba una clase que crece por los dos
 * lados a la vez.
 *
 * Toda escritura invalida la caché del temario. La lectura la cachea por
 * versión de lección, así que sin esto el profesor publica y sigue viendo lo
 * anterior hasta que venza el plazo.
 */
@Injectable()
export class TemarioService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly archivos: ArchivosService,
    private readonly publicador: Publicador,
    private readonly despachador: Despachador,
  ) {}

  // ── Unidades ──────────────────────────────────────────────

  async crearUnidad(
    datos: { asignacionId: string; titulo: string; numero?: number },
    actor: Actor,
  ): Promise<Unidad> {
    await this.exigirDocenteDe(datos.asignacionId, actor);

    const creada = await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Unidad);

      /* El número lo pone el servidor cuando no llega: dejarlo al cliente
         hace que dos pestañas abiertas creen la unidad 3 dos veces y una
         choque contra el único. */
      const numero =
        datos.numero ?? (await this.siguienteNumero(datos.asignacionId));

      const unidad = repo.create({
        asignacionId: datos.asignacionId,
        numero,
        titulo: datos.titulo,
      });

      await repo.save(unidad);

      await this.publicador.publicar(
        evento(EVENTOS.ContenidoUnidadCreada, 'unidad', unidad.id, {
          unidadId: unidad.id,
          asignacionId: datos.asignacionId,
        }),
      );

      return unidad;
    });

    void this.despachador.barrer();
    return creada;
  }

  async renombrarUnidad(
    unidadId: string,
    titulo: string,
    actor: Actor,
  ): Promise<Unidad> {
    const unidad = await this.buscarUnidad(unidadId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    unidad.titulo = titulo;

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Unidad).save(unidad);

      await this.publicador.publicar(
        evento(EVENTOS.ContenidoUnidadRenombrada, 'unidad', unidad.id, {
          unidadId: unidad.id,
          asignacionId: unidad.asignacionId,
        }),
      );
    });

    void this.despachador.barrer();
    return unidad;
  }

  /**
   * Retira una unidad con todo lo que cuelga de ella.
   *
   * Borrado lógico, y en cascada explícita: la clave foránea borra en cascada
   * de verdad, pero eso vacía filas; aquí lo que se quiere es que desaparezca
   * de la vista y siga estando si alguien pregunta qué se dictó el año pasado.
   */
  async eliminarUnidad(unidadId: string, actor: Actor): Promise<void> {
    const unidad = await this.buscarUnidad(unidadId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    await this.uow.ejecutar(async (gestor) => {
      const lecciones = await gestor
        .getRepository(Leccion)
        .find({ where: { unidadId, eliminadoEn: IsNull() } });

      if (lecciones.length > 0) {
        await gestor
          .getRepository(BloqueContenido)
          .softDelete({ leccionId: In(lecciones.map((l) => l.id)) });
      }

      await gestor.getRepository(Leccion).softDelete({ unidadId });
      await gestor.getRepository(Unidad).softDelete({ id: unidadId });

      await this.publicador.publicar(
        evento(EVENTOS.ContenidoUnidadEliminada, 'unidad', unidadId, {
          unidadId,
          asignacionId: unidad.asignacionId,
        }),
      );
    });

    void this.despachador.barrer();
  }

  // ── Lecciones ─────────────────────────────────────────────

  async crearLeccion(
    datos: { unidadId: string; titulo: string; orden?: number },
    actor: Actor,
  ): Promise<Leccion> {
    const unidad = await this.buscarUnidad(datos.unidadId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    const orden = datos.orden ?? (await this.siguienteOrden(datos.unidadId));

    const creada = await this.uow.ejecutar(async (gestor) => {
      const leccion = gestor.getRepository(Leccion).create({
        unidadId: datos.unidadId,
        orden,
        titulo: datos.titulo,
        /* Nace en borrador: el profesor arma la lección durante días y el
           alumno no debe ver el trabajo a medias. */
        publicadaEn: null,
      });

      await gestor.getRepository(Leccion).save(leccion);

      await this.publicador.publicar(
        evento(EVENTOS.ContenidoLeccionCreada, 'leccion', leccion.id, {
          leccionId: leccion.id,
          unidadId: datos.unidadId,
          asignacionId: unidad.asignacionId,
        }),
      );

      return leccion;
    });

    void this.despachador.barrer();
    return creada;
  }

  async editarLeccion(
    leccionId: string,
    cambios: { titulo?: string; orden?: number },
    actor: Actor,
  ): Promise<Leccion> {
    const { leccion, unidad } = await this.buscarLeccion(leccionId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    if (cambios.titulo !== undefined) leccion.titulo = cambios.titulo;
    if (cambios.orden !== undefined) leccion.orden = cambios.orden;

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Leccion).save(leccion);

      await this.publicador.publicar(
        evento(EVENTOS.ContenidoLeccionEditada, 'leccion', leccion.id, {
          leccionId: leccion.id,
          unidadId: leccion.unidadId,
          asignacionId: unidad.asignacionId,
        }),
      );
    });

    await this.invalidarLeccion(leccion.id);
    void this.despachador.barrer();
    return leccion;
  }

  /** Publica o vuelve a borrador. Es lo que decide si el alumno la ve. */
  async publicarLeccion(
    leccionId: string,
    publicada: boolean,
    actor: Actor,
  ): Promise<Leccion> {
    const { leccion, unidad } = await this.buscarLeccion(leccionId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    if (publicada) {
      const cuantos = await this.uow
        .repositorio(BloqueContenido)
        .count({ where: { leccionId, eliminadoEn: IsNull() } });

      /* Publicar una lección vacía deja al alumno delante de una pantalla en
         blanco sin saber si es un fallo. */
      if (cuantos === 0) {
        throw new ReglaViolada(
          'No se puede publicar una lección sin contenido',
        );
      }
    }

    leccion.publicadaEn = publicada ? new Date() : null;

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Leccion).save(leccion);

      await this.publicador.publicar(
        evento(EVENTOS.ContenidoLeccionPublicada, 'leccion', leccion.id, {
          leccionId: leccion.id,
          unidadId: leccion.unidadId,
          asignacionId: unidad.asignacionId,
          publicada,
        }),
      );
    });

    await this.invalidarLeccion(leccion.id);
    void this.despachador.barrer();
    return leccion;
  }

  async eliminarLeccion(leccionId: string, actor: Actor): Promise<void> {
    const { leccion, unidad } = await this.buscarLeccion(leccionId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    await this.uow.ejecutar(async (gestor) => {
      await gestor
        .getRepository(BloqueContenido)
        .softDelete({ leccionId: leccion.id });
      await gestor.getRepository(Leccion).softDelete({ id: leccion.id });

      await this.publicador.publicar(
        evento(EVENTOS.ContenidoLeccionEliminada, 'leccion', leccion.id, {
          leccionId: leccion.id,
          unidadId: leccion.unidadId,
          asignacionId: unidad.asignacionId,
        }),
      );
    });

    await this.invalidarLeccion(leccion.id);
    void this.despachador.barrer();
  }

  // ── Bloques ───────────────────────────────────────────────

  /**
   * Añade un bloque al final de la lección.
   *
   * Si lleva archivo, se comprueba que sea del propio docente antes de
   * enlazarlo: sin eso, bastaría con poner el identificador del adjunto de
   * otro para republicarlo como material propio.
   */
  async agregarBloque(
    datos: {
      leccionId: string;
      tipo: TipoBloqueContenido;
      contenido: Record<string, unknown>;
      orden?: number;
    },
    actor: Actor,
  ): Promise<BloqueContenido> {
    const { leccion, unidad } = await this.buscarLeccion(datos.leccionId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    const contenido = depurarContenido(datos.tipo, datos.contenido);
    const archivoId = archivoDe(datos.tipo, contenido);
    if (archivoId) await this.archivos.exigirPropios([archivoId], actor);

    const repo = this.uow.repositorio(BloqueContenido);
    const orden = datos.orden ?? (await this.siguienteOrdenBloque(leccion.id));

    const bloque = repo.create({
      leccionId: leccion.id,
      orden,
      tipo: datos.tipo,
      contenido,
    });

    await repo.save(bloque);
    await this.invalidarLeccion(leccion.id);
    return bloque;
  }

  async editarBloque(
    bloqueId: string,
    cambios: { contenido?: Record<string, unknown>; orden?: number },
    actor: Actor,
  ): Promise<BloqueContenido> {
    const bloque = await this.buscarBloque(bloqueId);
    const { leccion, unidad } = await this.buscarLeccion(bloque.leccionId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    if (cambios.contenido) {
      const contenido = depurarContenido(bloque.tipo, cambios.contenido);
      const archivoId = archivoDe(bloque.tipo, contenido);
      if (archivoId) await this.archivos.exigirPropios([archivoId], actor);
      bloque.contenido = contenido;
    }
    if (cambios.orden !== undefined) bloque.orden = cambios.orden;

    await this.uow.repositorio(BloqueContenido).save(bloque);
    await this.invalidarLeccion(leccion.id);
    return bloque;
  }

  async eliminarBloque(bloqueId: string, actor: Actor): Promise<void> {
    const bloque = await this.buscarBloque(bloqueId);
    const { leccion, unidad } = await this.buscarLeccion(bloque.leccionId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    await this.uow.repositorio(BloqueContenido).softDelete({ id: bloqueId });

    /* El archivo no se borra: puede estar en otra lección o en un mensaje, y
       el barrido de huérfanos ya se encarga de lo que no referencia nadie. */
    await this.invalidarLeccion(leccion.id);
  }

  /**
   * Reemplaza el cuerpo entero de una lección por la lista que llega, en ese
   * mismo orden.
   *
   * Es lo que usa el editor del docente, que compone la lección como una
   * secuencia —un párrafo, una separata, otro párrafo, una imagen— y la guarda
   * de una vez. Una llamada y no una por bloque: así el alumno nunca ve la
   * lección a medio guardar, y «Cancelar» no deja media docena de bloques
   * sueltos de un guardado que se interrumpió.
   *
   * Se reescribe completo en lugar de calcular qué cambió. Con un puñado de
   * bloques por lección la diferencia no se nota, y evita el enredo de seguir
   * qué se editó, qué se movió y qué se borró, que es donde aparecen los
   * contenidos duplicados.
   */
  async guardarCuerpo(
    leccionId: string,
    bloques: {
      tipo: TipoBloqueContenido;
      contenido: Record<string, unknown>;
    }[],
    actor: Actor,
  ): Promise<BloqueContenido[]> {
    const { leccion, unidad } = await this.buscarLeccion(leccionId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    /* Se depura todo antes de tocar la base: si el quinto bloque está mal
       formado, no se guarda ninguno en vez de dejar la lección a medias. */
    const depurados = bloques.map((b) => ({
      tipo: b.tipo,
      contenido: depurarContenido(b.tipo, b.contenido),
    }));

    const archivoIds = depurados
      .map((b) => archivoDe(b.tipo, b.contenido))
      .filter((id): id is string => id !== null);

    /* Los archivos tienen que ser suyos: sin esto bastaría con poner el
       identificador del adjunto de otro para republicarlo como material
       propio. */
    if (archivoIds.length) await this.archivos.exigirPropios(archivoIds, actor);

    const guardados = await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(BloqueContenido);

      await repo.softDelete({ leccionId: leccion.id });

      const nuevos = depurados.length
        ? await repo.save(
            depurados.map((b, i) =>
              repo.create({
                leccionId: leccion.id,
                orden: i,
                tipo: b.tipo,
                contenido: b.contenido,
              }),
            ),
          )
        : [];

      await this.publicador.publicar(
        evento(EVENTOS.ContenidoCuerpoGuardado, 'leccion', leccion.id, {
          leccionId: leccion.id,
          unidadId: leccion.unidadId,
          asignacionId: unidad.asignacionId,
        }),
      );

      return nuevos;
    });

    await this.invalidarLeccion(leccion.id);
    void this.despachador.barrer();
    return guardados;
  }

  /** Reordena de una vez: arrastrar un bloque mueve a todos los de debajo. */
  async reordenarBloques(
    leccionId: string,
    orden: string[],
    actor: Actor,
  ): Promise<void> {
    const { leccion, unidad } = await this.buscarLeccion(leccionId);
    await this.exigirDocenteDe(unidad.asignacionId, actor);

    await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(BloqueContenido);
      const bloques = await repo.find({
        where: { leccionId: leccion.id, eliminadoEn: IsNull() },
      });

      const posicion = new Map(orden.map((id, i) => [id, i]));
      for (const bloque of bloques) {
        const nueva = posicion.get(bloque.id);
        /* Lo que no viene en la lista se va al final en vez de fallar: dos
           pestañas abiertas pueden mandar órdenes de contenidos distintos. */
        bloque.orden = nueva ?? orden.length + bloque.orden;
      }

      await repo.save(bloques);
    });

    await this.invalidarLeccion(leccion.id);
  }

  // ── Apoyo ─────────────────────────────────────────────────

  /**
   * Solo el docente de la asignación, o administración.
   *
   * Es la única puerta de escritura del temario: un docente no edita el
   * material de un curso que no dicta, aunque tenga el permiso de publicar.
   */
  private async exigirDocenteDe(
    asignacionId: string,
    actor: Actor,
  ): Promise<void> {
    if (administra(actor, 'aulas', 'cursos')) return;

    const asignacion = await this.uow
      .repositorio(Asignacion)
      .findOne({ where: { id: asignacionId } });

    if (!asignacion) throw new NoEncontrado('la asignación', asignacionId);
    if (!actor.docenteId || asignacion.docenteId !== actor.docenteId) {
      throw new SinPermiso('No dictas ese curso');
    }
  }

  private async buscarUnidad(unidadId: string): Promise<Unidad> {
    const unidad = await this.uow
      .repositorio(Unidad)
      .findOne({ where: { id: unidadId } });
    if (!unidad) throw new NoEncontrado('la unidad', unidadId);
    return unidad;
  }

  private async buscarLeccion(
    leccionId: string,
  ): Promise<{ leccion: Leccion; unidad: Unidad }> {
    const leccion = await this.uow
      .repositorio(Leccion)
      .findOne({ where: { id: leccionId } });
    if (!leccion) throw new NoEncontrado('la lección', leccionId);

    return { leccion, unidad: await this.buscarUnidad(leccion.unidadId) };
  }

  private async buscarBloque(bloqueId: string): Promise<BloqueContenido> {
    const bloque = await this.uow
      .repositorio(BloqueContenido)
      .findOne({ where: { id: bloqueId } });
    if (!bloque) throw new NoEncontrado('el bloque', bloqueId);
    return bloque;
  }

  private async siguienteNumero(asignacionId: string): Promise<number> {
    /* Las restricciones únicas también cuentan las filas con borrado lógico.
       El máximo debe contarlas para no reutilizar un número todavía ocupado. */
    const fila = await this.bd.uno<{ maximo: number | null }>(
      `SELECT MAX(numero) AS maximo FROM unidades
        WHERE asignacion_id = $1`,
      [asignacionId],
    );
    return (fila?.maximo ?? 0) + 1;
  }

  private async siguienteOrden(unidadId: string): Promise<number> {
    /* Mismo criterio que en unidades: una lección eliminada conserva su orden
       en la tabla y, por tanto, en uq_leccion_orden. */
    const fila = await this.bd.uno<{ maximo: number | null }>(
      `SELECT MAX(orden) AS maximo FROM lecciones
        WHERE unidad_id = $1`,
      [unidadId],
    );
    return (fila?.maximo ?? 0) + 1;
  }

  private async siguienteOrdenBloque(leccionId: string): Promise<number> {
    const fila = await this.bd.uno<{ maximo: number | null }>(
      `SELECT MAX(orden) AS maximo FROM bloques_contenido
        WHERE leccion_id = $1 AND eliminado_en IS NULL`,
      [leccionId],
    );
    return (fila?.maximo ?? 0) + 1;
  }

  /** Las dos claves que dependen de una lección: su cuerpo y el temario. */
  private async invalidarLeccion(leccionId: string): Promise<void> {
    await this.cache.invalidar('leccion.modificada', { leccion: leccionId });
  }
}
