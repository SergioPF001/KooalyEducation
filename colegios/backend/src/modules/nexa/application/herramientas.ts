import { Inject, Injectable } from '@nestjs/common';
import type { Actor } from '../../../shared/autorizacion/actor';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { ActividadesService } from '../../actividades/application/actividades.service';
import { AsistenciaService } from '../../asistencia/application/asistencia.service';
import { CalificacionService } from '../../calificacion/application/calificacion.service';
import { CalendarioService } from '../../institucion/application/calendario.service';
import { MatriculaService } from '../../matricula/application/matricula.service';
import { PersonasService } from '../../personas/application/personas.service';
import { ProgramacionService } from '../../programacion/application/programacion.service';
import { ReportesService } from '../../reportes/application/reportes.service';
import { TesoreriaService } from '../../tesoreria/application/tesoreria.service';
import type { HerramientaIA } from './cliente-gemini';
import type { PortalNexa } from './guia-portales';

/* ────────────────────────────────────────────────────────────
   Las herramientas de Nexa: consultas de SOLO LECTURA sobre los
   datos de quien pregunta.

   Reglas que no dependen del modelo:
    · cada consulta corre con la sesión de quien pregunta y repite
      el control del endpoint del portal (`AlcanceService`);
    · ninguna recibe el id de otra persona: el alumno es el propio,
      el hijo se elige entre los propios, la clase entre las
      propias. Solo la cuenta principal de administración
      (`admin@…`) consulta datos de todo el colegio;
    · no hay ninguna que escriba: Nexa no puede cambiar nada;
    · cada resultado lleva lo justo —nunca el DNI ni las
      observaciones de salud—, porque va a Google.
   ──────────────────────────────────────────────────────────── */

type Args = Record<string, unknown>;

const DIAS = [
  '',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
];

const hoyEnLima = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(
    new Date(),
  );

/** Minúsculas y sin tildes, para buscar por nombre. */
const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const PARAM_BIMESTRE = {
  type: 'INTEGER',
  description:
    'Número de bimestre (1 a 4). Sin él, el bimestre en curso o el último que empezó.',
};

/** Un aviso para el modelo en vez de datos: «no hay», «decime cuál». */
const aviso = (mensaje: string, extra: Args = {}) => ({
  aviso: mensaje,
  ...extra,
});

interface Periodo {
  id: string;
  numero: number;
  nombre: string;
  iniciaEn: string;
  terminaEn: string;
  cerradoEn: Date | null;
}

@Injectable()
export class HerramientasNexa {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly alcance: AlcanceService,
    private readonly calendario: CalendarioService,
    private readonly calificacion: CalificacionService,
    private readonly asistencia: AsistenciaService,
    private readonly actividades: ActividadesService,
    private readonly programacion: ProgramacionService,
    private readonly personas: PersonasService,
    private readonly tesoreria: TesoreriaService,
    private readonly matricula: MatriculaService,
    private readonly reportes: ReportesService,
  ) {}

  /**
   * La cuenta principal de administración: la que empieza con «admin@» y
   * tiene el rol de administración. Es la única que consulta datos de todo
   * el colegio. La misma regla que exime del código de verificación.
   */
  async esAdminPrincipal(actor: Actor): Promise<boolean> {
    if (!actor.roles.includes('admin')) return false;
    const [fila] = await this.bd.consultar<{ email: string }>(
      `SELECT email FROM usuarios WHERE id = $1`,
      [actor.usuarioId],
    );
    return fila?.email.trim().toLowerCase().split('@')[0] === 'admin';
  }

  /** Las herramientas de quien pregunta, según su portal y su cuenta. */
  async disponibles(
    actor: Actor,
    portal: PortalNexa,
  ): Promise<{ herramientas: HerramientaIA[]; colegio: boolean }> {
    const h: HerramientaIA[] = [
      this.miPerfil(actor, portal),
      this.bimestres(actor),
    ];
    let colegio = false;
    if (portal === 'alumno' && actor.alumnoId) {
      h.push(...this.deAlumno(actor, actor.alumnoId));
    } else if (portal === 'apoderado' && actor.apoderadoId) {
      h.push(...this.deApoderado(actor, actor.apoderadoId));
    } else if (portal === 'docente' && actor.docenteId) {
      h.push(...this.deDocente(actor.docenteId));
    } else if (portal === 'admin' && (await this.esAdminPrincipal(actor))) {
      h.push(...this.delColegio(actor));
      colegio = true;
    }
    return { herramientas: h, colegio };
  }

  /* ── Comunes ─────────────────────────────────────────────── */

  private miPerfil(actor: Actor, portal: PortalNexa): HerramientaIA {
    return {
      declaracion: {
        name: 'mi_perfil',
        description:
          'Los datos de la cuenta de quien pregunta: nombre, correo y, si es alumno, su grado, sección y tutor.',
      },
      ejecutar: async () => {
        /* Lo que se devuelve aquí viaja a Gemini, un tercero. Teléfono,
           dirección y fecha de nacimiento —de menores, casi siempre— no
           hacen falta para orientar a nadie y no salen del colegio. */
        const [u] = await this.bd.consultar<{
          nombres: string;
          apellidos: string;
          email: string;
        }>(`SELECT nombres, apellidos, email FROM usuarios WHERE id = $1`, [
          actor.usuarioId,
        ]);
        const base = {
          nombre: `${u?.nombres ?? ''} ${u?.apellidos ?? ''}`.trim(),
          correo: u?.email,
        };
        if (portal !== 'alumno' || !actor.alumnoId) return base;
        const f = await this.personas.fichaDe(actor.alumnoId);
        return {
          ...base,
          codigo: f.codigo,
          nivel: f.nivel,
          grado: f.grado,
          seccion: f.seccion,
          turno: f.turno,
          tutor: f.tutor,
        };
      },
    };
  }

  private bimestres(actor: Actor): HerramientaIA {
    return {
      declaracion: {
        name: 'bimestres',
        description:
          'Los bimestres del año escolar, con sus fechas, y cuál está en curso hoy.',
      },
      ejecutar: async () => {
        const periodos = await this.periodos(actor);
        const hoy = hoyEnLima();
        return {
          hoy,
          bimestres: periodos.map((p) => ({
            numero: p.numero,
            nombre: p.nombre,
            inicia: p.iniciaEn,
            termina: p.terminaEn,
            cerrado: Boolean(p.cerradoEn),
            enCurso: p.iniciaEn <= hoy && p.terminaEn >= hoy,
          })),
        };
      },
    };
  }

  /* ── Alumno: lo suyo ─────────────────────────────────────── */

  private deAlumno(actor: Actor, alumnoId: string): HerramientaIA[] {
    return [
      {
        declaracion: {
          name: 'mis_cursos',
          description: 'Los cursos del alumno, con su área y su docente.',
        },
        ejecutar: () => this.cursosDe(actor, alumnoId),
      },
      {
        declaracion: {
          name: 'mis_notas',
          description: 'Las notas del alumno por curso en un bimestre.',
          parameters: {
            type: 'OBJECT',
            properties: { bimestre: PARAM_BIMESTRE },
          },
        },
        ejecutar: (a) => this.notasDe(actor, alumnoId, a.bimestre),
      },
      {
        declaracion: {
          name: 'mis_tareas',
          description:
            'Las tareas y evaluaciones del alumno: si están entregadas, cuándo cierran y su nota.',
        },
        ejecutar: () => this.tareasDe(actor, alumnoId),
      },
      {
        declaracion: {
          name: 'mi_horario',
          description: 'El horario semanal de clases del alumno.',
        },
        ejecutar: () => this.horarioDeAlumno(actor, alumnoId),
      },
      {
        declaracion: {
          name: 'mi_asistencia',
          description:
            'Cuántas asistencias, tardanzas y faltas tiene el alumno en un bimestre.',
          parameters: {
            type: 'OBJECT',
            properties: { bimestre: PARAM_BIMESTRE },
          },
        },
        ejecutar: (a) => this.asistenciaDe(actor, alumnoId, a.bimestre),
      },
    ];
  }

  /* ── Apoderado: sus hijos ────────────────────────────────── */

  private deApoderado(actor: Actor, apoderadoId: string): HerramientaIA[] {
    const PARAM_HIJO = {
      type: 'STRING',
      description:
        'Nombre del hijo o hija. Si el apoderado tiene uno solo, puede omitirse.',
    };
    const conHijo =
      (
        consulta: (
          alumnoId: string,
          matriculaId: string | null,
          a: Args,
        ) => Promise<unknown>,
      ) =>
      async (a: Args) => {
        const hijo = await this.hijoDe(apoderadoId, a.hijo);
        if ('aviso' in hijo) return hijo;
        return {
          hijo: hijo.nombre,
          ...((await consulta(hijo.alumnoId, hijo.matriculaId, a)) as object),
        };
      };
    return [
      {
        declaracion: {
          name: 'mis_hijos',
          description: 'Los hijos o pupilos del apoderado, con su aula.',
        },
        ejecutar: async () => ({
          hijos: (await this.personas.pupilosDe(apoderadoId)).map((p) => ({
            nombre: `${p.nombres} ${p.apellidos}`,
            codigo: p.codigo,
            aula: p.aulaNombre,
            parentesco: p.parentesco,
          })),
        }),
      },
      {
        declaracion: {
          name: 'notas_de_mi_hijo',
          description: 'Las notas por curso de un hijo en un bimestre.',
          parameters: {
            type: 'OBJECT',
            properties: { hijo: PARAM_HIJO, bimestre: PARAM_BIMESTRE },
          },
        },
        ejecutar: conHijo((alumnoId, _, a) =>
          this.notasDe(actor, alumnoId, a.bimestre),
        ),
      },
      {
        declaracion: {
          name: 'tareas_de_mi_hijo',
          description: 'Las tareas y evaluaciones de un hijo y si las entregó.',
          parameters: { type: 'OBJECT', properties: { hijo: PARAM_HIJO } },
        },
        ejecutar: conHijo((alumnoId) => this.tareasDe(actor, alumnoId)),
      },
      {
        declaracion: {
          name: 'horario_de_mi_hijo',
          description: 'El horario semanal de clases de un hijo.',
          parameters: { type: 'OBJECT', properties: { hijo: PARAM_HIJO } },
        },
        ejecutar: conHijo((alumnoId) => this.horarioDeAlumno(actor, alumnoId)),
      },
      {
        declaracion: {
          name: 'asistencia_de_mi_hijo',
          description:
            'Asistencias, tardanzas y faltas de un hijo en un bimestre.',
          parameters: {
            type: 'OBJECT',
            properties: { hijo: PARAM_HIJO, bimestre: PARAM_BIMESTRE },
          },
        },
        ejecutar: conHijo((alumnoId, _, a) =>
          this.asistenciaDe(actor, alumnoId, a.bimestre),
        ),
      },
      {
        declaracion: {
          name: 'pagos_de_mi_hijo',
          description:
            'La deuda y las pensiones pendientes de un hijo: concepto, saldo y vencimiento.',
          parameters: { type: 'OBJECT', properties: { hijo: PARAM_HIJO } },
        },
        ejecutar: conHijo((_, matriculaId) => this.pagosDe(actor, matriculaId)),
      },
    ];
  }

  /**
   * El hijo del que se habla, siempre entre los del propio apoderado. Con uno
   * solo no hace falta nombrarlo; con varios y sin nombre, o con un nombre
   * que no es de ninguno, se le pide al modelo que pregunte cuál.
   */
  private async hijoDe(
    apoderadoId: string,
    nombre: unknown,
  ): Promise<
    | { alumnoId: string; matriculaId: string | null; nombre: string }
    | ReturnType<typeof aviso>
  > {
    const hijos = await this.personas.pupilosDe(apoderadoId);
    const conNombre = hijos.map((h) => ({
      alumnoId: h.alumnoId,
      matriculaId: h.matriculaId,
      nombre: `${h.nombres} ${h.apellidos}`,
    }));
    if (!conNombre.length)
      return aviso('El apoderado no tiene hijos vinculados.');
    const buscado = typeof nombre === 'string' ? normalizar(nombre) : '';
    const elegidos = buscado
      ? conNombre.filter((h) =>
          buscado.split(/\s+/).every((p) => normalizar(h.nombre).includes(p)),
        )
      : conNombre;
    if (elegidos.length === 1 && elegidos[0]) return elegidos[0];
    return aviso('Preguntá de cuál de sus hijos se trata.', {
      hijos: conNombre.map((h) => h.nombre),
    });
  }

  /* ── Docente: sus clases ─────────────────────────────────── */

  private deDocente(docenteId: string): HerramientaIA[] {
    return [
      {
        declaracion: {
          name: 'mis_clases',
          description:
            'Los cursos y aulas que dicta el docente, con cuántos alumnos tiene cada uno.',
        },
        ejecutar: async () => ({
          clases: (
            await this.programacion.asignacionesDeDocente(docenteId)
          ).map((c) => ({
            curso: c.cursoNombre,
            aula: c.aula,
            alumnos: c.alumnos,
          })),
        }),
      },
      {
        declaracion: {
          name: 'mis_actividades',
          description:
            'Las tareas y evaluaciones del docente: cuántas entregas tiene y cuántas le falta calificar.',
          parameters: {
            type: 'OBJECT',
            properties: {
              solo_por_calificar: {
                type: 'BOOLEAN',
                description: 'Solo las que tienen entregas sin calificar.',
              },
            },
          },
        },
        ejecutar: async (a) => {
          const todas = (await this.actividades.deDocente(docenteId)).map(
            (x) => ({
              titulo: x.titulo,
              tipo: x.tipo,
              curso: x.cursoNombre,
              aula: x.aula,
              cierra: x.cierraEn,
              publicada: x.publicada,
              entregas: x.entregas,
              porCalificar: Math.max(0, x.entregas - x.calificadas),
              matriculados: x.matriculados,
            }),
          );
          const lista =
            a.solo_por_calificar === true
              ? todas.filter((x) => x.porCalificar > 0)
              : todas;
          return { hoy: hoyEnLima(), actividades: lista.slice(0, 40) };
        },
      },
      {
        declaracion: {
          name: 'mi_horario',
          description: 'El horario semanal de clases del docente.',
        },
        ejecutar: async () =>
          this.porDia(await this.programacion.horarioDeDocente(docenteId)),
      },
    ];
  }

  /* ── Administración principal: el colegio ────────────────── */

  private delColegio(actor: Actor): HerramientaIA[] {
    const PARAM_ALUMNO = {
      type: 'STRING',
      description: 'Nombre, apellido o código del alumno.',
    };
    const conAlumno =
      (
        consulta: (
          alumnoId: string,
          matriculaId: string | null,
          a: Args,
        ) => Promise<unknown>,
      ) =>
      async (a: Args) => {
        const encontrados = await this.buscarAlumnos(actor, a.alumno);
        if (encontrados.length !== 1 || !encontrados[0]) {
          return aviso(
            encontrados.length
              ? 'Hay varios alumnos con ese nombre: preguntá cuál.'
              : 'No encontré un alumno con ese nombre o código.',
            {
              coincidencias: encontrados
                .slice(0, 8)
                .map((e) => `${e.nombre} (${e.aula ?? 'sin aula'})`),
            },
          );
        }
        const e = encontrados[0];
        return {
          alumno: e.nombre,
          aula: e.aula,
          ...((await consulta(e.alumnoId, e.matriculaId, a)) as object),
        };
      };
    return [
      {
        declaracion: {
          name: 'resumen_del_colegio',
          description:
            'Los indicadores del colegio: alumnos activos, docentes, apoderados, aulas, ocupación, recaudación del mes, deuda por cobrar y vencida.',
        },
        ejecutar: () => this.reportes.tablero(actor.institucionId),
      },
      {
        declaracion: {
          name: 'aulas_del_colegio',
          description:
            'Las aulas del año en curso con su ocupación y su tutor.',
        },
        ejecutar: async () => {
          const anio = await this.matricula.anioActivoDe(actor.institucionId);
          return {
            aulas: (await this.matricula.aulasDelAnio(anio)).map((a) => ({
              aula: `${a.gradoNombre} ${a.letra}`,
              nivel: a.nivelNombre,
              turno: a.turno,
              matriculados: a.matriculados,
              cupo: a.cupo,
              tutor: a.tutorNombre,
              matriculaAbierta: a.matriculaAbierta,
            })),
          };
        },
      },
      {
        declaracion: {
          name: 'cursos_del_colegio',
          description: 'Los cursos del colegio con sus horas semanales.',
        },
        ejecutar: async () => ({
          cursos: await this.bd.consultar<{ curso: string; horas: number }>(
            `SELECT nombre AS curso, horas_semanales AS horas FROM cursos
              WHERE (institucion_id = $1 OR institucion_id IS NULL) AND eliminado_en IS NULL
              ORDER BY nombre LIMIT 80`,
            [actor.institucionId],
          ),
        }),
      },
      {
        declaracion: {
          name: 'buscar_alumnos',
          description:
            'Busca alumnos del colegio por nombre, apellido o código, con su aula.',
          parameters: {
            type: 'OBJECT',
            properties: {
              texto: { type: 'STRING', description: 'Lo que se busca.' },
            },
            required: ['texto'],
          },
        },
        ejecutar: async (a) => ({
          alumnos: (await this.buscarAlumnos(actor, a.texto))
            .slice(0, 15)
            .map((e) => ({
              nombre: e.nombre,
              codigo: e.codigo,
              aula: e.aula,
            })),
        }),
      },
      {
        declaracion: {
          name: 'notas_de_un_alumno',
          description:
            'Las notas por curso de un alumno del colegio en un bimestre.',
          parameters: {
            type: 'OBJECT',
            properties: { alumno: PARAM_ALUMNO, bimestre: PARAM_BIMESTRE },
            required: ['alumno'],
          },
        },
        ejecutar: conAlumno((alumnoId, _, a) =>
          this.notasDe(actor, alumnoId, a.bimestre),
        ),
      },
      {
        declaracion: {
          name: 'asistencia_de_un_alumno',
          description:
            'Asistencias, tardanzas y faltas de un alumno del colegio en un bimestre.',
          parameters: {
            type: 'OBJECT',
            properties: { alumno: PARAM_ALUMNO, bimestre: PARAM_BIMESTRE },
            required: ['alumno'],
          },
        },
        ejecutar: conAlumno((alumnoId, _, a) =>
          this.asistenciaDe(actor, alumnoId, a.bimestre),
        ),
      },
      {
        declaracion: {
          name: 'pagos_de_un_alumno',
          description:
            'La deuda y las pensiones pendientes de un alumno del colegio.',
          parameters: {
            type: 'OBJECT',
            properties: { alumno: PARAM_ALUMNO },
            required: ['alumno'],
          },
        },
        ejecutar: conAlumno((_, matriculaId) =>
          this.pagosDe(actor, matriculaId),
        ),
      },
    ];
  }

  /** Alumnos del colegio de quien pregunta cuyo nombre o código coincide. */
  private async buscarAlumnos(
    actor: Actor,
    texto: unknown,
  ): Promise<
    {
      alumnoId: string;
      matriculaId: string | null;
      nombre: string;
      codigo: string;
      aula: string | null;
    }[]
  > {
    const buscado = typeof texto === 'string' ? normalizar(texto) : '';
    if (buscado.length < 2) return [];
    const palabras = buscado.split(/\s+/).slice(0, 4);
    const filas = await this.bd.consultar<{
      alumno_id: string;
      matricula_id: string | null;
      nombre: string;
      codigo: string;
      aula: string | null;
    }>(
      `SELECT al.id AS alumno_id, m.id AS matricula_id,
              u.nombres || ' ' || u.apellidos AS nombre, al.codigo,
              g.nombre || ' ' || au.letra AS aula
         FROM alumnos al
         JOIN usuarios u ON u.id = al.usuario_id
         LEFT JOIN matriculas m ON m.alumno_id = al.id AND m.estado = 'activa' AND m.eliminado_en IS NULL
         LEFT JOIN aulas au ON au.id = m.aula_id
         LEFT JOIN grados g ON g.id = au.grado_id
        WHERE u.institucion_id = $1 AND u.eliminado_en IS NULL AND al.eliminado_en IS NULL
          AND (SELECT bool_and(
                 translate(lower(u.nombres || ' ' || u.apellidos || ' ' || al.codigo),
                           'áéíóúüñ', 'aeiouun') LIKE '%' || p || '%')
                 FROM unnest($2::text[]) AS p)
        ORDER BY u.apellidos, u.nombres
        LIMIT 20`,
      [actor.institucionId, palabras],
    );
    return filas.map((f) => ({
      alumnoId: f.alumno_id,
      matriculaId: f.matricula_id,
      nombre: f.nombre,
      codigo: f.codigo,
      aula: f.aula,
    }));
  }

  /* ── Consultas compartidas, con el control del portal ────── */

  private async cursosDe(actor: Actor, alumnoId: string) {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, ['aulas', 'cursos']);
    return {
      cursos: (await this.programacion.cursosDeAlumno(alumnoId)).map((c) => ({
        curso: c.curso,
        area: c.area,
        docente: c.docente,
        horasSemanales: c.horasSemanales,
      })),
    };
  }

  private async notasDe(actor: Actor, alumnoId: string, bimestre: unknown) {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, [
      'aulas',
      'cursos',
      'notas',
    ]);
    const periodo = await this.periodoPedido(actor, bimestre);
    if (!periodo) return aviso('No hay un bimestre con ese número.');
    const notas = await this.calificacion.libretaDe(alumnoId, periodo.id);
    if (!notas.length) {
      return aviso(
        `Todavía no hay notas registradas en el ${periodo.nombre}.`,
        {
          bimestre: periodo.nombre,
        },
      );
    }
    return {
      bimestre: periodo.nombre,
      notas: notas.map((n) => ({
        curso: n.cursoNombre,
        nota: n.nota,
        logro: n.logro,
      })),
    };
  }

  private async tareasDe(actor: Actor, alumnoId: string) {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, ['aulas', 'cursos']);
    const tareas = await this.actividades.pendientesDe(alumnoId);
    return {
      hoy: hoyEnLima(),
      tareas: tareas.slice(0, 30).map((t) => ({
        titulo: t.titulo,
        tipo: t.tipo,
        curso: t.cursoNombre,
        abre: t.abreEn,
        cierra: t.cierraEn,
        entregada: t.entregada,
        estado: t.estadoEntrega,
        nota: t.nota,
        intentos:
          t.intentosMax != null
            ? `${t.intentosUsados} de ${t.intentosMax}`
            : undefined,
      })),
    };
  }

  private async horarioDeAlumno(actor: Actor, alumnoId: string) {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, ['aulas', 'cursos']);
    return this.porDia(await this.programacion.horarioDeAlumno(alumnoId));
  }

  private async asistenciaDe(
    actor: Actor,
    alumnoId: string,
    bimestre: unknown,
  ) {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, [
      'aulas',
      'asistencia',
    ]);
    const periodo = await this.periodoPedido(actor, bimestre);
    if (!periodo) return aviso('No hay un bimestre con ese número.');
    const hasta =
      periodo.terminaEn < hoyEnLima() ? periodo.terminaEn : hoyEnLima();
    return {
      bimestre: periodo.nombre,
      ...(await this.asistencia.resumenDe(alumnoId, periodo.iniciaEn, hasta)),
    };
  }

  private async pagosDe(actor: Actor, matriculaId: string | null) {
    if (!matriculaId) return aviso('No tiene una matrícula activa este año.');
    const alumnoId = await this.tesoreria.alumnoDeMatricula(
      matriculaId,
      actor.institucionId,
    );
    await this.alcance.exigirAccesoAlumno(
      actor,
      alumnoId,
      ['pagos', 'reportes'],
      false,
    );
    const cuenta = await this.tesoreria.estadoDeCuenta(matriculaId);
    return {
      deudaTotal: cuenta.deudaTotal,
      pendientes: cuenta.cargos
        .filter((c) => c.saldo > 0)
        .slice(0, 12)
        .map((c) => ({
          concepto: c.concepto,
          mes: c.periodoMes,
          saldo: c.saldo,
          vence: c.venceEn,
          estado: c.estado,
        })),
    };
  }

  /** El horario agrupado por día, solo con lo que se lee. */
  private porDia(
    bloques: {
      diaSemana: number;
      horaInicio: string;
      horaFin: string;
      tipo: string;
      cursoNombre: string | null;
      docenteNombres: string | null;
      aulaNombre: string | null;
    }[],
  ) {
    const dias = new Map<number, unknown[]>();
    for (const b of [...bloques].sort(
      (x, y) =>
        x.diaSemana - y.diaSemana || x.horaInicio.localeCompare(y.horaInicio),
    )) {
      dias.set(b.diaSemana, [
        ...(dias.get(b.diaSemana) ?? []),
        {
          inicio: b.horaInicio.slice(0, 5),
          fin: b.horaFin.slice(0, 5),
          curso: b.cursoNombre ?? b.tipo,
          docente: b.docenteNombres ?? undefined,
          aula: b.aulaNombre ?? undefined,
        },
      ]);
    }
    return {
      horario: [...dias].map(([dia, clases]) => ({
        dia: DIAS[dia] ?? String(dia),
        clases,
      })),
    };
  }

  private async periodos(actor: Actor): Promise<Periodo[]> {
    const anio = await this.calendario.anioActivo(actor.institucionId);
    return (await this.calendario.periodosDe(anio.id)) as Periodo[];
  }

  /** El bimestre pedido por número; sin número, el en curso o el último que empezó. */
  private async periodoPedido(
    actor: Actor,
    bimestre: unknown,
  ): Promise<Periodo | null> {
    const periodos = await this.periodos(actor);
    if (typeof bimestre === 'number') {
      return periodos.find((p) => p.numero === bimestre) ?? null;
    }
    const hoy = hoyEnLima();
    return (
      periodos.find((p) => p.iniciaEn <= hoy && p.terminaEn >= hoy) ??
      periodos.filter((p) => p.iniciaEn <= hoy).at(-1) ??
      periodos[0] ??
      null
    );
  }
}
