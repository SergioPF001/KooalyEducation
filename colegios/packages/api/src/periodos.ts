import { useEffect, useSyncExternalStore } from 'react'
import { api } from './endpoints'
import { EVENTO_SINCRONIZACION, type AvisoSincronizacion } from './tiempo-real'
import type { Periodo, TipoPeriodo } from './tipos'

/* ────────────────────────────────────────────────────────────
   Cómo se llama un periodo.

   El colegio elige en Configuración si su año va por bimestres,
   trimestres o semestres, y ese nombre sale en muchas pantallas
   que no tienen por qué pedir el año: el rótulo del temario, el
   selector de notas, la libreta. Un almacén pequeño lo pide una
   vez por pestaña y lo vuelve a pedir cuando llega el aviso
   `institucion` del tiempo real, así todas cambian a la vez.
   ──────────────────────────────────────────────────────────── */

export const ROTULO_PERIODO: Record<TipoPeriodo, { singular: string; plural: string }> = {
  bimestre: { singular: 'Bimestre', plural: 'Bimestres' },
  trimestre: { singular: 'Trimestre', plural: 'Trimestres' },
  semestre: { singular: 'Semestre', plural: 'Semestres' },
}

export const TIPOS_PERIODO = Object.keys(ROTULO_PERIODO) as TipoPeriodo[]

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

/** 3 → «III»: como numera los periodos la libreta. */
export const romano = (numero: number): string => ROMANOS[numero - 1] ?? String(numero)

let tipoActual: TipoPeriodo | null = null
let pidiendo = false
const oyentes = new Set<() => void>()

function pedirTipo(): void {
  if (pidiendo) return
  pidiendo = true
  api
    .anioActivo()
    .then(r => {
      tipoActual = r.anio.tipoPeriodo ?? 'bimestre'
      oyentes.forEach(avisar => avisar())
    })
    /* Sin año todavía no hay nada que rotular: queda «Bimestre». */
    .catch(() => undefined)
    .finally(() => {
      pidiendo = false
    })
}

if (typeof window !== 'undefined') {
  window.addEventListener(EVENTO_SINCRONIZACION, evento => {
    const aviso = (evento as CustomEvent<AvisoSincronizacion>).detail
    if (tipoActual !== null && aviso?.temas.includes('institucion')) pedirTipo()
  })
}

const suscribir = (avisar: () => void) => {
  oyentes.add(avisar)
  return () => oyentes.delete(avisar)
}

/** En qué divide el colegio su año. Mientras no se sabe, bimestres. */
export function useTipoPeriodo(): TipoPeriodo {
  const tipo = useSyncExternalStore(suscribir, () => tipoActual)
  useEffect(() => {
    if (tipoActual === null) pedirTipo()
  }, [])
  return tipo ?? 'bimestre'
}

/** «Bimestre»/«Bimestres», «Trimestre»/«Trimestres»… */
export function useRotuloPeriodo(): { singular: string; plural: string } {
  return ROTULO_PERIODO[useTipoPeriodo()]
}

/**
 * Lo que sale en pantalla de un periodo del temario: «Bimestre 2», o
 * «Trimestre 2» si el colegio va por trimestres.
 */
export function usePeriodoTemario(): (numero: number | string) => string {
  const { singular } = useRotuloPeriodo()
  return numero => `${singular} ${numero}`
}

/**
 * El bimestre vigente: el que contiene la fecha dada (hoy, si no se pasa
 * otra). Si ninguno la contiene —las vacaciones entre dos bimestres, o el
 * año ya terminado—, el último que ya empezó; y antes de que empiece el
 * primero, el primero. Antes caía siempre en el último del año, así que en
 * las vacaciones de julio las notas se abrían en el IV Bimestre.
 *
 * Se extrae acá y no se deja que cada portal lo recalcule a su manera: antes
 * profesores miraba el bimestre en curso y alumnos el último ya cerrado, y
 * mientras hay uno en curso —la mayor parte del año— terminaban mirando
 * periodos distintos.
 *
 * Se compara por fecha (`YYYY-MM-DD`) y no por instante completo, igual que
 * ya lo hacía `usePeriodos()` de profesores: `iniciaEn`/`terminaEn` delimitan
 * días completos, así que comparar la hora exacta dejaría afuera el último
 * día del bimestre según a qué hora del día se mire.
 */
export function periodoVigente(periodos: Periodo[], hoy: Date = new Date()): Periodo | undefined {
  const fecha = hoy.toISOString().slice(0, 10)
  return (
    periodos.find((p) => p.iniciaEn <= fecha && fecha <= p.terminaEn) ??
    [...periodos].reverse().find((p) => p.iniciaEn <= fecha) ??
    periodos[0]
  )
}

/**
 * Avance temporal de la cursada.
 *
 * El calendario del curso termina cuando cierra su último periodo, no cuando
 * termina el año administrativo. Por eso se toman los extremos de los
 * bimestres, trimestres o semestres configurados; si el colegio aún no los
 * configuró, se usa el intervalo del año como respaldo seguro.
 */
export function avanceDelCalendario(
  anio: Pick<import('./tipos').AnioLectivo, 'iniciaEn' | 'terminaEn'> | null | undefined,
  periodos: Pick<Periodo, 'iniciaEn' | 'terminaEn'>[],
  ahora: Date = new Date(),
): { porcentaje: number; finalizado: boolean } {
  const validos = periodos.filter(p => p.iniciaEn && p.terminaEn && p.terminaEn >= p.iniciaEn)
  const inicio = validos.reduce<string | null>(
    (menor, periodo) => (!menor || periodo.iniciaEn < menor ? periodo.iniciaEn : menor),
    null,
  ) ?? anio?.iniciaEn
  const fin = validos.reduce<string | null>(
    (mayor, periodo) => (!mayor || periodo.terminaEn > mayor ? periodo.terminaEn : mayor),
    null,
  ) ?? anio?.terminaEn

  if (!inicio || !fin) return { porcentaje: 0, finalizado: false }

  /* Los periodos son días completos: el último bimestre sigue en curso hasta
     las 23:59:59 locales de su último día, no solo hasta la medianoche. */
  const desde = new Date(`${inicio}T00:00:00`).getTime()
  const hasta = new Date(`${fin}T23:59:59.999`).getTime()
  if (!Number.isFinite(desde) || !Number.isFinite(hasta) || hasta <= desde) {
    return { porcentaje: 0, finalizado: false }
  }

  const porcentaje = Math.min(100, Math.max(0, Math.round(((ahora.getTime() - desde) / (hasta - desde)) * 100)))
  return { porcentaje, finalizado: ahora.getTime() > hasta }
}
