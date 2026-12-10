import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import type { Actor } from '../../../shared/autorizacion/actor';
import { administra } from '../../../shared/autorizacion/actor';
import {
  Conflicto,
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import { CacheService } from '../../../shared/cache/cache.service';
import { ID_UNICO } from '../../../shared/cache/claves';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  Area,
  Competencia,
  Criterio,
  Curso,
} from '../infrastructure/entities/curriculo.entity';

/** Competencia con sus criterios: la estructura de la libreta del docente. */
export interface CursoAdmin {
  id: string;
  codigo: string;
  nombre: string;
  area: string;
  /** Con el identificador y no solo el nombre: es lo que se cambia al editar. */
  areaId: string;
  areaColor: string | null;
  grado: string;
  gradoId: string;
  nivel: string;
  horasSemanales: number;
  docentes: string;
  secciones: number;
  alumnos: number;
}

/** Un área del plan, con cuántos cursos vigentes cuelgan de ella. */
export interface AreaAdmin {
  id: string;
  nombre: string;
  codigoColor: string | null;
  orden: number;
  /** Cursos vigentes del área: con alguno, no se puede borrar. */
  cursos: number;
}

export interface CompetenciaConCriterios {
  id: string;
  codigo: string;
  descripcion: string;
  criterios: { id: string; descripcion: string; peso: number }[];
}

/**
 * Sigla de tres letras del nombre del curso: «Robótica Aplicada» → «ROA».
 *
 * Es la primera mitad del código; la otra es el grado. No tiene que ser
 * bonita: aparece en el acta y lo que importa es que se reconozca y no choque.
 */
function sigla(nombre: string): string {
  const palabras = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (palabras.length === 0) return 'CUR';
  if (palabras.length === 1) {
    return palabras[0].slice(0, 3).toUpperCase().padEnd(3, 'X');
  }
  return `${palabras[0].slice(0, 2)}${palabras[1][0]}`.toUpperCase();
}

@Injectable()
export class CurriculoService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly publicador: Publicador,
  ) {}

  /**
   * Áreas con sus cursos. Catálogo puro: cambia cuando el colegio revisa el
   * plan de estudios, o sea una o dos veces al año.
   */
  async catalogo(
    institucionId: string,
  ): Promise<(Area & { cursos: Curso[] })[]> {
    return this.cache.envolver({
      lectura: 'catalogo:areas-cursos',
      de: { catalogo: ID_UNICO },
      partes: [institucionId],
      cargar: async () => {
        const areas = await this.uow.repositorio(Area).find({
          where: [
            { institucionId, eliminadoEn: IsNull() },
            { institucionId: IsNull(), eliminadoEn: IsNull() },
          ],
          order: { orden: 'ASC', nombre: 'ASC' },
        });
        const cursos = await this.uow.repositorio(Curso).find({
          where: [
            { institucionId, eliminadoEn: IsNull() },
            { institucionId: IsNull(), eliminadoEn: IsNull() },
          ],
          order: { nombre: 'ASC' },
        });

        return areas.map((a) => ({
          ...a,
          cursos: cursos.filter((c) => c.areaId === a.id),
        })) as (Area & { cursos: Curso[] })[];
      },
    });
  }

  /**
   * Los cursos con su grado, su área y quién los dicta.
   *
   * El catálogo por áreas sirve para elegir; esto sirve para administrarlos,
   * que es otra pregunta: cuántas secciones tiene cada curso, qué docente lo
   * lleva y cuántos alumnos lo cursan.
   */
  async cursosAdministrables(institucionId: string): Promise<CursoAdmin[]> {
    return this.bd.consultar<CursoAdmin>(
      `SELECT c.id, c.codigo, c.nombre,
              a.nombre AS area,
              a.id AS "areaId",
              a.codigo_color AS "areaColor",
              g.nombre AS grado,
              g.id AS "gradoId",
              n.nombre AS nivel,
              c.horas_semanales AS "horasSemanales",
              COALESCE(
                (SELECT string_agg(DISTINCT u.nombres || ' ' || u.apellidos, ', ')
                   FROM asignaciones asg
                   JOIN docentes d ON d.id = asg.docente_id
                   JOIN usuarios u ON u.id = d.usuario_id
                  WHERE asg.curso_id = c.id AND asg.eliminado_en IS NULL AND u.institucion_id = $1),
                'Sin asignar') AS docentes,
              (SELECT COUNT(*) FROM asignaciones asg JOIN anios_lectivos an ON an.id = asg.anio_lectivo_id
                WHERE asg.curso_id = c.id AND asg.eliminado_en IS NULL AND an.institucion_id = $1)::int AS secciones,
              (SELECT COUNT(*)
                 FROM asignaciones asg
                 JOIN anios_lectivos an ON an.id = asg.anio_lectivo_id AND an.institucion_id = $1
                 JOIN matriculas m ON m.aula_id = asg.aula_id
                                  AND m.estado = 'activa'
                                  AND m.eliminado_en IS NULL
                WHERE asg.curso_id = c.id AND asg.eliminado_en IS NULL)::int AS alumnos
         FROM cursos c
         JOIN areas a  ON a.id = c.area_id
         JOIN grados g ON g.id = c.grado_id
         JOIN niveles n ON n.id = g.nivel_id
        WHERE c.eliminado_en IS NULL AND (c.institucion_id = $1 OR c.institucion_id IS NULL)
        ORDER BY n.orden, g.numero, c.nombre`,
      [institucionId],
    );
  }

  /**
   * Las áreas del plan de estudios, sin sus cursos.
   *
   * Aparte de `catalogo` porque responde a otra pregunta: los desplegables del
   * panel —el área de un curso nuevo, la especialidad de un docente— solo
   * necesitan la lista, y traer con ella los cursos de todo el colegio para
   * llenar un selector es cargar la pantalla con lo que no va a usar.
   */
  async areas(institucionId: string): Promise<AreaAdmin[]> {
    return this.cache.envolver({
      lectura: 'catalogo:areas',
      de: { catalogo: ID_UNICO },
      partes: [institucionId],
      cargar: () =>
        this.bd.consultar<AreaAdmin>(
          `SELECT a.id, a.nombre, a.codigo_color AS "codigoColor", a.orden,
                  (SELECT COUNT(*) FROM cursos c
                    WHERE c.area_id = a.id AND c.eliminado_en IS NULL AND (c.institucion_id = $1 OR c.institucion_id IS NULL))::int AS cursos
             FROM areas a
            WHERE a.eliminado_en IS NULL AND (a.institucion_id = $1 OR a.institucion_id IS NULL)
            ORDER BY a.orden, a.nombre`,
          [institucionId],
        ),
    });
  }

  /* ── Áreas: el CRUD de Configuración ─────────────────────────
     Las áreas alimentan el selector del alta de cursos y agrupan las
     asignaturas en la libreta. Cada escritura tira el catálogo cacheado y
     avisa por tiempo real, así el selector de un «Nuevo curso» abierto en
     otra pestaña se pone al día sin recargar. */

  async crearArea(
    datos: {
      nombre: string;
      codigoColor?: string | null;
    },
    institucionId: string,
  ): Promise<AreaAdmin> {
    const nombre = datos.nombre.replace(/\s+/g, ' ').trim();
    await this.exigirNombreLibre(nombre, institucionId);

    const [{ siguiente }] = await this.bd.consultar<{ siguiente: number }>(
      `SELECT COALESCE(MAX(orden), 0)::int + 1 AS siguiente
         FROM areas WHERE eliminado_en IS NULL AND (institucion_id = $1 OR institucion_id IS NULL)`,
      [institucionId],
    );

    const area = this.uow.repositorio(Area).create({
      institucionId,
      nombre,
      codigoColor: datos.codigoColor ?? null,
      /* Al final: el orden de las demás no se mueve por abrir una nueva. */
      orden: siguiente,
    });

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Area).save(area);
      await this.avisarArea(area.id);
    });
    await this.cache.invalidar('area.modificada', { catalogo: ID_UNICO });

    return {
      id: area.id,
      nombre: area.nombre,
      codigoColor: area.codigoColor,
      orden: area.orden,
      cursos: 0,
    };
  }

  async editarArea(
    areaId: string,
    cambios: { nombre?: string; codigoColor?: string | null },
    institucionId: string,
  ): Promise<void> {
    const area = await this.areaVigente(areaId, institucionId);

    const nombre = cambios.nombre?.replace(/\s+/g, ' ').trim();
    if (nombre && nombre !== area.nombre) {
      await this.exigirNombreLibre(nombre, institucionId, areaId);
      area.nombre = nombre;
    }
    if (cambios.codigoColor !== undefined) {
      area.codigoColor = cambios.codigoColor;
    }

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Area).save(area);
      await this.avisarArea(areaId);
    });
    await this.cache.invalidar('area.modificada', { catalogo: ID_UNICO });
  }

  /**
   * Borra un área sin cursos.
   *
   * Con cursos no: cada curso tiene que pertenecer a un área, y dejarlos
   * colgando de una borrada los sacaría del selector y de su grupo en la
   * libreta. Primero se mueven los cursos a otra área.
   */
  async borrarArea(areaId: string, institucionId: string): Promise<void> {
    await this.areaVigente(areaId, institucionId);

    const [{ cursos }] = await this.bd.consultar<{ cursos: number }>(
      `SELECT COUNT(*)::int AS cursos FROM cursos
        WHERE area_id = $1 AND eliminado_en IS NULL`,
      [areaId],
    );
    if (cursos > 0) {
      const cuantos = cursos === 1 ? 'un curso' : `${cursos} cursos`;
      throw new Conflicto(
        `El área tiene ${cuantos}: pasalos a otra área antes de borrarla`,
        { cursos },
      );
    }

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Area).softDelete({ id: areaId });
      await this.avisarArea(areaId);
    });
    await this.cache.invalidar('area.modificada', { catalogo: ID_UNICO });
  }

  /**
   * Fija el orden de las áreas: el de los selectores y el de la libreta.
   *
   * Llega la lista entera y no «sube una»: así dos pantallas que reordenan a
   * la vez no dejan dos áreas con el mismo número.
   */
  async ordenarAreas(
    ids: readonly string[],
    institucionId: string,
  ): Promise<void> {
    const vigentes = await this.bd.consultar<{ id: string }>(
      `SELECT id FROM areas WHERE eliminado_en IS NULL AND (institucion_id = $1 OR institucion_id IS NULL)`,
      [institucionId],
    );
    const conocidas = new Set(vigentes.map((a) => a.id));
    if (
      ids.length !== conocidas.size ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !conocidas.has(id))
    ) {
      throw new Conflicto(
        'La lista de áreas cambió mientras se ordenaba: volvé a intentarlo',
      );
    }

    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE areas a SET orden = o.n, actualizado_en = now()
           FROM unnest($1::uuid[]) WITH ORDINALITY AS o(id, n)
          WHERE a.id = o.id AND a.institucion_id = $2`,
        [ids, institucionId],
      );
      if (ids.length > 0) await this.avisarArea(ids[0]);
    });
    await this.cache.invalidar('area.modificada', { catalogo: ID_UNICO });
  }

  private async areaVigente(
    areaId: string,
    institucionId: string,
  ): Promise<Area> {
    const area = await this.uow.repositorio(Area).findOne({
      where: { id: areaId, institucionId, eliminadoEn: IsNull() },
    });
    if (!area) throw new NoEncontrado('el área', areaId);
    return area;
  }

  /** Sin distinguir mayúsculas: «matemática» y «Matemática» serían la misma. */
  private async exigirNombreLibre(
    nombre: string,
    institucionId: string,
    salvo?: string,
  ): Promise<void> {
    const repetida = await this.bd.uno<{ id: string }>(
      `SELECT id FROM areas
        WHERE lower(nombre) = lower($1) AND eliminado_en IS NULL
          AND ($2::uuid IS NULL OR id <> $2::uuid)
          AND (institucion_id = $3 OR institucion_id IS NULL)`,
      [nombre, salvo ?? null, institucionId],
    );
    if (repetida) {
      throw new Conflicto('Ya hay un área con ese nombre', { nombre });
    }
  }

  private avisarArea(areaId: string): Promise<void> {
    return this.publicador.publicar(
      evento(EVENTOS.AreaModificada, 'area', areaId, { areaId }),
    );
  }

  /**
   * Competencias y criterios de un curso.
   *
   * Es lo que define las columnas de la libreta: la matriz que el docente
   * rellena es estudiante × criterio, no una nota suelta por curso.
   */
  async competenciasDe(cursoId: string): Promise<CompetenciaConCriterios[]> {
    return this.cache.envolver({
      lectura: 'catalogo:competencias',
      de: { curso: cursoId },
      cargar: async () => {
        const competencias = await this.uow.repositorio(Competencia).find({
          where: { cursoId, eliminadoEn: IsNull() },
          order: { orden: 'ASC' },
        });

        if (competencias.length === 0) return [];

        const criterios = await this.uow.repositorio(Criterio).find({
          where: competencias.map((c) => ({
            competenciaId: c.id,
            eliminadoEn: IsNull(),
          })),
          order: { orden: 'ASC' },
        });

        return competencias.map((c) => ({
          id: c.id,
          codigo: c.codigo,
          descripcion: c.descripcion,
          criterios: criterios
            .filter((cr) => cr.competenciaId === c.id)
            .map((cr) => ({
              id: cr.id,
              descripcion: cr.descripcion,
              peso: Number(cr.peso),
            })),
        }));
      },
    });
  }

  /**
   * El criterio con ese id, o el error si no existe.
   *
   * Sirve para las operaciones que llegan con el id del criterio y necesitan
   * subir hasta su competencia y su curso —revisar el permiso, invalidar la
   * caché— sin pedirle esos datos de más al que llama.
   */
  private async criterioExistente(criterioId: string): Promise<Criterio> {
    const criterio = await this.uow
      .repositorio(Criterio)
      .findOne({ where: { id: criterioId, eliminadoEn: IsNull() } });
    if (!criterio) throw new NoEncontrado('el criterio', criterioId);
    return criterio;
  }

  /**
   * Solo quien dicta el curso —o administración— arma su rúbrica.
   *
   * Es la misma regla que usa `calificacion.service.ts` para calificar: un
   * docente edita lo suyo, no el curso de un colega.
   */
  private async exigirDuenoDelCurso(
    actor: Actor,
    cursoId: string,
  ): Promise<void> {
    const propio = await this.bd.uno<{ id: string }>(
      `SELECT id FROM cursos WHERE id = $1 AND institucion_id = $2 AND eliminado_en IS NULL`,
      [cursoId, actor.institucionId],
    );
    if (!propio)
      throw new SinPermiso(
        'El curso no pertenece a tu institución o es un catálogo compartido de solo lectura',
      );
    if (administra(actor, 'aulas', 'cursos')) return;
    if (!actor.docenteId) {
      throw new SinPermiso(
        'Tu cuenta no puede editar la rúbrica de este curso',
      );
    }
    const asignado = await this.bd.consultar(
      `SELECT 1 FROM asignaciones WHERE curso_id = $1 AND docente_id = $2 AND eliminado_en IS NULL LIMIT 1`,
      [cursoId, actor.docenteId],
    );
    if (!asignado.length) throw new SinPermiso('No dictas ese curso');
  }

  /** Siguiente `orden`: lo nuevo va al final de la lista, no antes de nada. */
  private async siguienteOrden(
    tabla: 'competencias' | 'criterios',
    columna: 'curso_id' | 'competencia_id',
    valor: string,
  ): Promise<number> {
    const [fila] = await this.bd.consultar<{ siguiente: number }>(
      `SELECT COALESCE(MAX(orden), -1) + 1 AS siguiente FROM ${tabla} WHERE ${columna} = $1 AND eliminado_en IS NULL`,
      [valor],
    );
    return Number(fila.siguiente);
  }

  /**
   * Abre una competencia nueva en un curso, al final de la lista.
   *
   * El código no lo escribe quien la crea —la pantalla solo pide el nombre—,
   * así que se arma solo a partir de la descripción, igual que el código de un
   * curso se arma solo a partir de su nombre.
   */
  async crearCompetencia(
    datos: { cursoId: string; descripcion: string },
    actor: Actor,
  ): Promise<CompetenciaConCriterios> {
    await this.exigirDuenoDelCurso(actor, datos.cursoId);
    const descripcion = datos.descripcion.trim();
    if (!descripcion)
      throw new ReglaViolada('La competencia necesita una descripción');

    const competencia = await this.uow.ejecutar(async (gestor) => {
      const orden = await this.siguienteOrden(
        'competencias',
        'curso_id',
        datos.cursoId,
      );
      const repo = gestor.getRepository(Competencia);
      const fila = repo.create({
        cursoId: datos.cursoId,
        codigo: `${sigla(descripcion)}${orden + 1}`,
        descripcion,
        orden,
      });
      await repo.save(fila);
      return fila;
    });

    await this.cache.invalidar('curso.modificado', {
      catalogo: ID_UNICO,
      curso: datos.cursoId,
    });

    return {
      id: competencia.id,
      codigo: competencia.codigo,
      descripcion,
      criterios: [],
    };
  }

  /** Renombra una competencia. Su código y sus criterios no se tocan. */
  async editarCompetencia(
    id: string,
    datos: { descripcion: string },
    actor: Actor,
  ): Promise<void> {
    const competencia = await this.uow
      .repositorio(Competencia)
      .findOne({ where: { id, eliminadoEn: IsNull() } });
    if (!competencia) throw new NoEncontrado('la competencia', id);
    await this.exigirDuenoDelCurso(actor, competencia.cursoId);

    const descripcion = datos.descripcion.trim();
    if (!descripcion)
      throw new ReglaViolada('La competencia necesita una descripción');

    await this.uow.ejecutar(async (gestor) => {
      competencia.descripcion = descripcion;
      await gestor.getRepository(Competencia).save(competencia);
    });

    await this.cache.invalidar('curso.modificado', {
      catalogo: ID_UNICO,
      curso: competencia.cursoId,
    });
  }

  /**
   * Da de baja una competencia, con sus criterios.
   *
   * Los criterios cuelgan de la competencia: borrarla sin ellos los dejaría
   * huérfanos y seguirían apareciendo en la matriz de notas de todos modos,
   * porque `matrizDe` no filtra por la competencia sino por cada criterio.
   */
  async borrarCompetencia(id: string, actor: Actor): Promise<void> {
    const competencia = await this.uow
      .repositorio(Competencia)
      .findOne({ where: { id, eliminadoEn: IsNull() } });
    if (!competencia) throw new NoEncontrado('la competencia', id);
    await this.exigirDuenoDelCurso(actor, competencia.cursoId);

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Criterio).softDelete({ competenciaId: id });
      await gestor.getRepository(Competencia).softDelete(id);
    });

    await this.cache.invalidar('curso.modificado', {
      catalogo: ID_UNICO,
      curso: competencia.cursoId,
    });
  }

  /** Abre un criterio nuevo en una competencia, al final de la lista. */
  async crearCriterio(
    datos: { competenciaId: string; descripcion: string },
    actor: Actor,
  ): Promise<{ id: string; descripcion: string; peso: number }> {
    const competencia = await this.uow
      .repositorio(Competencia)
      .findOne({ where: { id: datos.competenciaId, eliminadoEn: IsNull() } });
    if (!competencia)
      throw new NoEncontrado('la competencia', datos.competenciaId);
    await this.exigirDuenoDelCurso(actor, competencia.cursoId);

    const descripcion = datos.descripcion.trim();
    if (!descripcion)
      throw new ReglaViolada('El criterio necesita una descripción');

    const criterio = await this.uow.ejecutar(async (gestor) => {
      const orden = await this.siguienteOrden(
        'criterios',
        'competencia_id',
        datos.competenciaId,
      );
      const repo = gestor.getRepository(Criterio);
      const fila = repo.create({
        competenciaId: datos.competenciaId,
        descripcion,
        orden,
      });
      await repo.save(fila);
      return fila;
    });

    await this.cache.invalidar('curso.modificado', {
      catalogo: ID_UNICO,
      curso: competencia.cursoId,
    });

    return { id: criterio.id, descripcion, peso: 0 };
  }

  /** Renombra un criterio. Su peso no se toca. */
  async editarCriterio(
    id: string,
    datos: { descripcion: string },
    actor: Actor,
  ): Promise<void> {
    const criterio = await this.criterioExistente(id);
    const competencia = await this.uow
      .repositorio(Competencia)
      .findOne({ where: { id: criterio.competenciaId } });
    if (!competencia)
      throw new NoEncontrado('la competencia', criterio.competenciaId);
    await this.exigirDuenoDelCurso(actor, competencia.cursoId);

    const descripcion = datos.descripcion.trim();
    if (!descripcion)
      throw new ReglaViolada('El criterio necesita una descripción');

    await this.uow.ejecutar(async (gestor) => {
      criterio.descripcion = descripcion;
      await gestor.getRepository(Criterio).save(criterio);
    });

    await this.cache.invalidar('curso.modificado', {
      catalogo: ID_UNICO,
      curso: competencia.cursoId,
    });
  }

  /**
   * Da de baja un criterio suelto.
   *
   * Las notas que ya se pusieron con él —de rúbrica o cargadas a mano— quedan
   * en la base tal cual: el criterio deja de verse en la matriz, no se
   * reescribe la historia de lo que ya se calificó.
   */
  async borrarCriterio(id: string, actor: Actor): Promise<void> {
    const criterio = await this.criterioExistente(id);
    const competencia = await this.uow
      .repositorio(Competencia)
      .findOne({ where: { id: criterio.competenciaId } });
    if (!competencia)
      throw new NoEncontrado('la competencia', criterio.competenciaId);
    await this.exigirDuenoDelCurso(actor, competencia.cursoId);

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Criterio).softDelete(id);
    });

    await this.cache.invalidar('curso.modificado', {
      catalogo: ID_UNICO,
      curso: competencia.cursoId,
    });
  }

  /**
   * Comprueba que los pesos de una competencia suman 100.
   *
   * No va como restricción de tabla porque durante la edición el total pasa
   * necesariamente por estados intermedios; se valida al guardar el conjunto.
   * Se tolera un céntimo de desvío por el redondeo de los decimales.
   */
  validarPesos(criterios: readonly { peso: number }[]): void {
    if (criterios.length === 0) return;
    const suma = criterios.reduce((total, c) => total + c.peso, 0);
    if (Math.abs(suma - 100) > 0.01) {
      throw new ReglaViolada(
        `Los pesos de los criterios deben sumar 100, y suman ${suma}`,
        {
          suma,
        },
      );
    }
  }

  /**
   * Da de alta un curso del plan de estudios.
   *
   * El curso es del **grado**, no del aula: «Álgebra de 5.º de secundaria» es
   * uno solo aunque se dicte en tres secciones. Lo que ata un curso a un aula
   * y a un docente es la asignación, que vive en `programacion`; separarlos es
   * lo que permite que el plan de estudios sea estable mientras las secciones
   * cambian cada año.
   */
  async crearCurso(
    datos: {
      areaId: string;
      gradoId: string;
      nombre: string;
      codigo?: string;
      horasSemanales?: number;
    },
    institucionId: string,
  ): Promise<Curso> {
    const nombre = datos.nombre.trim();

    const repetido = await this.uow.repositorio(Curso).findOne({
      where: [
        {
          gradoId: datos.gradoId,
          nombre,
          institucionId,
          eliminadoEn: IsNull(),
        },
        {
          gradoId: datos.gradoId,
          nombre,
          institucionId: IsNull(),
          eliminadoEn: IsNull(),
        },
      ],
    });

    if (repetido) {
      throw new Conflicto('Ese grado ya tiene un curso con ese nombre', {
        nombre,
      });
    }

    const repo = this.uow.repositorio(Curso);
    const curso = repo.create({
      institucionId,
      areaId: datos.areaId,
      gradoId: datos.gradoId,
      nombre,
      /* Sin código lo arma el servidor con la sigla del nombre y el grado, que
         es el mismo que le propone la pantalla mientras se escribe el alta. */
      codigo:
        datos.codigo?.trim() ||
        (
          await this.codigoSugerido(
            { gradoId: datos.gradoId, nombre },
            institucionId,
          )
        ).codigo,
      horasSemanales: datos.horasSemanales ?? 2,
    });

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Curso).save(curso);
      await this.publicador.publicar(
        evento(EVENTOS.CursoCreado, 'curso', curso.id, { cursoId: curso.id }),
      );
    });

    /* El catálogo se cachea un día entero porque casi nunca cambia; cuando
       cambia hay que decirlo, o el curso nuevo tarda hasta mañana en salir. */
    await this.cache.invalidar('curso.creado', { catalogo: ID_UNICO });

    return curso;
  }

  /**
   * Elimina un curso del plan de estudios.
   *
   * Solo si no se dicta en ninguna aula: mientras tenga asignaciones, sus
   * clases, notas y horario dependen de él. Se dice en cuáles, para que se lo
   * retire de ellas primero desde el aula. Sus competencias y criterios se van
   * con él: sin el curso no hay dónde usarlos.
   */
  async eliminarCurso(cursoId: string, institucionId: string): Promise<void> {
    const curso = await this.uow.repositorio(Curso).findOne({
      where: { id: cursoId, institucionId, eliminadoEn: IsNull() },
    });
    if (!curso) throw new NoEncontrado('el curso', cursoId);

    const aulas = await this.bd.consultar<{ aula: string }>(
      `SELECT g.nombre || ' ' || au.letra AS aula
         FROM asignaciones a
         JOIN aulas au ON au.id = a.aula_id AND au.eliminado_en IS NULL
         JOIN grados g ON g.id = au.grado_id
        WHERE a.curso_id = $1 AND a.eliminado_en IS NULL
        ORDER BY 1`,
      [cursoId],
    );
    if (aulas.length > 0) {
      const lista = aulas.map((a) => a.aula).join(', ');
      throw new Conflicto(
        `El curso se dicta en ${lista}: retíralo de ${aulas.length === 1 ? 'esa aula' : 'esas aulas'} antes de eliminarlo`,
        { aulas: aulas.map((a) => a.aula) },
      );
    }

    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE criterios SET eliminado_en = now(), actualizado_en = now()
          WHERE eliminado_en IS NULL
            AND competencia_id IN (SELECT id FROM competencias WHERE curso_id = $1)`,
        [cursoId],
      );
      await gestor.query(
        `UPDATE competencias SET eliminado_en = now(), actualizado_en = now()
          WHERE curso_id = $1 AND eliminado_en IS NULL`,
        [cursoId],
      );
      await gestor.getRepository(Curso).softDelete({ id: cursoId });
      await this.publicador.publicar(
        evento(EVENTOS.CursoEliminado, 'curso', cursoId, { cursoId }),
      );
    });

    await this.cache.invalidar('curso.eliminado', {
      catalogo: ID_UNICO,
      curso: cursoId,
    });
  }

  /**
   * Cambia lo que es del curso: su nombre, su área y sus horas.
   *
   * El grado no: un curso es de un grado —«Álgebra de 5.º»— y moverlo de grado
   * es abrir otro curso, no editar este. Sus notas, sus competencias y sus
   * asignaciones cuelgan de él y quedarían colgando del grado equivocado.
   *
   * Lo que la pantalla del curso enseña y aquí no se toca —el docente, las
   * secciones, los alumnos— no es del curso: sale de la asignación y de la
   * matrícula, y se cambia desde el aula.
   */
  async editarCurso(
    cursoId: string,
    cambios: {
      nombre?: string;
      areaId?: string;
      codigo?: string;
      horasSemanales?: number;
    },
    institucionId: string,
  ): Promise<Curso> {
    const repo = this.uow.repositorio(Curso);
    const curso = await repo.findOne({
      where: { id: cursoId, institucionId, eliminadoEn: IsNull() },
    });

    if (!curso) throw new NoEncontrado('el curso', cursoId);

    const nombre = cambios.nombre?.trim();

    if (nombre && nombre !== curso.nombre) {
      const repetido = await repo.findOne({
        where: [
          {
            gradoId: curso.gradoId,
            nombre,
            institucionId,
            eliminadoEn: IsNull(),
          },
          {
            gradoId: curso.gradoId,
            nombre,
            institucionId: IsNull(),
            eliminadoEn: IsNull(),
          },
        ],
      });
      if (repetido) {
        throw new Conflicto('Ese grado ya tiene un curso con ese nombre', {
          nombre,
        });
      }
      curso.nombre = nombre;
    }

    const codigo = cambios.codigo?.trim();
    if (codigo && codigo !== curso.codigo) {
      const repetido = await repo.findOne({
        where: [
          { codigo, institucionId, eliminadoEn: IsNull() },
          { codigo, institucionId: IsNull(), eliminadoEn: IsNull() },
        ],
      });
      if (repetido) {
        throw new Conflicto('Ya hay un curso con ese código', { codigo });
      }
      curso.codigo = codigo;
    }

    if (cambios.areaId !== undefined) curso.areaId = cambios.areaId;
    if (cambios.horasSemanales !== undefined) {
      curso.horasSemanales = cambios.horasSemanales;
    }

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Curso).save(curso);
      await this.publicador.publicar(
        evento(EVENTOS.CursoActualizado, 'curso', curso.id, {
          cursoId: curso.id,
        }),
      );
    });

    /* El catálogo y las competencias se cachean por un día: sin decirlo, el
       nombre nuevo tardaría hasta mañana en salir en el listado. */
    await this.cache.invalidar('curso.modificado', {
      catalogo: ID_UNICO,
      curso: cursoId,
    });

    return curso;
  }

  /**
   * Un código libre para un curso, con el nombre y el grado que se le van a
   * poner.
   *
   * Lo calcula el servidor porque es el único que sabe qué códigos están
   * tomados: el portal lo pedía a una lista escrita en el propio portal, así
   * que proponía códigos ya usados en cuanto el colegio creaba cursos suyos.
   */
  async codigoSugerido(
    datos: {
      gradoId: string;
      nombre: string;
    },
    institucionId: string,
  ): Promise<{ codigo: string }> {
    const grado = await this.bd.uno<{ nombre: string; numero: number }>(
      `SELECT g.nombre, g.numero, n.nombre AS nivel
         FROM grados g JOIN niveles n ON n.id = g.nivel_id
        WHERE g.id = $1`,
      [datos.gradoId],
    );

    if (!grado) throw new NoEncontrado('el grado', datos.gradoId);

    const base = sigla(datos.nombre);
    const sufijo = await this.sufijoDeGrado(datos.gradoId);

    const tomados = await this.bd.consultar<{ codigo: string }>(
      `SELECT codigo FROM cursos
        WHERE codigo LIKE $1 AND eliminado_en IS NULL
          AND (institucion_id = $2 OR institucion_id IS NULL)`,
      [`${base}%-${sufijo}`, institucionId],
    );

    const usados = new Set(tomados.map((c) => c.codigo));

    let codigo = `${base}-${sufijo}`;
    let n = 2;
    while (usados.has(codigo)) codigo = `${base}${n++}-${sufijo}`;

    return { codigo };
  }

  /** Sigla del nivel y número del grado: «1.º de primaria» → «P1». */
  private async sufijoDeGrado(gradoId: string): Promise<string> {
    const fila = await this.bd.uno<{ inicial: string; numero: number }>(
      `SELECT UPPER(LEFT(n.nombre, 1)) AS inicial, g.numero
         FROM grados g JOIN niveles n ON n.id = g.nivel_id
        WHERE g.id = $1`,
      [gradoId],
    );

    return `${fila?.inicial ?? 'X'}${fila?.numero ?? 0}`;
  }
}
