import { useEffect } from 'react'
import { descargarArchivo } from './archivos'
import { useInstitucion } from './institucion/contexto'

/* ────────────────────────────────────────────────────────────
   El ícono de la pestaña es el logo del colegio, el que se
   configura en el panel de administración.

   El logo es un archivo privado: hace falta la sesión para
   bajarlo. Por eso, una vez bajado, se guarda achicado (64 px,
   unos pocos KB) en el navegador de cada portal, y se pone al
   arrancar —incluso en la pantalla de acceso, todavía sin
   sesión—. Con la sesión se compara con el logo vigente: si
   cambió, se baja otra vez; si el colegio no tiene logo, vuelve
   el ícono de Kooaly.
   ──────────────────────────────────────────────────────────── */

const CLAVE = 'kooaly:favicon'
const LADO = 64

interface FaviconGuardado {
  logoArchivoId: string
  dataUrl: string
}

function leerGuardado(): FaviconGuardado | null {
  try {
    const crudo = window.localStorage.getItem(CLAVE)
    const datos = crudo ? (JSON.parse(crudo) as Partial<FaviconGuardado>) : null
    if (
      typeof datos?.logoArchivoId === 'string' &&
      typeof datos.dataUrl === 'string' &&
      datos.dataUrl.startsWith('data:image/')
    ) {
      return { logoArchivoId: datos.logoArchivoId, dataUrl: datos.dataUrl }
    }
  } catch {
    /* Sin acceso o con datos rotos: queda el ícono de Kooaly. */
  }
  return null
}

function guardar(valor: FaviconGuardado | null) {
  try {
    if (valor) window.localStorage.setItem(CLAVE, JSON.stringify(valor))
    else window.localStorage.removeItem(CLAVE)
  } catch {
    /* Modo privado o sin espacio: el ícono se pone igual, solo no se recuerda. */
  }
}

/** Pone un ícono en la pestaña; sin URL, vuelve el de Kooaly del `index.html`. */
function aplicar(dataUrl: string | null) {
  const enlace = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!enlace) return
  if (enlace.dataset.original === undefined) {
    enlace.dataset.original = enlace.getAttribute('href') ?? ''
    enlace.dataset.tipoOriginal = enlace.getAttribute('type') ?? ''
  }
  if (dataUrl) {
    enlace.type = 'image/png'
    enlace.href = dataUrl
  } else {
    enlace.type = enlace.dataset.tipoOriginal ?? ''
    enlace.href = enlace.dataset.original ?? '/favicon.png'
  }
}

/** El logo en un cuadrado de 64 px, centrado y sin deformar, como PNG. */
async function achicar(blob: Blob): Promise<string> {
  const url = URL.createObjectURL(blob)
  try {
    const imagen = new Image()
    imagen.src = url
    await imagen.decode()
    const lienzo = document.createElement('canvas')
    lienzo.width = LADO
    lienzo.height = LADO
    const ctx = lienzo.getContext('2d')
    if (!ctx) throw new Error('Sin lienzo')
    const escala = Math.min(LADO / imagen.naturalWidth, LADO / imagen.naturalHeight)
    const ancho = imagen.naturalWidth * escala
    const alto = imagen.naturalHeight * escala
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(imagen, (LADO - ancho) / 2, (LADO - alto) / 2, ancho, alto)
    return lienzo.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Pone el logo guardado apenas arranca el portal, antes de tener sesión.
 * Cada portal lo llama en su `main.tsx`.
 */
export function aplicarFaviconGuardado() {
  aplicar(leerGuardado()?.dataUrl ?? null)
}

/**
 * Con la sesión ya abierta, mantiene el ícono al día con el logo vigente del
 * colegio. Se entera de los cambios en tiempo real: si administración sube
 * otro logo, la pestaña lo muestra sin recargar. No pinta nada.
 */
export function FaviconInstitucional() {
  const consulta = useInstitucion()
  const listo = !consulta.cargando && consulta.datos !== null
  const logoArchivoId = consulta.datos?.logoArchivoId ?? null

  useEffect(() => {
    if (!listo) return
    if (!logoArchivoId) {
      guardar(null)
      aplicar(null)
      return
    }
    const guardado = leerGuardado()
    if (guardado?.logoArchivoId === logoArchivoId) {
      aplicar(guardado.dataUrl)
      return
    }
    let vigente = true
    descargarArchivo(logoArchivoId)
      .then(achicar)
      .then(dataUrl => {
        if (!vigente) return
        guardar({ logoArchivoId, dataUrl })
        aplicar(dataUrl)
      })
      .catch(() => {
        /* Si no se puede bajar, queda el ícono que estaba. */
      })
    return () => {
      vigente = false
    }
  }, [listo, logoArchivoId])

  return null
}
