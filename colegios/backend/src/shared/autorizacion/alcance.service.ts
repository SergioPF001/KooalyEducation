import { Inject, Injectable } from '@nestjs/common';
import { SinPermiso } from '../common/errores/errores-dominio';
import { administra, type Actor } from './actor';
import type { ModuloAdmin } from './modulos';
import { RecursosInstitucionService } from './recursos-institucion.service';
import { BASE_DE_DATOS, type BaseDeDatos } from '../database/base-de-datos';

/**
 * Resolución de alcance: sobre *quién* puede actuar el actor.
 *
 * Es la mitad que suele faltar. Con RBAC a secas, el rol «apoderado» abre el
 * endpoint de notas y cualquier padre puede pedir las de cualquier alumno
 * cambiando un identificador en la URL. Aquí se comprueba la pertenencia real
 * contra la base.
 *
 * La autorización no usa caché: revocar un vínculo tiene efecto en la siguiente
 * petición aun si el evento de invalidación se retrasa. Los listados sí pueden
 * cachearse después de superar esta comprobación, no sustituirla.
 */
@Injectable()
export class AlcanceService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly recursos: RecursosInstitucionService,
  ) {}

  /** Los pupilos vigentes de un apoderado. */
  async pupilosDe(apoderadoId: string): Promise<string[]> {
    const filas: { alumno_id: string }[] = await this.bd.consultar(
      `SELECT v.alumno_id
             FROM apoderado_alumno v
             JOIN apoderados ap ON ap.id = v.apoderado_id AND ap.eliminado_en IS NULL
             JOIN usuarios up ON up.id = ap.usuario_id AND up.eliminado_en IS NULL
             JOIN alumnos al ON al.id = v.alumno_id AND al.eliminado_en IS NULL
             JOIN usuarios ua ON ua.id = al.usuario_id AND ua.eliminado_en IS NULL
            WHERE v.apoderado_id = $1
              AND ua.institucion_id = up.institucion_id
              AND v.eliminado_en IS NULL
              AND v.desde <= CURRENT_DATE
              AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)`,
      [apoderadoId],
    );
    return filas.map((f) => f.alumno_id);
  }

  /** Las asignaciones que dicta un docente en el año en curso. */
  async asignacionesDe(docenteId: string): Promise<string[]> {
    /* La tabla llega en el paso 3. Hasta entonces devuelve vacío en vez de
           fallar, para que el módulo pueda montarse y probarse por separado. */
    const existe: { existe: boolean }[] = await this.bd.consultar(
      `SELECT to_regclass('public.asignaciones') IS NOT NULL AS existe`,
    );
    if (!existe[0]?.existe) return [];

    const filas: { id: string }[] = await this.bd.consultar(
      `SELECT a.id
             FROM asignaciones a
             JOIN anios_lectivos al ON al.id = a.anio_lectivo_id
            WHERE a.docente_id = $1
              AND a.eliminado_en IS NULL
              AND al.estado = 'activo'`,
      [docenteId],
    );
    return filas.map((f) => f.id);
  }

  /**
   * Comprueba que el actor puede leer los datos de este alumno.
   *
   * El propio alumno sí; su apoderado vigente, también; el docente que le dicta
   * algo, también —eso se afina en el paso 3, cuando exista la asignación—; y
   * administración por alcance institucional.
   */
  async exigirAccesoAlumno(
    actor: Actor,
    alumnoId: string,
    modulos: readonly ModuloAdmin[] = [],
    permitirDocente = true,
  ): Promise<void> {
    await this.recursos.exigir(actor, 'alumno', [alumnoId]);
    if (
      administra(actor, ...modulos) ||
      (modulos.includes('pagos') && actor.roles.includes('tesoreria'))
    )
      return;

    if (actor.alumnoId === alumnoId) return;

    if (actor.apoderadoId) {
      const pupilos = await this.pupilosDe(actor.apoderadoId);
      if (pupilos.includes(alumnoId)) return;
    }

    if (
      permitirDocente &&
      actor.docenteId &&
      (await this.docenteEnseniaA(actor.docenteId, alumnoId))
    )
      return;

    /* No se distingue «no existe» de «no te corresponde»: decir cuál es
       revelaría qué identificadores son válidos. */
    throw new SinPermiso('No tienes acceso a los datos de este alumno');
  }

  /**
   * Comprueba que el actor puede entrar a la sala en vivo de esta asignación.
   *
   * Sin esto, cualquiera que abra un socket y adivine un identificador podría
   * unirse a la sala de una clase ajena y enterarse de sus cambios de
   * material en cuanto ocurren.
   */
  async exigirAccesoAsignacion(
    actor: Actor,
    asignacionId: string,
  ): Promise<void> {
    await this.recursos.exigir(actor, 'asignacion', [asignacionId]);
    if (administra(actor, 'aulas', 'cursos', 'notas', 'asistencia', 'anuncios'))
      return;

    if (
      actor.docenteId &&
      (await this.docenteDictaAsignacion(actor.docenteId, asignacionId))
    )
      return;

    if (
      actor.alumnoId &&
      (await this.alumnoEnAsignacion(actor.alumnoId, asignacionId))
    )
      return;

    if (actor.apoderadoId) {
      const pupilos = await this.pupilosDe(actor.apoderadoId);
      for (const alumnoId of pupilos) {
        if (await this.alumnoEnAsignacion(alumnoId, asignacionId)) return;
      }
    }

    throw new SinPermiso('No tienes acceso a esa asignación');
  }

  private async docenteDictaAsignacion(
    docenteId: string,
    asignacionId: string,
  ): Promise<boolean> {
    const filas: { hay: number }[] = await this.bd.consultar(
      `SELECT 1 AS hay
         FROM asignaciones
        WHERE id = $1 AND docente_id = $2 AND eliminado_en IS NULL
        LIMIT 1`,
      [asignacionId, docenteId],
    );
    return filas.length > 0;
  }

  private async alumnoEnAsignacion(
    alumnoId: string,
    asignacionId: string,
  ): Promise<boolean> {
    const filas: { hay: number }[] = await this.bd.consultar(
      `SELECT 1 AS hay
         FROM matriculas m
         JOIN asignaciones a ON a.aula_id = m.aula_id
        WHERE a.id = $1
          AND m.alumno_id = $2
          AND m.anio_lectivo_id = a.anio_lectivo_id
          AND m.estado = 'activa'
          AND m.eliminado_en IS NULL
          AND a.eliminado_en IS NULL
        LIMIT 1`,
      [asignacionId, alumnoId],
    );
    return filas.length > 0;
  }

  /**
   * Comprueba que el actor puede entrar al foro privado de esta aula.
   *
   * Admin siempre; el docente solo si es el tutor del aula; el alumno solo si
   * tiene matrícula activa ahí. Sin rama de apoderado: el foro por aula es
   * cosa de alumnos y su tutor, nadie más —a diferencia de notas o asistencia,
   * aquí no hay pedido de que la familia pueda mirar.
   */
  async exigirAccesoAula(actor: Actor, aulaId: string): Promise<void> {
    await this.recursos.exigir(actor, 'aula', [aulaId]);
    if (administra(actor, 'aulas')) return;

    if (
      actor.docenteId &&
      (await this.docenteTutorDeAula(actor.docenteId, aulaId))
    )
      return;

    if (actor.alumnoId && (await this.alumnoEnAula(actor.alumnoId, aulaId)))
      return;

    throw new SinPermiso('No tienes acceso a esa aula');
  }

  /** Las nóminas/matrices son del docente asignado o del módulo administrativo. */
  async exigirGestionAsignacion(
    actor: Actor,
    asignacionId: string,
    modulos: readonly ModuloAdmin[] = ['aulas', 'cursos', 'notas'],
  ): Promise<void> {
    await this.recursos.exigir(actor, 'asignacion', [asignacionId]);
    if (administra(actor, ...modulos)) return;
    if (
      actor.docenteId &&
      (await this.docenteDictaAsignacion(actor.docenteId, asignacionId))
    )
      return;
    throw new SinPermiso('No tienes acceso a los registros de esa asignación');
  }

  async exigirConsultaAula(
    actor: Actor,
    aulaId: string,
    modulos: readonly ModuloAdmin[],
    permitirFamilia = false,
  ): Promise<void> {
    await this.recursos.exigir(actor, 'aula', [aulaId]);
    if (administra(actor, ...modulos)) return;
    if (actor.docenteId) {
      const dicta = await this.bd.uno<{ hay: number }>(
        `SELECT 1 AS hay FROM asignaciones
          WHERE aula_id = $1 AND docente_id = $2 AND eliminado_en IS NULL LIMIT 1`,
        [aulaId, actor.docenteId],
      );
      if (dicta || (await this.docenteTutorDeAula(actor.docenteId, aulaId)))
        return;
    }
    if (permitirFamilia) {
      if (actor.alumnoId && (await this.alumnoEnAula(actor.alumnoId, aulaId)))
        return;
      if (actor.apoderadoId) {
        for (const alumnoId of await this.pupilosDe(actor.apoderadoId)) {
          if (await this.alumnoEnAula(alumnoId, aulaId)) return;
        }
      }
    }
    throw new SinPermiso('No tienes acceso a los registros de esa aula');
  }

  private async docenteTutorDeAula(
    docenteId: string,
    aulaId: string,
  ): Promise<boolean> {
    const filas: { hay: number }[] = await this.bd.consultar(
      `SELECT 1 AS hay
         FROM aulas
        WHERE id = $1 AND tutor_docente_id = $2 AND eliminado_en IS NULL
        LIMIT 1`,
      [aulaId, docenteId],
    );
    return filas.length > 0;
  }

  private async alumnoEnAula(
    alumnoId: string,
    aulaId: string,
  ): Promise<boolean> {
    const filas: { hay: number }[] = await this.bd.consultar(
      `SELECT 1 AS hay
         FROM matriculas
        WHERE aula_id = $1
          AND alumno_id = $2
          AND estado = 'activa'
          AND eliminado_en IS NULL
        LIMIT 1`,
      [aulaId, alumnoId],
    );
    return filas.length > 0;
  }

  /**
   * Las aulas del actor: la del alumno matriculado, o las que tutorea el
   * docente. Es lo que resuelve a qué foro entra alguien que no da un aula
   * explícita —el caso normal— y con qué opciones pintar el selector cuando
   * un docente tutorea más de una.
   *
   * Sin caché: a diferencia de `pupilosDe`/`asignacionesDe` —que se consultan
   * en cada petición de otros módulos— esta solo la usa el foro, y agregar su
   * propia invalidación cruzada (matrícula por un lado, tutoría por otro)
   * costaba más de lo que ahorraba.
   */
  async misAulasDe(
    actor: Actor,
  ): Promise<{ aulaId: string; nombre: string }[]> {
    if (actor.alumnoId) {
      const filas: { aula_id: string; nombre: string }[] =
        await this.bd.consultar(
          `SELECT au.id AS aula_id, g.nombre || ' ' || au.letra AS nombre
             FROM matriculas m
             JOIN aulas au  ON au.id = m.aula_id
             JOIN grados g  ON g.id = au.grado_id
            WHERE m.alumno_id = $1
              AND m.estado = 'activa'
              AND m.eliminado_en IS NULL
              AND au.eliminado_en IS NULL
            ORDER BY m.creado_en DESC`,
          [actor.alumnoId],
        );
      return filas.map((f) => ({ aulaId: f.aula_id, nombre: f.nombre }));
    }

    if (actor.docenteId) {
      const filas: { aula_id: string; nombre: string }[] =
        await this.bd.consultar(
          `SELECT au.id AS aula_id, g.nombre || ' ' || au.letra AS nombre
             FROM aulas au
             JOIN grados g ON g.id = au.grado_id
             JOIN anios_lectivos al ON al.id = au.anio_lectivo_id
            WHERE au.tutor_docente_id = $1
              AND au.eliminado_en IS NULL
              AND al.estado = 'activo'
            ORDER BY nombre`,
          [actor.docenteId],
        );
      return filas.map((f) => ({ aulaId: f.aula_id, nombre: f.nombre }));
    }

    return [];
  }

  /**
   * Comprueba que el actor participa en esta conversación.
   *
   * Sin bypass de admin: un chat es privado entre quienes lo integran, no un
   * canal que administración pueda auditar entrando por identificador. Se
   * comprueba por `usuarioId` y no por alumnoId/docenteId/apoderadoId: la
   * conversación es entre personas, no entre roles.
   */
  async exigirAccesoConversacion(
    actor: Actor,
    conversacionId: string,
  ): Promise<void> {
    const filas: { hay: number }[] = await this.bd.consultar(
      `SELECT 1 AS hay
         FROM conversacion_participantes
        WHERE conversacion_id = $1
          AND usuario_id = $2
          AND salio_en IS NULL
          AND eliminado_en IS NULL
        LIMIT 1`,
      [conversacionId, actor.usuarioId],
    );
    if (filas.length === 0) {
      throw new SinPermiso('No participas en esa conversación');
    }
  }

  /** ¿Este docente dicta algo a este alumno? */
  private async docenteEnseniaA(
    docenteId: string,
    alumnoId: string,
  ): Promise<boolean> {
    const existe: { existe: boolean }[] = await this.bd.consultar(
      `SELECT to_regclass('public.matriculas') IS NOT NULL
          AND to_regclass('public.asignaciones') IS NOT NULL AS existe`,
    );
    if (!existe[0]?.existe) return false;

    const filas: { hay: number }[] = await this.bd.consultar(
      `SELECT 1 AS hay
         FROM matriculas m
         JOIN asignaciones a ON a.aula_id = m.aula_id
        WHERE m.alumno_id = $1
          AND a.docente_id = $2
          AND m.anio_lectivo_id = a.anio_lectivo_id
          AND m.estado = 'activa'
          AND m.eliminado_en IS NULL
          AND a.eliminado_en IS NULL
        LIMIT 1`,
      [alumnoId, docenteId],
    );
    return filas.length > 0;
  }
}
