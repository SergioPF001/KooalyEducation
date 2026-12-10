import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { CacheService } from '../../../shared/cache/cache.service';
import type { Actor } from '../../../shared/autorizacion/actor';
import { administra } from '../../../shared/autorizacion/actor';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import {
  NoEncontrado,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import { Asignacion } from '../../programacion/infrastructure/entities/programacion.entity';
import {
  ArchivosService,
  type ArchivoResumen,
} from '../../archivos/application/archivos.service';
import {
  BloqueContenido,
  LeccionProgreso,
  type EstadoLeccion,
  type TipoBloqueContenido,
} from '../infrastructure/entities/contenido.entity';
import { archivoDe } from '../domain/bloque';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

/** El temario tal como lo recorre el alumno o lo arma el docente. */
export interface TemarioUnidad {
  id: string;
  numero: number;
  titulo: string;
  lecciones: {
    id: string;
    orden: number;
    titulo: string;
    estado: 'pendiente' | 'actual' | 'completada';
    /** Falso solo lo ve el docente: al alumno nunca le llega un borrador. */
    publicada: boolean;
  }[];
}

/** Un bloque con la ficha del archivo ya resuelta. */
export interface BloqueVisto {
  id: string;
  orden: number;
  tipo: TipoBloqueContenido;
  contenido: Record<string, unknown>;
  archivo: ArchivoResumen | null;
}

@Injectable()
export class ContenidoService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly archivos: ArchivosService,
    private readonly alcance: AlcanceService,
  ) {}

  /**
   * Temario de una asignación con el avance del alumno.
   *
   * El alumno ve solo lo publicado: los borradores del docente no existen
   * para él. El docente que dicta la asignación —y administración— ve también
   * los borradores; si no, una lección devuelta a borrador desaparecería de
   * su pantalla y no tendría desde dónde volver a publicarla.
   */
  async temarioDe(
    asignacionId: string,
    actor: Actor,
  ): Promise<TemarioUnidad[]> {
    await this.alcance.exigirAccesoAsignacion(actor, asignacionId);
    const conBorradores = await this.veBorradores(asignacionId, actor);

    const filas: {
      unidad_id: string;
      numero: number;
      unidad_titulo: string;
      leccion_id: string | null;
      orden: number | null;
      leccion_titulo: string | null;
      publicada: boolean | null;
      estado: string | null;
    }[] = await this.bd.consultar(
      `SELECT u.id AS unidad_id, u.numero, u.titulo AS unidad_titulo,
              l.id AS leccion_id, l.orden, l.titulo AS leccion_titulo,
              (l.publicada_en IS NOT NULL) AS publicada,
              p.estado
         FROM unidades u
         LEFT JOIN lecciones l ON l.unidad_id = u.id
                              AND ($3::boolean OR l.publicada_en IS NOT NULL)
                              AND l.eliminado_en IS NULL
         LEFT JOIN leccion_progreso p ON p.leccion_id = l.id
                                     AND p.alumno_id = $2
                                     AND p.eliminado_en IS NULL
        WHERE u.asignacion_id = $1 AND u.eliminado_en IS NULL
        ORDER BY u.numero, l.orden`,
      [asignacionId, actor.alumnoId, conBorradores],
    );

    const unidades = new Map<string, TemarioUnidad>();

    for (const fila of filas) {
      let unidad = unidades.get(fila.unidad_id);
      if (!unidad) {
        unidad = {
          id: fila.unidad_id,
          numero: fila.numero,
          titulo: fila.unidad_titulo,
          lecciones: [],
        };
        unidades.set(fila.unidad_id, unidad);
      }

      if (fila.leccion_id) {
        unidad.lecciones.push({
          id: fila.leccion_id,
          orden: fila.orden ?? 0,
          titulo: fila.leccion_titulo ?? '',
          estado:
            (fila.estado as 'pendiente' | 'actual' | 'completada') ??
            'pendiente',
          publicada: fila.publicada ?? false,
        });
      }
    }

    return [...unidades.values()];
  }

  /** El docente de la asignación y administración ven también los borradores. */
  private async veBorradores(
    asignacionId: string,
    actor: Actor,
  ): Promise<boolean> {
    if (administra(actor, 'aulas', 'cursos')) return true;
    if (!actor.docenteId) return false;

    const asignacion = await this.uow
      .repositorio(Asignacion)
      .findOne({ where: { id: asignacionId } });

    return asignacion?.docenteId === actor.docenteId;
  }

  /**
   * El cuerpo de una lección para quien lo pide.
   *
   * Se comprueba que la lección sea de un curso al que el actor pertenece y,
   * si no es su docente, que esté publicada. Sin esto, cualquiera con la
   * sesión abierta leía el cuerpo de una lección ajena —o un borrador—
   * adivinando su identificador, que ahora viaja en la dirección de la
   * página. Lo ajeno responde «no existe», no «prohibido».
   */
  async bloquesDeLeccion(
    leccionId: string,
    actor: Actor,
  ): Promise<BloqueVisto[]> {
    const [leccion] = await this.bd.consultar<{
      asignacion_id: string;
      publicada: boolean;
    }>(
      `SELECT u.asignacion_id, (l.publicada_en IS NOT NULL) AS publicada
         FROM lecciones l
         JOIN unidades u ON u.id = l.unidad_id
        WHERE l.id = $1 AND l.eliminado_en IS NULL AND u.eliminado_en IS NULL`,
      [leccionId],
    );
    if (!leccion) throw new NoEncontrado('la lección', leccionId);

    try {
      await this.alcance.exigirAccesoAsignacion(actor, leccion.asignacion_id);
    } catch (error) {
      if (error instanceof SinPermiso) {
        throw new NoEncontrado('la lección', leccionId);
      }
      throw error;
    }

    if (
      !leccion.publicada &&
      !(await this.veBorradores(leccion.asignacion_id, actor))
    ) {
      throw new NoEncontrado('la lección', leccionId);
    }

    return this.bloquesConArchivos(leccionId);
  }

  /** Los bloques de una lección, en orden. Se cachean: el temario cambia poco. */
  async bloquesDe(leccionId: string): Promise<BloqueContenido[]> {
    return this.cache.envolver({
      lectura: 'catalogo:leccion',
      de: { leccion: leccionId },
      cargar: () =>
        this.uow.repositorio(BloqueContenido).find({
          where: { leccionId, eliminadoEn: IsNull() },
          order: { orden: 'ASC' },
        }),
    });
  }

  /**
   * Los bloques de una lección con la ficha de sus archivos resuelta.
   *
   * El bloque guarda solo el identificador, así que sin esto la pantalla
   * tendría que pedir la ficha de cada separata por su cuenta: tantas llamadas
   * como adjuntos tenga la lección, justo al abrirla.
   */
  async bloquesConArchivos(leccionId: string): Promise<BloqueVisto[]> {
    const bloques = await this.bloquesDe(leccionId);

    const ids = bloques
      .map((b) => archivoDe(b.tipo, b.contenido))
      .filter((id): id is string => id !== null);

    const fichas = await this.archivos.resumenDe(ids);
    const porId = new Map(fichas.map((f) => [f.id, f]));

    return bloques.map((b) => {
      const archivoId = archivoDe(b.tipo, b.contenido);
      return {
        id: b.id,
        orden: b.orden,
        tipo: b.tipo,
        contenido: b.contenido,
        /* Nulo si el archivo se borró después: el bloque sigue existiendo y la
           pantalla pinta el hueco en vez de romperse. */
        archivo: archivoId ? (porId.get(archivoId) ?? null) : null,
      };
    });
  }

  /** Marca por dónde va el alumno. Es lo que pinta el temario a la izquierda. */
  async marcarProgreso(
    leccionId: string,
    actor: Actor,
    estado: EstadoLeccion,
  ): Promise<void> {
    if (!actor.alumnoId) {
      throw new SinPermiso('Tu cuenta no tiene perfil de alumno');
    }

    /* No basta con recibir un UUID válido: la lección debe pertenecer a un
       curso del alumno y estar publicada. Así no se puede alterar el avance
       de otro curso ni contar un borrador adivinando su identificador. */
    const [leccion] = await this.bd.consultar<{
      asignacion_id: string;
      publicada: boolean;
    }>(
      `SELECT u.asignacion_id, (l.publicada_en IS NOT NULL) AS publicada
         FROM lecciones l
         JOIN unidades u ON u.id = l.unidad_id
        WHERE l.id = $1 AND l.eliminado_en IS NULL AND u.eliminado_en IS NULL`,
      [leccionId],
    );
    if (!leccion) throw new NoEncontrado('la lección', leccionId);

    try {
      await this.alcance.exigirAccesoAsignacion(actor, leccion.asignacion_id);
    } catch (error) {
      if (error instanceof SinPermiso) {
        throw new NoEncontrado('la lección', leccionId);
      }
      throw error;
    }

    if (!leccion.publicada) {
      throw new NoEncontrado('la lección', leccionId);
    }

    const repo = this.uow.repositorio(LeccionProgreso);

    const previo = await repo.findOne({
      where: { leccionId, alumnoId: actor.alumnoId },
    });
    const fila = previo ?? repo.create({ leccionId, alumnoId: actor.alumnoId });

    fila.estado = estado;
    fila.completadaEn = estado === 'completada' ? new Date() : null;

    await repo.save(fila);
  }
}
