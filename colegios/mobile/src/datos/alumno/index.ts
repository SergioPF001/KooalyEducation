import { createContext, use } from 'react';
import type { BloqueVista } from '@contrato';
import { api } from '@/api/endpoints';
import { useConsulta } from '@/consultas/useConsulta';
import { useSesion } from '@/sesion/ProveedorSesion';
import { slugDe, useAhora } from '@/datos/comun';
import { avanceDelCalendario, periodoVigente, useAnioActivo } from '@/datos/periodos';
import {
  HORAS_POR_VENCER,
  horasPara,
  porPrioridad,
  type Actividad,
  type ActividadEstado,
  type ActividadTipo,
} from './actividades';
import {
  coloresBloque,
  diasCortos,
  etiquetaHora,
  normalizarPausasSemanales,
  type Bloque,
  type ColorBloque,
} from './horario';
import { rutaItem } from './rutas';

/**
 * El puente entre la API y las formas que pintan las pantallas del alumno:
 * lo mismo que `apps/portal-alumnos/src/datos/index.ts`. Lo que el backend no
 * sabe se deja fuera en vez de inventarlo.
 */

/* La cuenta, el instante y la antigüedad son iguales en los dos portales. */
export { hace, slugDe, useAhora, useCuenta, type Cuenta } from '@/datos/comun';

const aMinutos = (hora: string) => {
  const [h, m] = hora.split(':');
  return Number(h) * 60 + Number(m);
};

const COLORES = Object.keys(coloresBloque) as ColorBloque[];

/** Cada curso conserva su tinte en todos los días. */
function colorPorCurso(nombres: string[]): Map<string, ColorBloque> {
  const mapa = new Map<string, ColorBloque>();
  for (const [i, nombre] of nombres.entries()) mapa.set(nombre, COLORES[i % COLORES.length] ?? 'blue');
  return mapa;
}

/* ── Cuenta ─────────────────────────────────────────────────────── */

/** Ficha escolar: la administra el colegio y se enseña de solo lectura. */
export function useFicha() {
  return useConsulta((senal) => api.miFicha(senal), [], { temas: ['personas', 'matricula'] });
}

/* ── Horario y cursos ───────────────────────────────────────────── */

export interface CursoAlumno {
  id: string;
  titulo: string;
  area: string;
  profesor: string;
}

/**
 * Los bloques del backend en la forma del calendario: cada curso con su
 * tinte, que se reparte por orden alfabético para que no cambie de un día a
 * otro ni entre el portal del alumno y el de su familia.
 */
export function bloquesDeHorario(bloquesApi: BloqueVista[], cursos: string[]): Bloque[] {
  const tintes = colorPorCurso([...cursos].sort());
  return normalizarPausasSemanales(
    bloquesApi.map((b) => ({
      id: b.id,
      titulo:
        b.cursoNombre ?? (b.tipo === 'receso' ? 'Receso' : b.tipo === 'almuerzo' ? 'Almuerzo' : 'Clase'),
      asignacionId: b.asignacionId ?? undefined,
      profesor: b.docenteNombres ?? undefined,
      modalidad: b.modalidad,
      /* La base guarda 1 = lunes y el calendario espera 0 = lunes. */
      dia: b.diaSemana - 1,
      inicio: aMinutos(b.horaInicio),
      fin: aMinutos(b.horaFin),
      color: b.cursoNombre ? tintes.get(b.cursoNombre) : undefined,
      tipo: b.tipo === 'clase' ? ('clase' as const) : (b.tipo as 'receso' | 'almuerzo'),
    })),
  );
}

/**
 * El horario y los cursos: dos preguntas, dos consultas. Los cursos salen de
 * la matrícula, así un curso recién asignado existe aunque aún no tenga
 * bloques en el calendario.
 */
function useHorarioRemoto() {
  const consulta = useConsulta((senal) => api.miHorario(senal), [], { temas: ['programacion'] });
  const mios = useConsulta((senal) => api.misCursos(senal), [], {
    temas: ['programacion', 'matricula', 'curriculo'],
  });

  const asignados = mios.datos ?? [];
  const bloques = bloquesDeHorario(consulta.datos ?? [], asignados.map((a) => a.curso));

  const cursos: CursoAlumno[] = asignados.map((a) => ({
    id: a.id,
    titulo: a.curso,
    area: a.area,
    profesor: a.docente,
  }));

  return {
    bloques,
    cursos,
    asignaciones: asignados,
    cargando: consulta.cargando || mios.cargando,
    refrescando: consulta.refrescando || mios.refrescando,
    error: consulta.error ?? mios.error,
    recargar: () => {
      consulta.recargar();
      mios.recargar();
    },
  };
}

export type EstadoHorario = ReturnType<typeof useHorarioRemoto>;

export const ContextoHorario = createContext<EstadoHorario | null>(null);

/** Lo pide el proveedor del portal una vez y lo reparte a las pantallas. */
export { useHorarioRemoto };

export function useHorario(): EstadoHorario {
  const estado = use(ContextoHorario);
  if (!estado) throw new Error('useHorario necesita <ProveedorHorario> por encima');
  return estado;
}

/* ── Actividades ────────────────────────────────────────────────── */

const TIPO: Record<string, ActividadTipo> = {
  tarea_calificada: 'Tarea calificada',
  tarea_libre: 'Tarea no calificada',
  evaluacion: 'Evaluación',
  foro: 'Tarea no calificada',
};

/** Lo primero es si ya la hizo: marcar en rojo algo entregado sería mentirle. */
function estadoDe(
  a: {
    abreEn: string | null;
    cierraEn: string | null;
    entregada: boolean;
    estadoEntrega: string | null;
    nota: number | null;
  },
  ahora: Date,
): ActividadEstado {
  if (a.estadoEntrega === 'corregida' || a.nota !== null) return 'Calificado';
  if (a.entregada) return 'Entregado';
  if (a.abreEn && new Date(a.abreEn) > ahora) return 'Programado';
  if (a.cierraEn && new Date(a.cierraEn) < ahora) return 'Sin entregar';
  if (a.cierraEn && horasPara(a.cierraEn, ahora) <= HORAS_POR_VENCER) return 'Por vencer';
  return 'Pendiente';
}

/** Lo que el alumno tiene entre manos, ya ordenado por urgencia. */
export function useActividades() {
  const ahora = useAhora();
  const consulta = useConsulta((senal) => api.misPendientes(senal), [], {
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
      abre: a.abreEn ?? undefined,
      estado: estadoDe(a, ahora),
      ruta: rutaItem(a.asignacionId, a.tipo === 'evaluacion' ? 'evaluacion' : 'tarea', a.actividadId),
      nota: a.nota,
    })),
  );

  return { ...consulta, actividades };
}

/* ── Cursos del inicio ──────────────────────────────────────────── */

const horaDe = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/**
 * Los cursos del inicio, con avance y estado. El avance es el del calendario
 * del año; «en vivo» es que el docente haya abierto su clase de Meet y siga
 * dentro, no que el bloque del horario esté ocurriendo.
 */
export function useCursosInicio() {
  const ahora = useAhora();
  const horario = useHorario();
  const anio = useAnioActivo();
  const { porcentaje: avanceAnio, finalizado: anioTerminado } = avanceDelCalendario(
    anio.datos?.anio,
    anio.datos?.periodos ?? [],
    ahora,
  );
  const clases = useConsulta((senal) => api.clasesEnVivo(senal), [], { temas: ['programacion'] });

  const cursos = horario.cursos.map((curso, i) => {
    const bloques = horario.bloques.filter((b) => b.asignacionId === curso.id);
    const abierta = clases.datos?.find(
      (c) =>
        c.asignacionId === curso.id &&
        new Date(c.iniciaEn).getTime() <= ahora.getTime() &&
        ahora.getTime() < new Date(c.terminaEn).getTime(),
    );
    const enVivo = abierta ? { franja: `Desde las ${horaDe(abierta.iniciaEn)}`, url: abierta.meetUrl } : null;
    const primero = [...bloques].sort((a, b) => (a.dia ?? 0) - (b.dia ?? 0) || a.inicio - b.inicio)[0];

    return {
      id: curso.id,
      titulo: curso.titulo,
      area: curso.area,
      profesor: curso.profesor,
      progreso: avanceAnio,
      estado: enVivo
        ? ('En Vivo' as const)
        : anioTerminado
          ? ('Terminado' as const)
          : ('Próxima' as const),
      horario: primero ? `${diasCortos[primero.dia ?? 0]}, ${etiquetaHora(primero.inicio)}` : 'Sin horario',
      inscripcion: i + 1,
      anio: ahora.getFullYear(),
      enVivo,
    };
  });

  return {
    cursos,
    cargando: horario.cargando || anio.cargando,
    refrescando: horario.refrescando || anio.refrescando,
    error: horario.error ?? anio.error,
    recargar: () => {
      horario.recargar();
      anio.recargar();
      clases.recargar();
    },
  };
}

export type CursoInicio = ReturnType<typeof useCursosInicio>['cursos'][number];

/* ── Notas ──────────────────────────────────────────────────────── */

export interface CriterioNota {
  id: string;
  label: string;
  nota: number | null;
}

export interface CompetenciaNotas {
  id: string;
  label: string;
  tareas: boolean;
  criterios: CriterioNota[];
}

export interface NotasCurso {
  slug: string;
  curso: string;
  area: string;
  competencias: CompetenciaNotas[];
}

/** La libreta oficial del periodo: el consolidado por curso que va al acta. */
export function useNotas(periodoId?: string) {
  const { actor } = useSesion();
  return useNotasDe(actor?.alumnoId ?? null, periodoId);
}

/**
 * La libreta de un alumno cualquiera: el propio o, desde el portal de padres,
 * el hijo elegido. El servidor comprueba que quien pregunta pueda verla.
 */
export function useNotasDe(alumnoId: string | null, periodoId?: string) {
  const anio = useAnioActivo();
  const elegido = periodoId ?? periodoVigente(anio.datos?.periodos ?? [])?.id;
  const libreta = useConsulta(
    (senal) => (alumnoId && elegido ? api.libreta(alumnoId, elegido, senal) : Promise.resolve([])),
    [alumnoId, elegido],
    { temas: ['calificacion'] },
  );
  return {
    notas: (libreta.datos ?? []).map((n) => ({ curso: n.cursoNombre, slug: slugDe(n.cursoNombre), nota: n.nota, logro: n.logro })),
    recargar: libreta.recargar,
  };
}

/** La libreta con su desglose por competencias y criterios. */
export function useNotasDetalle(periodoId?: string) {
  const { actor } = useSesion();
  return useNotasDetalleDe(actor?.alumnoId ?? null, periodoId);
}

export function useNotasDetalleDe(alumnoId: string | null, periodoId?: string) {
  const anio = useAnioActivo();
  const periodos = anio.datos?.periodos ?? [];
  const elegido = periodoId ?? periodoVigente(periodos)?.id;

  const detalle = useConsulta(
    (senal) => (alumnoId && elegido ? api.detalleNotas(alumnoId, elegido, senal) : Promise.resolve([])),
    [alumnoId, elegido],
    { temas: ['calificacion'] },
  );

  const cursos: NotasCurso[] = (detalle.datos ?? []).map((c) => ({
    slug: slugDe(c.cursoNombre),
    curso: c.cursoNombre,
    area: c.areaNombre,
    competencias: c.competencias.map((k) => ({
      id: k.id,
      label: k.descripcion,
      tareas: k.tareas === true,
      criterios: k.criterios.map((cr) => ({ id: cr.id, label: cr.descripcion, nota: cr.nota })),
    })),
  }));

  return {
    cursos,
    periodos,
    periodoActivo: elegido,
    cargando: anio.cargando || detalle.cargando,
    refrescando: anio.refrescando || detalle.refrescando,
    error: anio.error ?? detalle.error,
    recargar: detalle.recargar,
  };
}

/* ── Otros ──────────────────────────────────────────────────────── */

/** La encuesta de fin de año a los docentes: solo se ofrece mientras está abierta. */
export function useEncuestaAbierta(): boolean {
  const encuesta = useConsulta((senal) => api.estadoEncuesta(senal), [], { temas: ['resenas'] });
  return encuesta.datos?.abierta === true;
}
