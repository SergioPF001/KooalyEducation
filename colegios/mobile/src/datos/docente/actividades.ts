/**
 * Formas y reglas de las actividades del docente, las mismas que
 * `apps/portal-profesores/src/data/actividades.ts`.
 *
 * Es la contracara del panel del alumno: allá lista lo que hay que entregar y
 * acá lo que hay que publicar, vigilar o corregir.
 */

export type ActividadTipo = 'Tarea calificada' | 'Tarea no calificada' | 'Evaluación' | 'Foro';

/**
 * `Borrador`     → todavía no la publicó; el alumno no la ve.
 * `Programado`   → publicada, pero aún no abre.
 * `Por vencer`   → abierta y cierra dentro de poco.
 * `Pendiente`    → abierta, con plazo de sobra.
 * `Por calificar`→ cerró y quedan entregas sin nota.
 * `Calificado`   → cerró y está todo corregido.
 */
export type ActividadEstado = 'Borrador' | 'Programado' | 'Por vencer' | 'Pendiente' | 'Por calificar' | 'Calificado';

export interface Actividad {
  id: string;
  tipo: ActividadTipo;
  titulo: string;
  curso: string;
  /** La asignación: curso + aula + docente. Con ella se abre la clase o la revisión. */
  asignacionId: string;
  /** Cierre en ISO, crudo: se reparte en día, mes y hora al pintarlo. */
  vence: string;
  estado: ActividadEstado;
  /** Cuántas entregas llegaron y cuántas se esperan. */
  entregados: number;
  total: number;
  /** Cuántas de esas entregas ya tienen nota. */
  calificados: number;
}

/** Horas que faltan para el cierre; negativo si ya pasó. */
export const horasPara = (iso: string, ahora: Date = new Date()) =>
  (new Date(iso).getTime() - ahora.getTime()) / 3_600_000;

/** Ventana en la que una actividad se considera urgente. */
export const HORAS_POR_VENCER = 48;

/** Sigue abierta y cierra dentro de las próximas 48 horas. */
export const porVencer = (actividad: Actividad) => actividad.estado === 'Por vencer';

/**
 * El mismo orden que el panel del alumno: primero lo que apremia; detrás, la
 * corrección pendiente, lo corregido y, al final, el borrador.
 */
const PRIORIDAD: Record<ActividadEstado, number> = {
  'Por vencer': 0,
  Pendiente: 1,
  Programado: 2,
  'Por calificar': 3,
  Calificado: 4,
  Borrador: 5,
};

/**
 * El instante del cierre, para ordenar: como texto, `''` —sin fecha— quedaba
 * antes que cualquier fecha. Lo que no tiene cierre va al final: no apremia.
 */
const instante = (iso: string) => {
  const ms = iso ? new Date(iso).getTime() : NaN;
  return Number.isNaN(ms) ? Infinity : ms;
};

/** Por urgencia y, dentro de cada grupo, por fecha de cierre. Devuelve copia. */
export const porPrioridad = (actividades: Actividad[]): Actividad[] =>
  [...actividades].sort(
    (a, b) =>
      PRIORIDAD[a.estado] - PRIORIDAD[b.estado] ||
      instante(a.vence) - instante(b.vence) ||
      /* Dos sin fecha dan `Infinity - Infinity`, que es `NaN`: empate. */
      0,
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

/** «Cierra en 5 h» / «Cierra mañana» / «Cerró hace 2 días». */
export function textoCierre(iso: string, ahora: Date = new Date()): string {
  const faltan = iso ? horasPara(iso, ahora) : NaN;
  /* Una fecha ilegible no puede terminar en «Cierra en NaN días». */
  if (Number.isNaN(faltan)) return 'Sin fecha de cierre';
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
