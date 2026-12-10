import { api } from '@/api/endpoints';
import { useConsulta } from '@/consultas/useConsulta';
import { useAhora } from '@/datos/comun';
import { avanceDelCalendario, periodoVigente, useAnioActivo } from '@/datos/periodos';
import {
  coloresBloque,
  diasCortos,
  normalizarPausasSemanales,
  type Bloque,
  type ColorBloque,
} from '@/datos/alumno/horario';
import { HORAS_POR_VENCER, horasPara, porPrioridad, type Actividad, type ActividadEstado, type ActividadTipo } from './actividades';

/**
 * El puente entre la API y las formas que pintan las pantallas del docente:
 * lo mismo que `apps/portal-profesores/src/datos/index.ts`. Lo que el
 * backend no sabe se deja fuera en vez de inventarlo.
 */

export { useAhora, useCuenta, hace } from '@/datos/comun';

const aMinutos = (hora: string) => {
  const [h, m] = hora.split(':');
  return Number(h) * 60 + Number(m);
};

const COLORES = Object.keys(coloresBloque) as ColorBloque[];

/* ── Legajo ─────────────────────────────────────────────────────── */

/**
 * Legajo docente: código, especialidad, condición y tutorías. Lo administra
 * el colegio, así que la pantalla lo enseña de solo lectura.
 */
export function useFichaDocente() {
  const consulta = useConsulta((senal) => api.miFichaDocente(senal), [], { temas: ['personas'] });
  const f = consulta.datos;
  const tutoria = f?.tutorias[0];

  return {
    ...consulta,
    docencia: {
      codigo: f?.codigo ?? '—',
      cargo: tutoria ? 'Docente tutor' : 'Docente',
      especialidad: f?.especialidad ?? '—',
      condicion: f?.condicion ?? null,
      clases: f?.clases ?? 0,
    },
    tutoria: {
      esTutor: Boolean(tutoria),
      grado: tutoria?.grado ?? '',
      seccion: tutoria?.seccion ?? '',
    },
  };
}

/* ── Cursos que dicta ───────────────────────────────────────────── */

export interface CursoDocente {
  /** La asignación —el curso en esa aula—: es la clave real de la clase. */
  id: string;
  /** El curso del plan de estudios: lo que pide su rúbrica. */
  cursoId: string;
  titulo: string;
  /** El aula donde lo dicta: «5.° A». */
  aula: string;
  /** Avance del año lectivo, no de contenido dictado. */
  progreso: number;
  /** «Lun, 08:00»: su primer bloque de la semana. */
  horario: string;
  matriculados: number;
  anio: number;
}

/** Terminó si el año lectivo ya cerró; mismo criterio que la web. */
export const estaFinalizado = (c: CursoDocente) => c.progreso >= 100;

/**
 * Las asignaciones del docente, en la forma de las tarjetas. `progreso` es el
 * avance del año: el backend no lleva la cuenta de lecciones dictadas, y un
 * número inventado en una tarjeta de gestión es peor que uno modesto.
 */
export function useCursos() {
  const ahora = useAhora();
  const clases = useConsulta((senal) => api.misClases(senal), [], {
    temas: ['programacion', 'curriculo', 'matricula'],
  });
  const horario = useConsulta((senal) => api.miHorario(senal), [], { temas: ['programacion'] });
  const anio = useAnioActivo();

  const { porcentaje: avanceAnio } = avanceDelCalendario(anio.datos?.anio, anio.datos?.periodos ?? [], ahora);
  const bloques = horario.datos ?? [];

  const cursos: CursoDocente[] = (clases.datos ?? []).map((c) => {
    const primero = bloques
      .filter((b) => b.asignacionId === c.id)
      .sort((a, b) => a.diaSemana - b.diaSemana || a.horaInicio.localeCompare(b.horaInicio))[0];
    return {
      id: c.id,
      cursoId: c.cursoId,
      titulo: c.cursoNombre,
      aula: c.aula,
      progreso: avanceAnio,
      horario: primero ? `${diasCortos[primero.diaSemana - 1] ?? ''}, ${primero.horaInicio.slice(0, 5)}` : 'Sin horario',
      matriculados: c.alumnos,
      anio: anio.datos?.anio.anio ?? ahora.getFullYear(),
    };
  });

  return {
    cursos,
    cargando: clases.cargando || horario.cargando || anio.cargando,
    refrescando: clases.refrescando || horario.refrescando || anio.refrescando,
    error: clases.error ?? horario.error ?? anio.error,
    recargar: () => {
      clases.recargar();
      horario.recargar();
      anio.recargar();
    },
  };
}

/* ── Horario ────────────────────────────────────────────────────── */

/** El horario del docente: el aula de cada clase va donde el alumno ve al profesor. */
export function useHorario() {
  const consulta = useConsulta((senal) => api.miHorario(senal), [], { temas: ['programacion'] });
  const crudos = consulta.datos ?? [];
  const nombres = [...new Set(crudos.map((b) => b.cursoNombre).filter((n): n is string => Boolean(n)))].sort();

  const bloques: Bloque[] = normalizarPausasSemanales(
    crudos.map((b) => ({
      id: b.id,
      titulo: b.cursoNombre ?? (b.tipo === 'receso' ? 'Receso' : b.tipo === 'almuerzo' ? 'Almuerzo' : 'Clase'),
      asignacionId: b.asignacionId ?? undefined,
      aula: b.aulaNombre ?? b.ambiente ?? undefined,
      modalidad: b.modalidad,
      dia: b.diaSemana - 1,
      inicio: aMinutos(b.horaInicio),
      fin: aMinutos(b.horaFin),
      color: b.cursoNombre ? COLORES[nombres.indexOf(b.cursoNombre) % COLORES.length] : undefined,
      tipo: b.tipo === 'clase' ? ('clase' as const) : (b.tipo as 'receso' | 'almuerzo'),
    })),
  );

  return { ...consulta, bloques };
}

/* ── Actividades ────────────────────────────────────────────────── */

const TIPO: Record<string, ActividadTipo> = {
  tarea_calificada: 'Tarea calificada',
  tarea_libre: 'Tarea no calificada',
  evaluacion: 'Evaluación',
  foro: 'Foro',
};

/**
 * En qué punto está una actividad para quien la puso, en el orden en que le
 * importa: lo no publicado, lo que aún no abre, lo que corre —y si cierra
 * ya— y, cerrada, si le queda corrección por hacer.
 */
function estadoDocente(
  a: { publicada: boolean; abreEn: string | null; cierraEn: string | null; entregas: number; calificadas: number },
  ahora: Date,
): ActividadEstado {
  if (!a.publicada) return 'Borrador';
  if (a.abreEn && new Date(a.abreEn) > ahora) return 'Programado';
  const cerrada = a.cierraEn !== null && new Date(a.cierraEn) < ahora;
  if (!cerrada) {
    if (a.cierraEn && horasPara(a.cierraEn, ahora) <= HORAS_POR_VENCER) return 'Por vencer';
    return 'Pendiente';
  }
  /* Cerrada: si no llegó nada, no hay nada que corregir y se da por cerrada. */
  return a.entregas > a.calificadas ? 'Por calificar' : 'Calificado';
}

/** Las actividades de todas sus clases, ya ordenadas por urgencia. */
export function useActividadesDocente() {
  const ahora = useAhora();
  const consulta = useConsulta((senal) => api.misActividadesDocente(senal), [], {
    temas: ['actividades', 'entregas', 'calificacion'],
  });

  const actividades: Actividad[] = porPrioridad(
    (consulta.datos ?? []).map((a) => ({
      id: a.actividadId,
      tipo: TIPO[a.tipo] ?? 'Tarea calificada',
      titulo: a.titulo,
      curso: a.cursoNombre,
      asignacionId: a.asignacionId,
      vence: a.cierraEn ?? '',
      estado: estadoDocente(a, ahora),
      entregados: a.entregas,
      total: a.matriculados,
      calificados: a.calificadas,
    })),
  );

  return { ...consulta, actividades };
}

/* ── Clase en vivo ──────────────────────────────────────────────── */

/**
 * Las reuniones de Meet abiertas por el docente. Se releen cuando se crea o
 * termina una (`programacion`), así el botón de la clase vuelve solo.
 */
export function useClasesEnVivo() {
  return useConsulta((senal) => api.clasesEnVivo(senal), [], { temas: ['programacion'] });
}

/* ── Foro y periodos ────────────────────────────────────────────── */

/** El aula desde la que se ve el foro: sin tutoría activa, ninguna. */
export function useMiAulaForo() {
  const consulta = useConsulta((senal) => api.miAulaForo(senal), [], { temas: ['comunidad', 'matricula'] });
  return { ...consulta, aulas: consulta.datos ?? [] };
}

/** Los periodos del año lectivo y el que está en curso. */
export function usePeriodos() {
  const anio = useAnioActivo();
  const ahora = useAhora();
  const periodos = anio.datos?.periodos ?? [];
  return {
    periodos,
    actual: periodoVigente(periodos, ahora),
    cargando: anio.cargando,
    error: anio.error,
  };
}
