import type { Href } from 'expo-router';

/**
 * Formas y reglas de las actividades del alumno, las mismas que
 * `apps/portal-alumnos/src/data/actividades.ts`: cómo se parte una fecha de
 * cierre, cuándo algo está por vencer y en qué orden se lee la lista.
 */

export type ActividadTipo = 'Tarea calificada' | 'Tarea no calificada' | 'Evaluación';

/**
 * `Programado`  → publicada, pero todavía no abre.
 * `Por vencer`  → abierta, sin entregar y cierra dentro de poco.
 * `Pendiente`   → abierta y sin entregar, con plazo de sobra.
 * `Sin entregar`→ cerró y no se entregó.
 * `Entregado`   → ya la mandó; espera corrección.
 * `Calificado`  → el docente ya le puso nota.
 */
export type ActividadEstado =
  | 'Programado'
  | 'Por vencer'
  | 'Pendiente'
  | 'Sin entregar'
  | 'Entregado'
  | 'Calificado';

export interface Actividad {
  id: string;
  tipo: ActividadTipo;
  titulo: string;
  curso: string;
  asignacionId: string;
  /** Cierre en ISO, crudo: se reparte en día, mes y hora al pintarlo. */
  vence: string;
  abre?: string;
  estado: ActividadEstado;
  /** La pantalla de la propia actividad dentro de su curso. */
  ruta: Href;
  nota?: number | null;
}

/** Horas que faltan para el cierre; negativo si ya pasó. */
export const horasPara = (iso: string, ahora: Date = new Date()) =>
  (new Date(iso).getTime() - ahora.getTime()) / 3_600_000;

/** Ventana en la que una entrega pasa de «pendiente» a «corré». */
export const HORAS_POR_VENCER = 48;

/** Cuánto tiempo después de abrir una tarea se la sigue mostrando como nueva. */
export const HORAS_RECIENTE = 72;

export const esReciente = (a: Actividad, ahora: Date = new Date()) => {
  if (!a.abre) return false;
  const desde = -horasPara(a.abre, ahora);
  return desde >= 0 && desde <= HORAS_RECIENTE;
};

/** Lo que merece tarjeta propia en «Mis tareas»: cierra pronto o acaba de abrir. */
export const esDestacada = (a: Actividad, ahora: Date = new Date()) =>
  a.estado === 'Por vencer' || (a.estado === 'Pendiente' && esReciente(a, ahora));

/** Días que una actividad sin entregar sigue en el panel de inicio tras cerrar. */
export const DIAS_SIN_ENTREGAR_EN_PANEL = 7;

/**
 * El panel «Actividades semanales» deja de recordar lo que cerró sin
 * entregarse hace una semana o más; en «Tareas» sigue en «Sin entregar».
 */
export const sigueEnPanelSemanal = (a: Actividad, ahora: Date = new Date()) =>
  a.estado !== 'Sin entregar' || !(-horasPara(a.vence, ahora) >= DIAS_SIN_ENTREGAR_EN_PANEL * 24);

const PRIORIDAD: Record<ActividadEstado, number> = {
  'Por vencer': 0,
  Pendiente: 1,
  Programado: 2,
  'Sin entregar': 3,
  Entregado: 4,
  Calificado: 5,
};

/** Por urgencia y, dentro de cada grupo, por fecha de cierre. Devuelve copia. */
export const porPrioridad = (actividades: Actividad[]): Actividad[] =>
  [...actividades].sort(
    (a, b) => PRIORIDAD[a.estado] - PRIORIDAD[b.estado] || a.vence.localeCompare(b.vence),
  );

const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

/** Parte la fecha de cierre en las piezas que muestra la tarjeta. */
export function partirVencimiento(iso: string) {
  const fecha = new Date(iso);
  const dosDigitos = (n: number) => String(n).padStart(2, '0');
  if (!iso || Number.isNaN(fecha.getTime())) {
    return { dia: '—', mes: '', hora: 'Sin fecha de cierre' };
  }
  return {
    dia: String(fecha.getDate()),
    mes: MESES[fecha.getMonth()] ?? '',
    hora: `${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())} hs`,
  };
}

/** «Cierra en 5 h» / «Cerró hace 2 días». */
export function textoCierre(iso: string, ahora: Date = new Date()): string {
  if (!iso) return 'Sin fecha de cierre';
  const faltan = horasPara(iso, ahora);
  if (faltan < 0) {
    const dias = Math.round(-faltan / 24);
    if (dias >= 1) return `Cerró hace ${dias} ${dias === 1 ? 'día' : 'días'}`;
    return `Cerró hace ${Math.max(Math.round(-faltan), 1)} h`;
  }
  if (faltan < 1) return 'Cierra en menos de 1 h';
  if (faltan < 24) return `Cierra en ${Math.round(faltan)} h`;
  const dias = Math.round(faltan / 24);
  return `Cierra en ${dias} ${dias === 1 ? 'día' : 'días'}`;
}
