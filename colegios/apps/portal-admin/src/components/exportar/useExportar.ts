import { useCallback, useState } from 'react'
import { mensajeAmable, recurso } from '@kooaly/api'
import { useInstitucion } from '../../institucion/contexto'
import { nombreArchivo, type Contexto, type Informe } from './modelo'

/* ────────────────────────────────────────────────────────────
   El puente entre un botón y un archivo.

   Arma el contexto que ningún informe trae —el colegio, el logo,
   la hora—, pide el generador del formato elegido y descarga el
   resultado. El archivo se prepara en el navegador y se entrega
   en el acto: no queda guardado en ningún lado.

   Lleva su propio estado: mientras genera, el botón se deshabilita
   y dice «Generando…»; si falla, el motivo queda en `error`.
   ──────────────────────────────────────────────────────────── */

export type Formato = 'excel' | 'pdf' | 'imprimir'

let logoEnMemoria: Promise<string | null> | null = null

/** El logo de Kooaly como `data:`; se pide una vez por sesión. */
export function logoKooaly(): Promise<string | null> {
  logoEnMemoria ??= fetch(new URL(recurso('/boleta/logo-kooaly.png'), window.location.origin))
    .then(r => (r.ok ? r.blob() : null))
    .then(
      blob =>
        blob &&
        new Promise<string>((resolver, rechazar) => {
          const lector = new FileReader()
          lector.onload = () => resolver(String(lector.result))
          lector.onerror = () => rechazar(lector.error)
          lector.readAsDataURL(blob)
        })
    )
    .catch(() => null)
  return logoEnMemoria
}

export function descargarBlob(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  /* Se suelta después y no en el acto: algunos navegadores todavía están
     leyendo el blob cuando `click()` ya volvió. */
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * Imprime un PDF sin abrir otra pestaña: se carga en un marco oculto y se
 * llama al diálogo de impresión del navegador sobre él.
 */
function imprimirBlob(blob: Blob) {
  const url = URL.createObjectURL(blob)
  const marco = document.createElement('iframe')
  marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  marco.src = url
  marco.onload = () => {
    marco.contentWindow?.focus()
    marco.contentWindow?.print()
    /* El diálogo es síncrono en unos navegadores y no en otros: el marco se
       retira con margen, cuando ya no hace falta. */
    setTimeout(() => {
      marco.remove()
      URL.revokeObjectURL(url)
    }, 60_000)
  }
  document.body.appendChild(marco)
}

export function useExportar() {
  const { datos } = useInstitucion()
  const [ocupado, setOcupado] = useState<Formato | null>(null)
  const [error, setError] = useState<string | null>(null)
  const institucion = datos?.nombre ?? 'Kooaly'

  const contexto = useCallback(
    async (): Promise<Contexto> => ({ institucion, logo: await logoKooaly(), generado: new Date() }),
    [institucion]
  )

  /**
   * Genera y entrega el informe. Acepta el informe o una función que lo arma:
   * así un informe que necesita pedir datos —el de un alumno desde la lista—
   * los pide solo cuando se pulsa el botón.
   */
  const exportar = useCallback(
    async (formato: Formato, informe: Informe | (() => Promise<Informe>)) => {
      if (ocupado) return
      setOcupado(formato)
      setError(null)
      try {
        const [armado, ctx] = await Promise.all([
          typeof informe === 'function' ? informe() : Promise.resolve(informe),
          contexto(),
        ])
        const archivo = nombreArchivo(armado.archivo)
        if (formato === 'excel') {
          const { generarExcel } = await import('./excel')
          descargarBlob(await generarExcel(armado, ctx), `${archivo}.xlsx`)
        } else {
          const { generarPdf } = await import('./pdf')
          const blob = await generarPdf(armado, ctx)
          if (formato === 'pdf') descargarBlob(blob, `${archivo}.pdf`)
          else imprimirBlob(blob)
        }
      } catch (problema) {
        setError(
          problema instanceof Error && !('codigo' in problema)
            ? problema.message || 'No se pudo generar el archivo.'
            : mensajeAmable(problema)
        )
      } finally {
        setOcupado(null)
      }
    },
    [ocupado, contexto]
  )

  return { exportar, ocupado, error, limpiarError: () => setError(null), institucion }
}
