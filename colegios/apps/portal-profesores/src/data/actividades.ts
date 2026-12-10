/**
 * Formas y reglas de las actividades del docente.
 *
 * Es la contracara del panel del portal de alumnos: allá lista lo que hay que
 * entregar y acá lo que hay que publicar, vigilar o corregir. Los datos salen
 * del backend (`useActividadesDocente`); acá viven el vocabulario de la
 * pantalla y las reglas que no dependen de dónde vengan.
 */

/** Qué es la actividad; se muestra como rótulo en la tarjeta. */
export type ActividadTipo =
  | "Tarea calificada"
  | "Tarea no calificada"
  | "Evaluación"
  | "Foro";

/**
 * En qué punto está la actividad para el docente.
 *
 * `Borrador`     → todavía no la publicó; el alumno no la ve.
 * `Programado`   → publicada, pero aún no abre.
 * `Por vencer`   → abierta y cierra dentro de poco.
 * `Pendiente`    → abierta, con plazo de sobra.
 * `Por calificar`→ cerró y quedan entregas sin nota.
 * `Calificado`   → cerró y está todo corregido.
 */
export type ActividadEstado =
  | "Borrador"
  | "Programado"
  | "Por vencer"
  | "Pendiente"
  | "Por calificar"
  | "Calificado";

export type Actividad = {
  id: string;
  tipo: ActividadTipo;
  titulo: string;
  curso: string;
  /** Id del curso; es con lo que se arma el enlace a la clase. */
  cursoId: string;
  /** La asignación: curso + aula + docente. Con ella se abre la revisión. */
  asignacionId: string;
  /**
   * Fecha y hora de cierre en ISO. Se guarda cruda —y no ya formateada— para
   * poder repartirla en día, mes y hora, y para medir cuánto falta.
   */
  vence: string;
  estado: ActividadEstado;
  /** Cuántas entregas llegaron y cuántas se esperan. */
  entregados: number;
  total: number;
  /** Cuántas de esas entregas ya tienen nota. */
  calificados: number;
};

/* ── Urgencia ────────────────────────────────────────────────────── */

/** Horas que faltan para el cierre; negativo si ya pasó. */
export const horasPara = (iso: string, ahora: Date = new Date()) =>
  (new Date(iso).getTime() - ahora.getTime()) / 3_600_000;

/** Ventana en la que una actividad se considera urgente. */
export const HORAS_POR_VENCER = 48;

/**
 * Está por vencer si sigue abierta y cierra dentro de las próximas 48 horas.
 * Son las que la página de tareas levanta como tarjeta destacada.
 */
export const porVencer = (actividad: Actividad) =>
  actividad.estado === "Por vencer";

/**
 * Prioridad con la que se lee la lista: primero lo que apremia.
 *
 * El mismo orden que el panel del alumno, para que docente y alumno hablen de
 * lo mismo cuando miran la misma actividad. Detrás de lo que sigue abierto van
 * la corrección pendiente, lo ya corregido y, al final, el borrador: nadie más
 * que su autor lo ve todavía.
 */
const PRIORIDAD: Record<ActividadEstado, number> = {
  "Por vencer": 0,
  Pendiente: 1,
  Programado: 2,
  "Por calificar": 3,
  Calificado: 4,
  Borrador: 5,
};

/**
 * Ordena por urgencia y, dentro de cada grupo, por fecha de cierre.
 *
 * Devuelve una copia: ordenar en el sitio mutaría el array que viene de la
 * consulta y React no se enteraría del cambio.
 *
 * Se compara el instante y no el texto: `''` —sin fecha de cierre— quedaba
 * antes que cualquier fecha, y dos ISO con distinto huso no se ordenan bien
 * como texto. Lo que no tiene cierre va al final de su grupo: no apremia.
 */
const instante = (iso: string) => {
  const ms = iso ? new Date(iso).getTime() : NaN;
  return Number.isNaN(ms) ? Infinity : ms;
};

export const porPrioridad = (actividades: Actividad[]): Actividad[] =>
  [...actividades].sort(
    (a, b) =>
      PRIORIDAD[a.estado] - PRIORIDAD[b.estado] ||
      instante(a.vence) - instante(b.vence) ||
      /* Dos sin fecha dan `Infinity - Infinity`, que es `NaN`: empate. */
      0,
  );

/* ── Formato de fecha ────────────────────────────────────────────── */

const MESES = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
];

/** Parte la fecha de cierre en las piezas que muestra la tarjeta. */
export function partirVencimiento(iso: string) {
  const fecha = new Date(iso);
  const dosDigitos = (n: number) => String(n).padStart(2, "0");

  /* Sin fecha de cierre no hay nada que repartir: la tarjeta pinta el hueco en
     vez de un «NaN» o un 1 de enero de 1970. */
  if (!iso || Number.isNaN(fecha.getTime())) {
    return { dia: "—", mes: "", hora: "Sin fecha de cierre" };
  }

  return {
    dia: String(fecha.getDate()),
    mes: MESES[fecha.getMonth()],
    hora: `${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())} hs`,
  };
}

/** «Cierra en 5 h» / «Cierra mañana» / «Cerró hace 2 días», según corresponda. */
export function textoCierre(iso: string, ahora: Date = new Date()) {
  const faltan = iso ? horasPara(iso, ahora) : NaN;
  /* Una fecha ilegible no puede terminar en «Cierra en NaN días». */
  if (Number.isNaN(faltan)) return "Sin fecha de cierre";

  if (faltan < 0) {
    const dias = Math.round(-faltan / 24);
    if (dias >= 1) return `Cerró hace ${dias} ${dias === 1 ? "día" : "días"}`;
    return `Cerró hace ${Math.max(Math.round(-faltan), 1)} h`;
  }

  if (faltan < 1) return "Cierra en menos de 1 h";
  if (faltan < 24) return `Cierra en ${Math.round(faltan)} h`;

  const dias = Math.round(faltan / 24);
  return `Cierra en ${dias} ${dias === 1 ? "día" : "días"}`;
}
