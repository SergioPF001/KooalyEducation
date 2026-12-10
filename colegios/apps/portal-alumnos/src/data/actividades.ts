/**
 * Formas y reglas de las actividades del alumno.
 *
 * Los datos salen del backend (`useActividades`); acá viven el vocabulario que
 * usa la pantalla y las reglas que no dependen de dónde vengan: cómo se parte
 * una fecha de cierre, cuándo algo está por vencer y en qué orden se lee la
 * lista.
 */

/** Qué es la actividad; se muestra como rótulo en la tarjeta. */
export type ActividadTipo =
  | "Tarea calificada"
  | "Tarea no calificada"
  | "Evaluación";

/**
 * En qué punto está la actividad para este alumno.
 *
 * `Programado`  → publicada, pero todavía no abre.
 * `Por vencer`  → abierta, sin entregar y cierra dentro de poco.
 * `Pendiente`   → abierta y sin entregar, con plazo de sobra.
 * `Sin entregar`→ cerró y no se entregó.
 * `Entregado`   → ya la mandó; espera corrección.
 * `Calificado`  → el docente ya le puso nota.
 */
export type ActividadEstado =
  | "Programado"
  | "Por vencer"
  | "Pendiente"
  | "Sin entregar"
  | "Entregado"
  | "Calificado";

export type Actividad = {
  id: string;
  tipo: ActividadTipo;
  titulo: string;
  curso: string;
  /** Asignación del curso; con ella se arma el enlace a la clase. */
  asignacionId: string;
  /**
   * Fecha y hora de cierre en ISO. Se guarda cruda —y no ya formateada— para
   * poder repartirla en día, mes y hora, que es como la muestra el panel.
   */
  vence: string;
  /** Fecha y hora en que abrió, en ISO; con ella se sabe si es nueva. */
  abre?: string;
  estado: ActividadEstado;
  /**
   * Id del ítem dentro del plan del curso. Es lo que permite abrir la página
   * del curso ya parada en esta tarea y no solo en la portada.
   */
  /** Dirección de la propia actividad dentro de su curso. */
  ruta: string;
  /** La nota, cuando ya está corregida. */
  nota?: number | null;
};

/* ── Urgencia ────────────────────────────────────────────────────── */

/** Horas que faltan para el cierre; negativo si ya pasó. */
export const horasPara = (iso: string, ahora: Date = new Date()) =>
  (new Date(iso).getTime() - ahora.getTime()) / 3_600_000;

/** Ventana en la que una entrega pasa de «pendiente» a «corré». */
export const HORAS_POR_VENCER = 48;

/** Cuánto tiempo después de abrir una tarea se la sigue mostrando como nueva. */
export const HORAS_RECIENTE = 72;

/** Abrió hace poco: dentro de las últimas `HORAS_RECIENTE` horas. */
export const esReciente = (a: Actividad, ahora: Date = new Date()) => {
  if (!a.abre) return false;
  const desde = -horasPara(a.abre, ahora);
  return desde >= 0 && desde <= HORAS_RECIENTE;
};

/**
 * Lo que merece una tarjeta propia en «Mis tareas»: lo que hay que hacer y,
 * además, cierra pronto o acaba de abrir. El resto de lo pendiente sigue en
 * la lista.
 */
export const esDestacada = (a: Actividad, ahora: Date = new Date()) =>
  a.estado === "Por vencer" || (a.estado === "Pendiente" && esReciente(a, ahora));

/** Días que una actividad sin entregar sigue en el panel de inicio tras cerrar. */
export const DIAS_SIN_ENTREGAR_EN_PANEL = 7;

/**
 * El panel «Actividades semanales» deja de recordar lo que cerró sin
 * entregarse hace una semana o más: ya no es de esta semana y solo lo
 * llenaría. En la página de tareas sigue apareciendo en «Sin entregar».
 */
export const sigueEnPanelSemanal = (a: Actividad, ahora: Date = new Date()) =>
  a.estado !== "Sin entregar" ||
  !(-horasPara(a.vence, ahora) >= DIAS_SIN_ENTREGAR_EN_PANEL * 24);

/**
 * Prioridad con la que se lee la lista: primero lo que hay que hacer ya.
 *
 * El orden lo pide el panel de inicio y lo comparte la página de tareas, para
 * que la misma actividad no aparezca en un puesto distinto según la pantalla.
 * Lo ya cerrado va detrás de lo accionable —no se puede hacer nada con ello— y
 * lo entregado, al final: es lo único que no reclama al alumno.
 */
const PRIORIDAD: Record<ActividadEstado, number> = {
  "Por vencer": 0,
  Pendiente: 1,
  Programado: 2,
  "Sin entregar": 3,
  Entregado: 4,
  Calificado: 5,
};

/**
 * Ordena por urgencia y, dentro de cada grupo, por fecha de cierre.
 *
 * Devuelve una copia: ordenar en el sitio mutaría el array que viene de la
 * consulta y React no se enteraría del cambio.
 */
export const porPrioridad = (actividades: Actividad[]): Actividad[] =>
  [...actividades].sort(
    (a, b) =>
      PRIORIDAD[a.estado] - PRIORIDAD[b.estado] || a.vence.localeCompare(b.vence),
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

/** «Cierra en 5 h» / «Cerró hace 2 días», según corresponda. */
export function textoCierre(iso: string, ahora: Date = new Date()): string {
  if (!iso) return "Sin fecha de cierre";
  const faltan = horasPara(iso, ahora);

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
