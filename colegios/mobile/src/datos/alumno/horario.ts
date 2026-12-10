/**
 * El horario semanal y la asistencia del mes, con las mismas reglas que
 * `apps/portal-alumnos/src/data/horario.ts`.
 *
 * Los bloques van en minutos desde medianoche: admiten horas quebradas
 * (09:45, 11:15…) y el calendario los ubica en proporción a la jornada.
 */

export const diasHorario = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'] as const;
export const diasCortos = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

const hm = (hora: number, minuto = 0) => hora * 60 + minuto;

export const INICIO_JORNADA = hm(7);
export const FIN_JORNADA = hm(21);

export interface Ventana {
  inicio: number;
  fin: number;
  /** Las horas en punto que se rotulan, de `inicio` a `fin`. */
  horas: number[];
}

/**
 * La franja que hace falta para que entren todos los bloques, redondeada a la
 * hora en punto hacia afuera. Nunca de alto cero.
 */
export function ventanaDe(bloques: { inicio: number; fin: number }[]): Ventana {
  const inicio = bloques.length
    ? Math.floor(Math.min(...bloques.map((b) => b.inicio)) / 60) * 60
    : INICIO_JORNADA;
  const crudo = bloques.length
    ? Math.ceil(Math.max(...bloques.map((b) => b.fin)) / 60) * 60
    : FIN_JORNADA;
  const fin = Math.max(crudo, inicio + 60);
  return {
    inicio,
    fin,
    horas: Array.from({ length: (fin - inicio) / 60 }, (_, i) => inicio + i * 60),
  };
}

/** «07:45–13:30»: la franja real que ocupa el horario. */
export function franjaDe(bloques: { inicio: number; fin: number }[]): string {
  if (!bloques.length) return 'sin clases';
  const desde = Math.min(...bloques.map((b) => b.inicio));
  const hasta = Math.max(...bloques.map((b) => b.fin));
  return `${etiquetaHora(desde)}–${etiquetaHora(hasta)}`;
}

/** «Lunes a Viernes», o el día suelto: sale de los bloques. */
export function diasConClase(bloques: { dia: number | null }[]): string {
  const dias = [...new Set(bloques.map((b) => b.dia).filter((d): d is number => d !== null))].sort(
    (a, b) => a - b,
  );
  if (!dias.length) return 'sin días asignados';
  const primero = diasHorario[dias[0] ?? 0] ?? '';
  if (dias.length === 1) return primero;
  return `${primero} a ${diasHorario[dias[dias.length - 1] ?? 0] ?? ''}`;
}

export type ColorBloque = keyof typeof coloresBloque;

/**
 * Tintes translúcidos: transparencias del mismo acento, que sirven igual
 * sobre claro y sobre oscuro. Uno por curso.
 */
export const coloresBloque = {
  blue: { fondo: 'rgba(59,130,246,0.12)', borde: 'rgba(59,130,246,0.20)', acento: '#3B82F6' },
  green: { fondo: 'rgba(34,197,94,0.12)', borde: 'rgba(34,197,94,0.20)', acento: '#22C55E' },
  purple: { fondo: 'rgba(139,92,246,0.12)', borde: 'rgba(139,92,246,0.20)', acento: '#8B5CF6' },
  orange: { fondo: 'rgba(249,115,22,0.12)', borde: 'rgba(249,115,22,0.20)', acento: '#F97316' },
  red: { fondo: 'rgba(239,68,68,0.12)', borde: 'rgba(239,68,68,0.20)', acento: '#EF4444' },
  cyan: { fondo: 'rgba(6,182,212,0.12)', borde: 'rgba(6,182,212,0.20)', acento: '#06B6D4' },
  yellow: { fondo: 'rgba(234,179,8,0.12)', borde: 'rgba(234,179,8,0.20)', acento: '#EAB308' },
  pink: { fondo: 'rgba(236,72,153,0.12)', borde: 'rgba(236,72,153,0.20)', acento: '#EC4899' },
  teal: { fondo: 'rgba(20,184,166,0.12)', borde: 'rgba(20,184,166,0.20)', acento: '#14B8A6' },
};

export type TipoBloque = 'clase' | 'receso' | 'almuerzo';

export interface Bloque {
  id: string;
  titulo: string;
  asignacionId?: string;
  profesor?: string;
  /** El aula donde se dicta: lo que el docente lee donde el alumno ve al profesor. */
  aula?: string;
  /** Día de la semana (0 = lunes); `null` ocupa toda la semana. */
  dia: number | null;
  inicio: number;
  fin: number;
  color?: ColorBloque;
  tipo: TipoBloque;
  modalidad?: 'presencial' | 'virtual';
}

export const diaSemana = (fecha: Date) => (fecha.getDay() + 6) % 7;

export function sumarDias(fecha: Date, dias: number): Date {
  const siguiente = new Date(fecha);
  siguiente.setDate(siguiente.getDate() + dias);
  return siguiente;
}

/** Lunes de la semana de la fecha, a medianoche. */
export function inicioDeSemana(fecha: Date): Date {
  const lunes = sumarDias(fecha, -diaSemana(fecha));
  lunes.setHours(0, 0, 0, 0);
  return lunes;
}

export const fechasDeSemana = (lunes: Date) => diasHorario.map((_, i) => sumarDias(lunes, i));

export const mismoDia = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export const nombreMes = (fecha: Date) => MESES[fecha.getMonth()] ?? '';
export const mesCorto = (fecha: Date) => MESES_CORTOS[fecha.getMonth()] ?? '';

/** «12 – 16 Oct 2026», el rótulo del selector de semana. */
export function etiquetaSemanaCorta(desde: Date, hasta: Date): string {
  const mismoMes = desde.getMonth() === hasta.getMonth();
  return mismoMes
    ? `${desde.getDate()} – ${hasta.getDate()} ${mesCorto(hasta)} ${hasta.getFullYear()}`
    : `${desde.getDate()} ${mesCorto(desde)} – ${hasta.getDate()} ${mesCorto(hasta)} ${hasta.getFullYear()}`;
}

/** «09:45» a partir de los minutos desde medianoche. */
export function etiquetaHora(minutos: number): string {
  const hora = Math.floor(minutos / 60);
  const minuto = minutos % 60;
  return `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;
}

export const minutosDe = (fecha: Date) => fecha.getHours() * 60 + fecha.getMinutes();

/** Horas de clase a la semana, sobre los bloques ya ubicados. */
export function horasSemanales(bloques: Bloque[]): number {
  const minutos = bloques
    .filter((b) => b.tipo === 'clase')
    .reduce((total, b) => total + (b.fin - b.inicio), 0);
  return Math.round(minutos / 60);
}

/** Clases del día, en orden de comienzo. */
export const clasesDelDia = (bloques: Bloque[], dia: number) =>
  bloques.filter((b) => b.tipo === 'clase' && b.dia === dia).sort((a, b) => a.inicio - b.inicio);

/** Las pausas institucionales valen de lunes a viernes: una sola franja. */
export function normalizarPausasSemanales<
  T extends { tipo: TipoBloque; dia: number | null; inicio: number; fin: number },
>(bloques: readonly T[]): T[] {
  const vistas = new Set<string>();
  return bloques.flatMap((bloque) => {
    if (bloque.tipo === 'clase') return [bloque];
    const clave = `${bloque.tipo}:${bloque.inicio}:${bloque.fin}`;
    if (vistas.has(clave)) return [];
    vistas.add(clave);
    return [{ ...bloque, dia: null }];
  });
}
