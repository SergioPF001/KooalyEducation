/* ────────────────────────────────────────────────────────────
   Lo que comparten el panel y el Worker de credenciales QR.
   Vive aparte para que el Worker no arrastre nada del panel:
   solo tipos y el formato del contenido del código.
   ──────────────────────────────────────────────────────────── */

export interface AlumnoCredencial {
  alumnoId: string
  nombre: string
  codigo: string
  aula: string
}

export type EntradaWorker = {
  tipo: 'generar'
  /** Título del PDF y del pie de cada hoja. */
  titulo: string
  institucion: string
  /** URL absoluta del logo que va al centro del QR. */
  logoUrl: string
  alumnos: AlumnoCredencial[]
  diseno: DisenoCredencialQr
}

export type SalidaWorker =
  | { tipo: 'avance'; hechas: number; total: number }
  | { tipo: 'listo'; bytes: ArrayBuffer }
  | { tipo: 'error'; mensaje: string }

/**
 * Lo que lee la app al escanear.
 *
 * Lleva el identificador interno del alumno y no su código visible: el código
 * se puede reasignar y el identificador no cambia nunca. El prefijo y la
 * versión dejan a la app reconocer una credencial de Kooaly —y rechazar
 * cualquier otro QR— y cambiar el formato más adelante sin romper las
 * credenciales ya impresas.
 */
export function contenidoQr(alumnoId: string): string {
  return `kooaly:asistencia:v1:${alumnoId}`
}
import type { DisenoCredencialQr } from '@kooaly/api'
