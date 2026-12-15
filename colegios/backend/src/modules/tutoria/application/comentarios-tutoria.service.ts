import { Inject, Injectable } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import {
  alcanceInstitucional,
  administra,
  type Actor,
} from '../../../shared/autorizacion/actor';
import {
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import {
  VentanaComentariosService,
  type VentanaAbierta,
} from './ventana-comentarios.service';

/** El rol sin privilegios bajo el que se escribe: ver la migración. */
const ROL_ESCRITURA = 'kooaly_tutoria';

/** Código de PostgreSQL para una fila que la política de RLS rechaza. */
const VIOLA_RLS = '42501';

export interface AulaTutorada {
  id: string;
  nombre: string;
  alumnos: number;
  /** Comentarios ya escritos —no vacíos— en el periodo de la ventana. */
  escritos: number;
}

export interface EstadoTutoria {
  /** ¿Es tutor de alguna aula este año? Si no, no hay nada que mostrar. */
  tutor: boolean;
  ventana: VentanaAbierta | null;
  aulas: AulaTutorada[];
}

export interface ComentarioDeAlumno {
  alumnoId: string;
  codigo: string;
  nombres: string;
  apellidos: string;
  /** Foto privada (`/archivos/<id>`); el portal la baja autenticado. */
  avatarUrl: string | null;
  comentario: string;
  actualizadoEn: string | null;
}

export interface ComentariosDeTutoria {
  periodo: { id: string; nombre: string; terminaEn: string };
  /** Se puede escribir: la ventana de este periodo está abierta hoy. */
  abierta: boolean;
  aulas: { id: string; nombre: string; alumnos: ComentarioDeAlumno[] }[];
}

/**
 * Los comentarios de tutoría de la libreta.
 *
 * Tres garantías, cada una en su capa:
 *
 *  · **El autor sale del token.** El docente que firma es `actor.docenteId`,
 *    que el guardia resolvió a partir del JWT. El cuerpo de la petición no
 *    lleva tutor —el DTO lo rechazaría—.
 *  · **La base decide quién escribe.** Se escribe bajo el rol
 *    `kooaly_tutoria` con `app.usuario_id` fijado al usuario del token, y la
 *    política de RLS rechaza la fila si ese usuario no es el tutor del aula
 *    del alumno. Aunque un error en este servicio dejara pasar a otro
 *    docente, la base no.
 *  · **El plazo sale de Redis.** Si la ventana del periodo no está abierta,
 *    no se escribe; la consulta es un `GET`, sin cálculo de fechas.
 */
@Injectable()
export class ComentariosTutoriaService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly publicador: Publicador,
    private readonly ventana: VentanaComentariosService,
  ) {}

  /** Lo que necesita el aviso de Calificaciones: si es tutor y si hay plazo. */
  async estado(actor: Actor): Promise<EstadoTutoria> {
    if (!actor.docenteId) return { tutor: false, ventana: null, aulas: [] };

    const aulas = await this.aulasTutoradas(actor.docenteId);
    if (aulas.length === 0) return { tutor: false, ventana: null, aulas: [] };

    const ventana = await this.ventana.ventanaDe(actor.institucionId);
    if (!ventana) return { tutor: true, ventana: null, aulas };

    const escritos = await this.bd.consultar<{ aulaId: string; n: number }>(
      `SELECT aula_id AS "aulaId", COUNT(*)::int AS n
         FROM comentarios_libreta
        WHERE aula_id = ANY($1::uuid[]) AND periodo_id = $2
          AND eliminado_en IS NULL AND btrim(comentario) <> ''
        GROUP BY aula_id`,
      [aulas.map((a) => a.id), ventana.periodoId],
    );
    const porAula = new Map(escritos.map((e) => [e.aulaId, e.n]));

    return {
      tutor: true,
      ventana,
      aulas: aulas.map((a) => ({ ...a, escritos: porAula.get(a.id) ?? 0 })),
    };
  }

  /**
   * Los alumnos de sus aulas con el comentario de un periodo. Sin periodo, el
   * de la ventana abierta —o, si no hay, el último que ya empezó: se puede
   * releer lo escrito aunque ya no se pueda cambiar—.
   */
  async listar(
    actor: Actor,
    periodoId?: string,
  ): Promise<ComentariosDeTutoria> {
    if (!actor.docenteId)
      throw new SinPermiso('Solo los tutores escriben estos comentarios');
    const aulas = await this.aulasTutoradas(actor.docenteId);
    if (aulas.length === 0) {
      throw new SinPermiso('No sos tutor de ningún aula este año');
    }

    const periodo = await this.periodoPara(actor.institucionId, periodoId);
    const abierta = await this.ventana.estaAbierta(periodo.id);

    const filas = await this.bd.consultar<
      ComentarioDeAlumno & { aulaId: string }
    >(
      `SELECT m.aula_id AS "aulaId", al.id AS "alumnoId", al.codigo,
              u.nombres, u.apellidos, u.avatar_url AS "avatarUrl",
              COALESCE(c.comentario, '') AS comentario,
              c.actualizado_en AS "actualizadoEn"
         FROM matriculas m
         JOIN alumnos al  ON al.id = m.alumno_id
         JOIN usuarios u  ON u.id = al.usuario_id
         LEFT JOIN comentarios_libreta c
                ON c.alumno_id = al.id AND c.periodo_id = $2 AND c.eliminado_en IS NULL
        WHERE m.aula_id = ANY($1::uuid[])
          AND m.estado = 'activa' AND m.eliminado_en IS NULL
        ORDER BY u.apellidos, u.nombres`,
      [aulas.map((a) => a.id), periodo.id],
    );

    return {
      periodo,
      abierta,
      aulas: aulas.map((a) => ({
        id: a.id,
        nombre: a.nombre,
        alumnos: filas
          .filter((f) => f.aulaId === a.id)
          .map((f) => ({
            alumnoId: f.alumnoId,
            codigo: f.codigo,
            nombres: f.nombres,
            apellidos: f.apellidos,
            avatarUrl: f.avatarUrl,
            comentario: f.comentario,
            actualizadoEn: f.actualizadoEn,
          })),
      })),
    };
  }

  /**
   * Escribe —o corrige— el comentario de un alumno para un periodo.
   *
   * Guardar un texto vacío deja el comentario vacío: la libreta sale con la
   * celda en blanco, igual que si nunca se hubiera escrito.
   */
  async guardar(
    actor: Actor,
    datos: { alumnoId: string; periodoId: string; comentario: string },
  ): Promise<{ actualizadoEn: string }> {
    const tutorDocenteId = actor.docenteId;
    if (!tutorDocenteId) {
      throw new SinPermiso('Solo los tutores escriben estos comentarios');
    }

    if (!(await this.ventana.estaAbierta(datos.periodoId))) {
      throw new ReglaViolada(
        'El plazo para escribir comentarios de este periodo no está abierto',
        { periodoId: datos.periodoId },
      );
    }

    /* El aula es la de la matrícula del alumno en el año del periodo. No se
       comprueba acá que sea del actor: eso lo decide la política de la base. */
    const matricula = await this.bd.uno<{ aulaId: string }>(
      `SELECT m.aula_id AS "aulaId"
         FROM matriculas m
         JOIN periodos p ON p.anio_lectivo_id = m.anio_lectivo_id
        WHERE m.alumno_id = $1 AND p.id = $2
          AND m.estado = 'activa' AND m.eliminado_en IS NULL
        LIMIT 1`,
      [datos.alumnoId, datos.periodoId],
    );
    if (!matricula)
      throw new NoEncontrado('la matrícula del alumno en ese periodo');

    const comentario = datos.comentario.replace(/\s+$/g, '');

    try {
      return await this.uow.ejecutar(async (gestor) => {
        /* A partir de acá la sesión es la del rol sin privilegios, con el
           usuario del token: la política de RLS se aplica sí o sí. */
        /* El mismo código 42501 que marca una fila rechazada por la política
           sale también si el rol de la app no puede asumir este: sin
           separarlo, un fallo de configuración se le mostraba al tutor como
           «solo el tutor del aula puede escribir». Así llega como error
           interno, con el arreglo en el registro. */
        await gestor
          .query(`SET LOCAL ROLE ${ROL_ESCRITURA}`)
          .catch((problema: unknown) => {
            throw new Error(
              `El rol de la aplicación no puede asumir «${ROL_ESCRITURA}»; ejecuta npm run db:rol-app`,
              { cause: problema },
            );
          });
        await gestor.query(`SELECT set_config('app.usuario_id', $1, true)`, [
          actor.usuarioId,
        ]);

        const filas = await gestor.query<{ actualizadoEn: Date }[]>(
          `INSERT INTO comentarios_libreta
             (id, alumno_id, periodo_id, aula_id, tutor_docente_id, comentario, creado_por)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (alumno_id, periodo_id) DO UPDATE
             SET comentario = EXCLUDED.comentario,
                 aula_id = EXCLUDED.aula_id,
                 tutor_docente_id = EXCLUDED.tutor_docente_id,
                 eliminado_en = NULL,
                 actualizado_en = now()
           RETURNING actualizado_en AS "actualizadoEn"`,
          [
            uuidv7(),
            datos.alumnoId,
            datos.periodoId,
            matricula.aulaId,
            tutorDocenteId,
            comentario,
            actor.usuarioId,
          ],
        );

        /* La bandeja de salida es del usuario de siempre: se vuelve a él
           antes de publicar. */
        await gestor.query('RESET ROLE');
        await this.publicador.publicar(
          evento(
            EVENTOS.ComentarioTutoriaGuardado,
            'comentario_libreta',
            datos.alumnoId,
            {
              alumnoId: datos.alumnoId,
              aulaId: matricula.aulaId,
              periodoId: datos.periodoId,
            },
            actor.usuarioId,
          ),
        );

        return {
          actualizadoEn: new Date(filas[0].actualizadoEn).toISOString(),
        };
      });
    } catch (problema) {
      if (codigoDe(problema) === VIOLA_RLS) {
        throw new SinPermiso(
          'Solo el tutor del aula puede escribir el comentario de este alumno',
        );
      }
      throw problema;
    }
  }

  /**
   * Los comentarios de un alumno en cada periodo del año: lo que lee la
   * libreta. La ven administración y el tutor del alumno.
   */
  async deAlumno(
    actor: Actor,
    alumnoId: string,
  ): Promise<{ periodoId: string; numero: number; comentario: string }[]> {
    const puede =
      alcanceInstitucional(actor) ||
      administra(actor, 'notas', 'aulas') ||
      (actor.docenteId !== null &&
        (await this.bd.uno(
          `SELECT 1 AS uno
             FROM matriculas m
             JOIN aulas a ON a.id = m.aula_id
            WHERE m.alumno_id = $1 AND a.tutor_docente_id = $2
              AND m.estado = 'activa' AND m.eliminado_en IS NULL
            LIMIT 1`,
          [alumnoId, actor.docenteId],
        )) !== null);
    if (!puede) throw new NoEncontrado('el alumno', alumnoId);

    return this.bd.consultar(
      `SELECT p.id AS "periodoId", p.numero, c.comentario
         FROM comentarios_libreta c
         JOIN periodos p ON p.id = c.periodo_id AND p.eliminado_en IS NULL
         JOIN anios_lectivos a ON a.id = p.anio_lectivo_id AND a.estado = 'activo'
        WHERE c.alumno_id = $1 AND c.eliminado_en IS NULL
        ORDER BY p.numero`,
      [alumnoId],
    );
  }

  private async aulasTutoradas(docenteId: string): Promise<AulaTutorada[]> {
    const aulas = await this.bd.consultar<Omit<AulaTutorada, 'escritos'>>(
      `SELECT a.id, g.nombre || ' ' || a.letra AS nombre,
              (SELECT COUNT(*) FROM matriculas m
                WHERE m.aula_id = a.id AND m.estado = 'activa'
                  AND m.eliminado_en IS NULL)::int AS alumnos
         FROM aulas a
         JOIN grados g ON g.id = a.grado_id
         JOIN anios_lectivos al ON al.id = a.anio_lectivo_id AND al.estado = 'activo'
        WHERE a.tutor_docente_id = $1 AND a.eliminado_en IS NULL
        ORDER BY g.nombre, a.letra`,
      [docenteId],
    );
    return aulas.map((a) => ({ ...a, escritos: 0 }));
  }

  private async periodoPara(
    institucionId: string,
    periodoId?: string,
  ): Promise<{ id: string; nombre: string; terminaEn: string }> {
    const elegido =
      periodoId ??
      (await this.ventana.ventanaDe(institucionId))?.periodoId ??
      null;

    const periodos = await this.bd.consultar<{
      id: string;
      nombre: string;
      iniciaEn: string;
      terminaEn: string;
    }>(
      `SELECT p.id, p.nombre, p.inicia_en::text AS "iniciaEn", p.termina_en::text AS "terminaEn"
         FROM periodos p
         JOIN anios_lectivos a ON a.id = p.anio_lectivo_id
        WHERE a.institucion_id = $1 AND a.estado = 'activo'
          AND a.eliminado_en IS NULL AND p.eliminado_en IS NULL
        ORDER BY p.numero`,
      [institucionId],
    );

    const hoy = new Date().toISOString().slice(0, 10);
    const periodo = elegido
      ? periodos.find((p) => p.id === elegido)
      : ([...periodos].reverse().find((p) => p.iniciaEn <= hoy) ?? periodos[0]);
    if (!periodo) throw new NoEncontrado('el periodo', elegido ?? '');

    return {
      id: periodo.id,
      nombre: periodo.nombre,
      terminaEn: periodo.terminaEn,
    };
  }
}

/** El código SQLSTATE de un error del driver, venga envuelto o no. */
function codigoDe(problema: unknown): string | undefined {
  if (!problema || typeof problema !== 'object') return undefined;
  const p = problema as { code?: unknown; driverError?: { code?: unknown } };
  const codigo = p.code ?? p.driverError?.code;
  return typeof codigo === 'string' ? codigo : undefined;
}
