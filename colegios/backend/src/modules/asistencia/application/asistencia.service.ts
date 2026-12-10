import { Inject, Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';
import { ProgramacionService } from '../../programacion/application/programacion.service';
import { Sesion } from '../../programacion/infrastructure/entities/programacion.entity';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  Asistencia,
  type EstadoAsistencia,
} from '../infrastructure/entities/asistencia.entity';

export interface AsistenciaDeCurso {
  cursoId: string;
  curso: string;
  /** Clases dictadas en el rango consultado. */
  clases: number;
  presentes: number;
  tardanzas: number;
  faltas: number;
}

export interface MarcaAsistencia {
  alumnoId: string;
  estado: EstadoAsistencia;
  horaEntrada?: string;
  observacion?: string;
}

/**
 * El estado de un día a partir de lo marcado en sus clases.
 *
 * Criterio de parte de asistencia: sin marcas, nadie pasó lista; si faltó a
 * todas, es falta; si se perdió alguna, parcial; si llegó tarde a alguna,
 * tardanza; y si estuvo en todas, presente. Una falta suelta en un día con
 * seis clases no borra que vino al colegio, pero tampoco se da por asistido
 * sin más: por eso existe `parcial`.
 */
export function resumirDia(marcas: EstadoAsistencia[]): EstadoDelDia {
  if (marcas.length === 0) return 'sin-registro';
  if (marcas.every((m) => m === 'justificado')) return 'justificado';
  if (marcas.every((m) => m === 'falta' || m === 'justificado')) return 'falta';
  /* Se perdió alguna clase pero vino: ni «asistió», que lo taparía, ni
     «falta», que sería falso. */
  if (marcas.some((m) => m === 'falta')) return 'parcial';
  if (marcas.some((m) => m === 'tardanza')) return 'tardanza';
  return 'asistio';
}

/**
 * Cómo le fue a un alumno en un día entero.
 *
 * La asistencia se toma por clase, no por jornada; el panel del colegio la
 * mira por día, así que hay que resumir las clases de cada día en un estado.
 * `parcial` es el que hace falta para no mentir: vino, pero se perdió alguna
 * clase. `sin-registro` es que ese día nadie pasó lista.
 */
export type EstadoDelDia =
  | 'asistio'
  | 'tardanza'
  | 'parcial'
  | 'falta'
  | 'justificado'
  | 'sin-registro';

/** Una fila de la grilla: un alumno con su estado en cada día. */
export interface FilaAsistencia {
  alumnoId: string;
  nombre: string;
  codigo: string;
  /** Estado por día, indexado por fecha en ISO. */
  dias: Record<string, EstadoDelDia>;
}

/** Un día de clase de un alumno, con lo que quedó registrado de él. */
export interface DiaDeAlumno {
  dia: string;
  estado: EstadoDelDia;
  /** Primera entrada marcada ese día; nula si nadie la anotó. */
  entrada: string | null;
  /** Última salida marcada ese día. */
  salida: string | null;
}

/** La grilla entera: qué días hubo clase y cómo le fue a cada alumno. */
export interface GrillaAsistencia {
  /** Días con al menos una sesión, en orden. */
  dias: string[];
  alumnos: FilaAsistencia[];
}

@Injectable()
export class AsistenciaService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly publicador: Publicador,
    private readonly programacion: ProgramacionService,
  ) {}

  /**
   * Pasa lista de una sesión completa.
   *
   * Va en lote y no marca a marca: el docente pasa lista de treinta alumnos de
   * una vez, y treinta peticiones con su transacción cada una es lo que hace
   * lento el pico de las ocho de la mañana.
   *
   * Se emite un evento por alumno ausente, no uno por sesión: el apoderado
   * tiene que enterarse de la falta de *su* hijo, y el manejador necesita el
   * alumno concreto para resolver a quién avisar.
   */
  async pasarLista(
    datos: { asignacionId: string; fecha: string; marcas: MarcaAsistencia[] },
    actor: Actor,
  ): Promise<{ registradas: number }> {
    return this.uow.ejecutar(async (gestor) => {
      const sesion = await this.programacion.sesionDelDia(
        datos.asignacionId,
        datos.fecha,
      );

      const repo = gestor.getRepository(Asistencia);
      const eventos = [];

      /* Los registros previos de la sesión en una sola consulta: uno por
         alumno serían treinta viajes en el pico de las ocho de la mañana. */
      const previas = await repo.find({
        /* La base conserva el único físico aun si el registro fue borrado de
           forma lógica. Incluyéndolo aquí lo restauramos y actualizamos en
           vez de intentar insertar el mismo alumno/sesión otra vez. */
        withDeleted: true,
        where: {
          sesionId: sesion.id,
          alumnoId: In(datos.marcas.map((m) => m.alumnoId)),
        },
      });
      const porAlumno = new Map(previas.map((p) => [p.alumnoId, p]));
      const filas: Asistencia[] = [];

      for (const marca of datos.marcas) {
        /* Pasar lista dos veces corrige el registro en vez de duplicarlo, que
           es lo que el docente espera cuando se equivoca y vuelve a marcar. */
        let fila = porAlumno.get(marca.alumnoId);

        const esNueva = !fila;
        const eraAusente = fila?.estado === 'falta';

        fila ??= new Asistencia();
        fila.id ??= uuidv7();
        fila.sesionId = sesion.id;
        fila.alumnoId = marca.alumnoId;
        fila.estado = marca.estado;
        fila.horaEntrada = marca.horaEntrada ?? null;
        fila.horaSalida = null;
        fila.observacion = marca.observacion ?? null;
        fila.eliminadoEn = null;
        filas.push(fila);

        /* Solo se avisa de lo que la familia debe saber, y solo la primera vez:
           corregir una falta ya avisada no vuelve a alarmar. */
        const avisa = marca.estado === 'falta' || marca.estado === 'tardanza';
        if (avisa && (esNueva || !eraAusente)) {
          eventos.push(
            evento(EVENTOS.AsistenciaRegistrada, 'asistencia', fila.id, {
              alumnoId: marca.alumnoId,
              sesionId: sesion.id,
              fecha: datos.fecha,
              estado: marca.estado,
            }),
          );
        }
      }

      await repo.save(filas);

      if (eventos.length > 0) await this.publicador.publicar(...eventos);

      sesion.estado = 'dictada';
      await this.programacion.sesionDelDia(datos.asignacionId, datos.fecha);

      void actor;
      return { registradas: datos.marcas.length };
    });
  }

  /**
   * Corrige desde administración un día completo. La grilla es diaria pero
   * la fuente de verdad sigue siendo la asistencia por sesión; por eso se
   * actualizan en bloque las clases que ese alumno tuvo en la fecha elegida.
   */
  async corregirDiaDeAula(
    aulaId: string,
    datos: {
      alumnoId: string;
      fecha: string;
      estado: EstadoAsistencia;
    },
    actor: Actor,
  ): Promise<{ actualizadas: number }> {
    return this.uow.ejecutar(async (gestor) => {
      const pertenece = await this.bd.uno<{ existe: number }>(
        `SELECT 1 AS existe
           FROM matriculas
          WHERE aula_id = $1 AND alumno_id = $2
            AND estado = 'activa' AND eliminado_en IS NULL
          LIMIT 1`,
        [aulaId, datos.alumnoId],
      );
      if (!pertenece) throw new ReglaViolada('El alumno no pertenece al aula');

      let sesiones: { id: string }[] = await gestor.query(
        `SELECT s.id
           FROM sesiones s
           JOIN asignaciones a ON a.id = s.asignacion_id
          WHERE a.aula_id = $1 AND s.fecha = $2
            AND a.eliminado_en IS NULL AND s.eliminado_en IS NULL`,
        [aulaId, datos.fecha],
      );

      /* Nadie pasó lista ese día, así que sus clases todavía no existen como
         sesión. Se crean las que manda el horario —una por curso con algún
         bloque de clase ese día de la semana—, igual que al pasar lista. */
      if (sesiones.length === 0) {
        const delHorario: { asignacion_id: string }[] = await gestor.query(
          `SELECT DISTINCT b.asignacion_id
             FROM bloques_horario b
             JOIN asignaciones a ON a.id = b.asignacion_id
                                AND a.eliminado_en IS NULL
             JOIN anios_lectivos al ON al.id = a.anio_lectivo_id
                                   AND al.estado = 'activo'
            WHERE b.aula_id = $1 AND b.tipo = 'clase'
              AND b.eliminado_en IS NULL
              AND b.dia_semana = EXTRACT(ISODOW FROM $2::date)`,
          [aulaId, datos.fecha],
        );
        if (delHorario.length === 0) {
          throw new ReglaViolada(
            'Ese día el aula no tiene clases en su horario',
          );
        }
        const nuevas = delHorario.map(({ asignacion_id }) => {
          const sesion = new Sesion();
          sesion.id = uuidv7();
          sesion.asignacionId = asignacion_id;
          sesion.bloqueHorarioId = null;
          sesion.fecha = datos.fecha;
          sesion.tema = null;
          sesion.estado = 'programada';
          return sesion;
        });
        await gestor.getRepository(Sesion).save(nuevas);
        sesiones = nuevas.map((s) => ({ id: s.id }));
      }

      const repo = gestor.getRepository(Asistencia);
      const previas = await repo.find({
        /* `uq_asistencia` es físico. Una marca eliminada lógicamente debe
           revivir al corregirla, nunca crear una segunda fila. */
        withDeleted: true,
        where: {
          alumnoId: datos.alumnoId,
          sesionId: In(sesiones.map((s) => s.id)),
        },
      });
      const porSesion = new Map(previas.map((fila) => [fila.sesionId, fila]));
      const filas = sesiones.map(({ id: sesionId }) => {
        const fila = porSesion.get(sesionId) ?? new Asistencia();
        fila.id ??= uuidv7();
        fila.sesionId = sesionId;
        fila.alumnoId = datos.alumnoId;
        fila.estado = datos.estado;
        fila.horaEntrada = null;
        fila.horaSalida = null;
        fila.justificacionId = null;
        fila.observacion = 'Corregido por administración';
        fila.eliminadoEn = null;
        return fila;
      });
      await repo.save(filas);

      await this.publicador.publicar(
        evento(
          EVENTOS.AsistenciaRegistrada,
          'asistencia',
          filas[0].id,
          {
            alumnoId: datos.alumnoId,
            aulaId,
            fecha: datos.fecha,
            estado: datos.estado,
            sesionId: sesiones[0].id,
          },
          actor.usuarioId,
        ),
      );
      return { actualizadas: filas.length };
    });
  }

  /**
   * La asistencia de un aula día a día, para el panel del colegio.
   *
   * Va en una consulta y no en una por alumno: la pantalla es una tabla de la
   * sección entera, y pedir la ficha de cada uno serían treinta y cinco viajes
   * para pintar una sola vista.
   *
   * El cruce sesiones × alumnos de un bimestre son unos pocos miles de filas y
   * se resume acá, que es donde vive la regla de qué significa un día.
   */
  async grillaDeAula(
    aulaId: string,
    desde: string,
    hasta: string,
  ): Promise<GrillaAsistencia> {
    /* La nómina va aparte de las sesiones: antes salía de cruzarlas, y un
       aula en la que nadie pasó lista en el rango quedaba sin alumnos, sin
       nada que corregir. */
    const [alumnos, delHorario, conSesion, marcasGuardadas] = await Promise.all(
      [
        this.bd.consultar<{
          alumno_id: string;
          nombres: string;
          apellidos: string;
          codigo: string;
        }>(
          `SELECT al.id AS alumno_id, u.nombres, u.apellidos, al.codigo
           FROM matriculas m
           JOIN alumnos al ON al.id = m.alumno_id
           JOIN usuarios u ON u.id = al.usuario_id
          WHERE m.aula_id = $1 AND m.estado = 'activa'
            AND m.eliminado_en IS NULL
          ORDER BY u.apellidos, u.nombres`,
          [aulaId],
        ),
        /* Los días de clase que manda el horario: los del rango cuyo día de la
         semana tiene algún bloque de clase del aula, dentro del año lectivo y
         sin pasar de hoy. Un día así existe aunque nadie haya pasado lista:
         que no haya registro es un dato, y se tiene que poder corregir. */
        this.bd.consultar<{ dia: string }>(
          `SELECT d::date::text AS dia
           FROM generate_series($2::date, LEAST($3::date, CURRENT_DATE), '1 day') AS d
          WHERE EXISTS (
                  SELECT 1
                    FROM bloques_horario b
                    JOIN asignaciones a ON a.id = b.asignacion_id
                                       AND a.eliminado_en IS NULL
                    JOIN anios_lectivos al ON al.id = a.anio_lectivo_id
                                          AND al.estado = 'activo'
                   WHERE b.aula_id = $1 AND b.tipo = 'clase'
                     AND b.eliminado_en IS NULL
                     AND b.dia_semana = EXTRACT(ISODOW FROM d)
                     AND d::date BETWEEN al.inicia_en AND al.termina_en
                )`,
          [aulaId, desde, hasta],
        ),
        /* Y los que tienen clases dictadas aunque el horario haya cambiado
         después: lo registrado no se esconde. */
        this.bd.consultar<{ dia: string }>(
          `SELECT DISTINCT s.fecha::text AS dia
           FROM sesiones s
           JOIN asignaciones asg ON asg.id = s.asignacion_id
                                AND asg.eliminado_en IS NULL
          WHERE asg.aula_id = $1 AND s.eliminado_en IS NULL
            AND s.fecha BETWEEN $2 AND $3
          UNION
          SELECT fecha::text AS dia FROM asistencias_institucionales
           WHERE aula_id = $1 AND fecha BETWEEN $2 AND $3`,
          [aulaId, desde, hasta],
        ),
        this.bd.consultar<{
          dia: string;
          alumno_id: string;
          estado: EstadoAsistencia;
        }>(
          `SELECT s.fecha::text AS dia, a.alumno_id, a.estado
           FROM asistencias a
           JOIN sesiones s ON s.id = a.sesion_id
                          AND s.fecha BETWEEN $2 AND $3
                          AND s.eliminado_en IS NULL
           JOIN asignaciones asg ON asg.id = s.asignacion_id
                                AND asg.aula_id = $1
                                AND asg.eliminado_en IS NULL
          WHERE a.eliminado_en IS NULL
          UNION ALL
          SELECT j.fecha::text AS dia, j.alumno_id, j.estado
            FROM asistencias_institucionales j
           WHERE j.aula_id = $1 AND j.fecha BETWEEN $2 AND $3
             AND NOT EXISTS (
               SELECT 1 FROM asistencias a JOIN sesiones s ON s.id = a.sesion_id
                WHERE a.alumno_id = j.alumno_id AND s.fecha = j.fecha
                  AND a.eliminado_en IS NULL AND s.eliminado_en IS NULL
             )`,
          [aulaId, desde, hasta],
        ),
      ],
    );

    const dias = [
      ...new Set([...delHorario, ...conSesion].map((f) => f.dia)),
    ].sort();

    /* Lo marcado de cada alumno en cada día, para resumirlo por jornada. */
    const marcas = new Map<string, EstadoAsistencia[]>();
    for (const m of marcasGuardadas) {
      const clave = `${m.alumno_id}|${m.dia}`;
      marcas.set(clave, [...(marcas.get(clave) ?? []), m.estado]);
    }

    return {
      dias,
      alumnos: alumnos.map((a) => ({
        alumnoId: a.alumno_id,
        nombre: `${a.apellidos}, ${a.nombres}`,
        codigo: a.codigo,
        dias: Object.fromEntries(
          dias.map((dia) => [
            dia,
            resumirDia(marcas.get(`${a.alumno_id}|${dia}`) ?? []),
          ]),
        ),
      })),
    };
  }

  /**
   * Los días de clase de un alumno, con su estado y sus horas.
   *
   * Es lo que pinta el calendario de su ficha. Recorre las sesiones y no las
   * asistencias, así que un día sin lista figura igual: la ausencia de
   * registro es un dato, y confundirla con una falta sería inventarla.
   */
  async diasDe(
    alumnoId: string,
    desde: string,
    hasta: string,
  ): Promise<DiaDeAlumno[]> {
    const filas = await this.bd.consultar<{
      dia: string;
      estado: EstadoAsistencia | null;
      hora_entrada: string | null;
      hora_salida: string | null;
    }>(
      `SELECT s.fecha::text AS dia, a.estado, a.hora_entrada::text, a.hora_salida::text
         FROM matriculas m
         JOIN asignaciones asg ON asg.aula_id = m.aula_id
                              AND asg.eliminado_en IS NULL
         JOIN sesiones s ON s.asignacion_id = asg.id
                        AND s.fecha BETWEEN $2 AND $3
                        AND s.eliminado_en IS NULL
         LEFT JOIN asistencias a ON a.sesion_id = s.id
                                AND a.alumno_id = m.alumno_id
                                AND a.eliminado_en IS NULL
        WHERE m.alumno_id = $1
          AND m.estado = 'activa'
          AND m.eliminado_en IS NULL
        UNION ALL
        SELECT j.fecha::text AS dia, j.estado,
               to_char(j.entrada_en AT TIME ZONE j.zona_horaria, 'HH24:MI:SS') AS hora_entrada,
               to_char(j.salida_en AT TIME ZONE j.zona_horaria, 'HH24:MI:SS') AS hora_salida
          FROM asistencias_institucionales j
         WHERE j.alumno_id = $1 AND j.fecha BETWEEN $2 AND $3
           AND NOT EXISTS (
             SELECT 1 FROM asistencias a JOIN sesiones s ON s.id = a.sesion_id
              WHERE a.alumno_id = j.alumno_id AND s.fecha = j.fecha
                AND a.eliminado_en IS NULL AND s.eliminado_en IS NULL
           )
        ORDER BY dia`,
      [alumnoId, desde, hasta],
    );

    const porDia = new Map<
      string,
      { marcas: EstadoAsistencia[]; entradas: string[]; salidas: string[] }
    >();

    for (const f of filas) {
      const dia = porDia.get(f.dia) ?? {
        marcas: [],
        entradas: [],
        salidas: [],
      };
      if (f.estado) dia.marcas.push(f.estado);
      if (f.hora_entrada) dia.entradas.push(f.hora_entrada);
      if (f.hora_salida) dia.salidas.push(f.hora_salida);
      porDia.set(f.dia, dia);
    }

    return [...porDia.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dia, { marcas, entradas, salidas }]) => ({
        dia,
        estado: resumirDia(marcas),
        /* La primera entrada y la última salida: es la jornada del alumno,
           aunque sus clases estén repartidas por la mañana. */
        entrada: entradas.length ? entradas.sort()[0].slice(0, 5) : null,
        salida: salidas.length ? salidas.sort().at(-1)!.slice(0, 5) : null,
      }));
  }

  /** Resumen de asistencia de un alumno en un rango. */
  /**
   * La misma asistencia, repartida por curso.
   *
   * Va aparte del total y no como un campo suyo porque son dos preguntas con
   * dos públicos: la cifra grande la mira cualquiera de un vistazo, el
   * desglose solo quien va a averiguar dónde está el problema.
   */
  async porCursoDe(
    alumnoId: string,
    desde: string,
    hasta: string,
  ): Promise<AsistenciaDeCurso[]> {
    const filas: {
      curso_id: string;
      curso: string;
      clases: string;
      presentes: string;
      tardanzas: string;
      faltas: string;
    }[] = await this.bd.consultar(
      `SELECT c.id AS curso_id, c.nombre AS curso,
              COUNT(*)                                              AS clases,
              COUNT(*) FILTER (WHERE a.estado = 'asistio')          AS presentes,
              COUNT(*) FILTER (WHERE a.estado = 'tardanza')         AS tardanzas,
              COUNT(*) FILTER (WHERE a.estado = 'falta')            AS faltas
         FROM asistencias a
         JOIN sesiones s     ON s.id = a.sesion_id
         JOIN asignaciones g ON g.id = s.asignacion_id
         JOIN cursos c       ON c.id = g.curso_id
        WHERE a.alumno_id = $1
          AND s.fecha BETWEEN $2 AND $3
          AND a.eliminado_en IS NULL
        GROUP BY c.id, c.nombre
        ORDER BY c.nombre`,
      [alumnoId, desde, hasta],
    );

    return filas.map((f) => ({
      cursoId: f.curso_id,
      curso: f.curso,
      clases: Number(f.clases),
      presentes: Number(f.presentes),
      tardanzas: Number(f.tardanzas),
      faltas: Number(f.faltas),
    }));
  }

  /**
   * Asistencia de las clases de un docente, curso por curso.
   *
   * Responde a «cómo vienen mis grupos», no a «cómo viene este alumno»: se
   * agrega por curso sobre todos los matriculados de sus secciones.
   */
  async porCursoDeDocente(
    docenteId: string,
    desde: string,
    hasta: string,
  ): Promise<AsistenciaDeCurso[]> {
    const filas = await this.bd.consultar<{
      curso_id: string;
      curso: string;
      clases: string;
      presentes: string;
      tardanzas: string;
      faltas: string;
    }>(
      `SELECT c.id AS curso_id, c.nombre AS curso,
              COUNT(*)                                      AS clases,
              COUNT(*) FILTER (WHERE a.estado = 'asistio')  AS presentes,
              COUNT(*) FILTER (WHERE a.estado = 'tardanza') AS tardanzas,
              COUNT(*) FILTER (WHERE a.estado = 'falta')    AS faltas
         FROM asistencias a
         JOIN sesiones s     ON s.id = a.sesion_id
         JOIN asignaciones g ON g.id = s.asignacion_id
         JOIN cursos c       ON c.id = g.curso_id
        WHERE g.docente_id = $1
          AND s.fecha BETWEEN $2 AND $3
          AND a.eliminado_en IS NULL
        GROUP BY c.id, c.nombre
        ORDER BY c.nombre`,
      [docenteId, desde, hasta],
    );

    return filas.map((f) => ({
      cursoId: f.curso_id,
      curso: f.curso,
      clases: Number(f.clases),
      presentes: Number(f.presentes),
      tardanzas: Number(f.tardanzas),
      faltas: Number(f.faltas),
    }));
  }

  async resumenDe(
    alumnoId: string,
    desde: string,
    hasta: string,
  ): Promise<{
    asistio: number;
    tardanza: number;
    falta: number;
    justificado: number;
    porcentaje: number | null;
  }> {
    const filas: { estado: EstadoAsistencia; total: string }[] =
      await this.bd.consultar(
        `SELECT a.estado, COUNT(*) AS total
         FROM asistencias a
         JOIN sesiones s ON s.id = a.sesion_id
        WHERE a.alumno_id = $1
          AND s.fecha BETWEEN $2 AND $3
          AND a.eliminado_en IS NULL
        GROUP BY a.estado`,
        [alumnoId, desde, hasta],
      );

    const cuenta = { asistio: 0, tardanza: 0, falta: 0, justificado: 0 };
    for (const f of filas) cuenta[f.estado] = Number(f.total);

    const total =
      cuenta.asistio + cuenta.tardanza + cuenta.falta + cuenta.justificado;
    /* Sin registros no hay porcentaje: devolver 0 % diría que faltó siempre. */
    const porcentaje =
      total === 0
        ? null
        : Math.round(((cuenta.asistio + cuenta.tardanza) / total) * 100);

    return { ...cuenta, porcentaje };
  }
}
