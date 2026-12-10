/**
 * Horario semanal del alumno y su asistencia del mes (mock; en producción
 * vendría del backend).
 *
 * Los bloques se guardan en minutos desde medianoche, así que admiten horas
 * quebradas (09:45, 11:15…) y duraciones de cualquier largo: el calendario los
 * ubica proporcionalmente sobre la jornada en vez de encajarlos en una rejilla
 * fija de casilleros.
 */

export const diasHorario = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
] as const;

/** Minutos desde medianoche. */
const hm = (hora: number, minuto = 0) => hora * 60 + minuto;

/**
 * La jornada por defecto: la que se usa mientras no hay bloques que medir —el
 * esqueleto de carga, o un horario todavía sin asignar—. Cuando los hay, manda
 * `ventanaDe`.
 */
export const INICIO_JORNADA = hm(7);
export const FIN_JORNADA = hm(21);

/** Horas en punto de la jornada por defecto; las usa el esqueleto de carga. */
export const horasHorario = Array.from(
  { length: (FIN_JORNADA - INICIO_JORNADA) / 60 },
  (_, i) => INICIO_JORNADA + i * 60,
);

/** La franja de horas que el calendario tiene que cubrir. */
export type Ventana = {
  inicio: number
  fin: number
  /** Las horas en punto que se rotulan, de `inicio` a `fin`. */
  horas: number[]
};

/**
 * La ventana que hace falta para que entren todos los bloques.
 *
 * Se mide sobre lo que hay que dibujar en vez de fijarla de 8 a 18. Con una
 * jornada fija, una clase de 7:45 caía en una posición negativa y se pintaba
 * montada sobre la cabecera de la tabla; y una de la tarde se salía por abajo.
 * Ahora la columna de horas arranca en la primera clase que tenga esa persona,
 * sea a las 5 de la mañana o a las 11.
 *
 * Se redondea a la hora en punto hacia afuera, para que ninguna clase quede
 * pegada al borde, y nunca se devuelve una ventana de alto cero: dividir por
 * su duración haría desaparecer todos los bloques.
 */
export function ventanaDe(bloques: { inicio: number; fin: number }[]): Ventana {
  const inicio = bloques.length
    ? Math.floor(Math.min(...bloques.map(b => b.inicio)) / 60) * 60
    : INICIO_JORNADA;
  const crudo = bloques.length
    ? Math.ceil(Math.max(...bloques.map(b => b.fin)) / 60) * 60
    : FIN_JORNADA;
  const fin = Math.max(crudo, inicio + 60);

  return {
    inicio,
    fin,
    horas: Array.from({ length: (fin - inicio) / 60 }, (_, i) => inicio + i * 60),
  };
}


/**
 * La franja real que ocupa un horario: «07:45–13:30».
 *
 * Se mide sobre los bloques y no sobre la jornada por defecto. El pie del
 * calendario decía siempre «08:00–18:00», que era falso para cualquiera cuyo
 * horario no empezara y terminara justo ahí.
 */
export function franjaDe(bloques: { inicio: number; fin: number }[]): string {
  if (!bloques.length) return 'sin clases';
  const desde = Math.min(...bloques.map(b => b.inicio));
  const hasta = Math.max(...bloques.map(b => b.fin));
  return `${etiquetaHora(desde)}–${etiquetaHora(hasta)}`;
}

/**
 * Los días en que esa persona tiene algo: «Lunes a Viernes», o el día suelto.
 *
 * Igual que la franja, sale de los bloques: anunciar «Lunes a Sábado» a quien
 * no dicta los sábados es inventarle una jornada.
 */
export function diasConClase(bloques: { dia: number | null }[]): string {
  const dias = [...new Set(bloques.map(b => b.dia).filter((d): d is number => d !== null))].sort(
    (a, b) => a - b
  );
  if (!dias.length) return 'sin días asignados';
  const primero = diasHorario[dias[0]];
  if (dias.length === 1) return primero ?? '';
  return `${primero} a ${diasHorario[dias[dias.length - 1]]}`;
}

/** Posición vertical de un instante dentro de una ventana, en porcentaje. */
export const posicionEn = (minutos: number, ventana: Ventana) =>
  ((minutos - ventana.inicio) / (ventana.fin - ventana.inicio)) * 100;


export type ColorBloque = keyof typeof coloresBloque;

/**
 * Tintes translúcidos: al ser transparencias del mismo acento funcionan igual
 * sobre superficie clara u oscura, sin necesidad de una paleta por tema. Hay
 * uno por curso, así que en el calendario cada materia se reconoce por color.
 */
export const coloresBloque = {
  blue: {
    fondo: "rgba(59,130,246,.12)",
    borde: "rgba(59,130,246,.20)",
    acento: "#3B82F6",
  },
  green: {
    fondo: "rgba(34,197,94,.12)",
    borde: "rgba(34,197,94,.20)",
    acento: "#22C55E",
  },
  purple: {
    fondo: "rgba(139,92,246,.12)",
    borde: "rgba(139,92,246,.20)",
    acento: "#8B5CF6",
  },
  orange: {
    fondo: "rgba(249,115,22,.12)",
    borde: "rgba(249,115,22,.20)",
    acento: "#F97316",
  },
  red: {
    fondo: "rgba(239,68,68,.12)",
    borde: "rgba(239,68,68,.20)",
    acento: "#EF4444",
  },
  cyan: {
    fondo: "rgba(6,182,212,.12)",
    borde: "rgba(6,182,212,.20)",
    acento: "#06B6D4",
  },
  yellow: {
    fondo: "rgba(234,179,8,.12)",
    borde: "rgba(234,179,8,.20)",
    acento: "#EAB308",
  },
  pink: {
    fondo: "rgba(236,72,153,.12)",
    borde: "rgba(236,72,153,.20)",
    acento: "#EC4899",
  },
  teal: {
    fondo: "rgba(20,184,166,.12)",
    borde: "rgba(20,184,166,.20)",
    acento: "#14B8A6",
  },
};

export type TipoBloque = "clase" | "receso" | "almuerzo";

export type Bloque = {
  id: string;
  titulo: string;
  /** Asignación a la que pertenece; con ella se arma el enlace a la clase. */
  asignacionId?: string;
  profesor?: string;
  /** Día de la semana (0 = lunes); `null` ocupa toda la semana. */
  dia: number | null;
  inicio: number;
  fin: number;
  color?: ColorBloque;
  tipo: TipoBloque;
  modalidad?: 'presencial' | 'virtual';
  /** La clase se está transmitiendo ahora mismo. */
  enVivo?: boolean;
};

export const diaSemana = (fecha: Date) => (fecha.getDay() + 6) % 7;

export function sumarDias(fecha: Date, dias: number) {
  const siguiente = new Date(fecha);
  siguiente.setDate(siguiente.getDate() + dias);
  return siguiente;
}

/** Lunes de la semana a la que pertenece la fecha, a medianoche. */
export function inicioDeSemana(fecha: Date) {
  const lunes = sumarDias(fecha, -diaSemana(fecha));
  lunes.setHours(0, 0, 0, 0);
  return lunes;
}

export const fechasDeSemana = (lunes: Date) =>
  diasHorario.map((_, i) => sumarDias(lunes, i));

export const mismoDia = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

export const nombreMes = (fecha: Date) => MESES[fecha.getMonth()];

/** «18 – 24 de agosto de 2026», y con los dos meses cuando la semana los cruza. */
export function etiquetaSemana(dias: Date[]) {
  const desde = dias[0];
  const hasta = dias[dias.length - 1];
  const izquierda =
    desde.getMonth() === hasta.getMonth() &&
    desde.getFullYear() === hasta.getFullYear()
      ? `${desde.getDate()}`
      : `${desde.getDate()} de ${nombreMes(desde)}`;
  return `${izquierda} – ${hasta.getDate()} de ${nombreMes(hasta)} de ${hasta.getFullYear()}`;
}

/** «09:45» a partir de los minutos desde medianoche. */
export function etiquetaHora(minutos: number) {
  const hora = Math.floor(minutos / 60);
  const minuto = minutos % 60;
  return `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`;
}

/** Lo inverso: «14:00 – 15:30» a los dos instantes en minutos. */
export function franjaEnMinutos(franja: string): [number, number] {
  const horas = franja.match(/\d{1,2}:\d{2}/g) ?? [];
  const aMinutos = (texto: string) => {
    const [h, m] = texto.split(":").map(Number);
    return hm(h, m);
  };
  const inicio = horas[0] ? aMinutos(horas[0]) : INICIO_JORNADA;
  return [inicio, horas[1] ? aMinutos(horas[1]) : inicio + 60];
}



/** Minutos transcurridos del día. */
export const minutosDe = (fecha: Date) =>
  fecha.getHours() * 60 + fecha.getMinutes();

/* ── Consultas del panel lateral ─────────────────────────────────── */

/** Horas de clase a la semana, contadas sobre los bloques ya ubicados. */
export function horasSemanales(bloques: Bloque[]) {
  const minutos = bloques
    .filter((b) => b.tipo === "clase")
    .reduce((total, b) => total + (b.fin - b.inicio), 0);
  return Math.round(minutos / 60);
}

/** Clases del día indicado, en orden de comienzo. */
export const clasesDelDia = (bloques: Bloque[], dia: number) =>
  bloques
    .filter((b) => b.tipo === "clase" && b.dia === dia)
    .sort((a, b) => a.inicio - b.inicio);

export type AsistenciaCurso = {
  slug: string;
  curso: string;
  /** Clases dictadas en lo que va del mes. */
  clases: number;
  presentes: number;
  tardanzas: number;
  faltas: number;
};

/**
 * Totales del mes. Las llegadas tarde cuentan como asistencia —el alumno
 * estuvo en clase—, así que el porcentaje solo descuenta las faltas.
 */
export function resumenAsistencia(cursos: AsistenciaCurso[]) {
  const sumar = (campo: (c: AsistenciaCurso) => number) =>
    cursos.reduce((total, c) => total + campo(c), 0);

  const clases = sumar((c) => c.clases);
  const presentes = sumar((c) => c.presentes);
  const tardanzas = sumar((c) => c.tardanzas);
  const faltas = sumar((c) => c.faltas);

  return {
    clases,
    presentes,
    tardanzas,
    faltas,
    porcentaje:
      clases === 0
        ? null
        : Math.round(((presentes + tardanzas) / clases) * 100),
  };
}
