import { createContext, useContext } from 'react'
import type { DatosInstitucionales } from '../tipos'

/* ────────────────────────────────────────────────────────────
   La identidad del colegio como estado compartido de los portales.

   El nombre y el logo salen en más de un sitio —el menú lateral
   contraído, la libreta en pantalla y la libreta en PDF— y
   tienen que decir lo mismo en todos. Se piden una vez por
   sesión y viven en un contexto: al cambiarlos desde
   Configuración, `aplicar` los pone al día en el acto, sin
   esperar al aviso del servidor; las demás pestañas se enteran
   por el tema `institucion` del tiempo real.
   ──────────────────────────────────────────────────────────── */

export interface EstadoInstitucion {
  datos: DatosInstitucionales | null
  /**
   * El logo subido, como `data:` URL: sirve igual para un `<img>` que para
   * react-pdf, que no sabe pedir un archivo con la sesión puesta. Nulo si el
   * colegio no subió ninguno o mientras baja.
   */
  logo: string | null
  logoOscuro: string | null
  /** Hay un logo y todavía no llegó: mejor un hueco que el escudo equivocado. */
  bajandoLogo: boolean
  bajandoLogoOscuro: boolean
  cargando: boolean
  refrescando: boolean
  /**
   * Pone el estado al día con lo que respondió el servidor. `logoLocal` es la
   * imagen que se acaba de subir: se usa tal cual y no se vuelve a bajar.
   */
  aplicar: (datos: DatosInstitucionales, logoLocal?: string, logoOscuroLocal?: string) => void
  recargar: () => void
}

export const ContextoInstitucion = createContext<EstadoInstitucion | null>(null)

export function useInstitucion(): EstadoInstitucion {
  const estado = useContext(ContextoInstitucion)
  if (!estado) throw new Error('useInstitucion va dentro de <ProveedorInstitucion>')
  return estado
}

/** El blob como `data:` URL: una cadena que no hay que liberar ni renovar. */
export function comoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader()
    lector.onload = () => resolver(String(lector.result))
    lector.onerror = () => rechazar(lector.error ?? new Error('No se pudo leer la imagen'))
    lector.readAsDataURL(blob)
  })
}
