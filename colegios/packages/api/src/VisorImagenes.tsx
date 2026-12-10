import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  LoaderCircle,
  Minus,
  Plus,
  X,
} from 'lucide-react'
import { guardarArchivo, useArchivoLocal } from './archivos'

/* ────────────────────────────────────────────────────────────
   Imágenes de un chat: las miniaturas de la burbuja y el visor
   a pantalla completa que se abre al pulsarlas, al estilo de
   WhatsApp —fondo oscuro, la imagen entera al centro, flechas
   para pasar a la siguiente, zoom y descarga—.

   Sirve para imágenes ya guardadas (`id`, se piden con la sesión
   y se pintan desde un blob) y para las que todavía no subieron
   (`url`, el `blob:` del propio archivo elegido).
   ──────────────────────────────────────────────────────────── */

export interface ImagenVisor {
  /** Id del archivo en el almacén; sin él, se usa `url`. */
  id?: string | null
  /** Una URL ya pintable, como la vista previa local de un adjunto. */
  url?: string | null
  nombre: string
}

/** Los pasos de zoom: de la mitad al triple. */
const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3]

/**
 * El visor a pantalla completa. Se cierra con Esc, con la ✕ o pulsando el
 * fondo; las flechas del teclado pasan de imagen y `+`/`-` acercan.
 */
export function VisorImagenes({
  imagenes,
  inicial = 0,
  onCerrar,
}: {
  imagenes: ImagenVisor[]
  inicial?: number
  onCerrar: () => void
}) {
  const [indice, setIndice] = useState(() => Math.min(Math.max(inicial, 0), imagenes.length - 1))
  const [zoom, setZoom] = useState(1)
  const cerrarRef = useRef<HTMLButtonElement>(null)
  const n = imagenes.length
  const actual = imagenes[indice]

  const ir = useCallback(
    (paso: number) => {
      if (n < 2) return
      setIndice(i => (i + paso + n) % n)
      setZoom(1)
    },
    [n]
  )
  const acercar = useCallback((paso: 1 | -1) => {
    setZoom(z => {
      const i = ZOOMS.indexOf(z)
      return ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, i + paso))] ?? z
    })
  }, [])

  useEffect(() => {
    cerrarRef.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        /* Que no cierre también un diálogo que haya debajo. */
        e.stopImmediatePropagation()
        onCerrar()
      } else if (e.key === 'ArrowRight') ir(1)
      else if (e.key === 'ArrowLeft') ir(-1)
      else if (e.key === '+' || e.key === '=') acercar(1)
      else if (e.key === '-') acercar(-1)
    }
    window.addEventListener('keydown', tecla, true)
    return () => window.removeEventListener('keydown', tecla, true)
  }, [onCerrar, ir, acercar])

  if (!actual) return null

  const boton =
    'flex h-10 w-10 items-center justify-center rounded-full text-white/85 outline-none transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/70'

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Imagen: ${actual.nombre}`}
      className="fixed inset-0 z-[200] flex flex-col bg-black/90 backdrop-blur-sm"
    >
      {/* Barra superior: qué se mira, descargar y cerrar */}
      <div className="flex shrink-0 items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{actual.nombre}</p>
          {n > 1 && (
            <p className="text-xs text-white/60">
              {indice + 1} de {n}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void descargar(actual)}
          aria-label="Descargar imagen"
          title="Descargar"
          className={boton}
        >
          <Download size={20} strokeWidth={1.75} />
        </button>
        <button
          ref={cerrarRef}
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar"
          title="Cerrar (Esc)"
          className={boton}
        >
          <X size={22} strokeWidth={1.75} />
        </button>
      </div>

      {/* La imagen: pulsar el fondo cierra; con zoom, se recorre arrastrando
          las barras o con la rueda. */}
      <div
        className="relative flex min-h-0 flex-1 overflow-auto"
        onClick={e => {
          if (e.target === e.currentTarget) onCerrar()
        }}
      >
        <ImagenGrande key={indice} imagen={actual} zoom={zoom} onAlternarZoom={() => setZoom(z => (z === 1 ? 2 : 1))} onFondo={onCerrar} />

        {n > 1 && (
          <>
            <button
              type="button"
              onClick={() => ir(-1)}
              aria-label="Imagen anterior"
              className={`fixed left-3 top-1/2 -translate-y-1/2 bg-black/40 ${boton}`}
            >
              <ChevronLeft size={24} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => ir(1)}
              aria-label="Imagen siguiente"
              className={`fixed right-3 top-1/2 -translate-y-1/2 bg-black/40 ${boton}`}
            >
              <ChevronRight size={24} strokeWidth={1.75} />
            </button>
          </>
        )}
      </div>

      {/* Zoom */}
      <div className="flex shrink-0 justify-center py-3">
        <div className="flex items-center gap-1 rounded-full bg-white/10 px-1.5 py-1 text-white">
          <button
            type="button"
            onClick={() => acercar(-1)}
            disabled={zoom === ZOOMS[0]}
            aria-label="Alejar"
            className={`${boton} h-8 w-8 disabled:opacity-40`}
          >
            <Minus size={16} strokeWidth={2} />
          </button>
          <span className="w-12 text-center text-sm tabular-nums">{Math.round(zoom * 100)} %</span>
          <button
            type="button"
            onClick={() => acercar(1)}
            disabled={zoom === ZOOMS[ZOOMS.length - 1]}
            aria-label="Acercar"
            className={`${boton} h-8 w-8 disabled:opacity-40`}
          >
            <Plus size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

/**
 * La imagen en grande. Al 100 % entra entera en la pantalla; con zoom crece
 * su tamaño real —no un `scale`—, así el contenedor deja recorrerla.
 */
function ImagenGrande({
  imagen,
  zoom,
  onAlternarZoom,
  onFondo,
}: {
  imagen: ImagenVisor
  zoom: number
  onAlternarZoom: () => void
  onFondo: () => void
}) {
  const remota = useArchivoLocal(imagen.url ? null : (imagen.id ?? null))
  const url = imagen.url ?? remota
  const [ajuste, setAjuste] = useState<{ ancho: number; alto: number } | null>(null)

  if (!url) {
    return (
      <div className="m-auto" onClick={onFondo}>
        <LoaderCircle size={28} strokeWidth={2} className="animate-spin text-white/70" />
      </div>
    )
  }

  return (
    <img
      src={url}
      alt={imagen.nombre}
      draggable={false}
      onDoubleClick={onAlternarZoom}
      onLoad={e => {
        /* Lo que mide entera en la pantalla, sin agrandar las chicas. */
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget
        const escala = Math.min(1, (window.innerWidth * 0.92) / w, (window.innerHeight - 140) / h)
        setAjuste({ ancho: w * escala, alto: h * escala })
      }}
      className="m-auto block max-w-none select-none rounded-sm"
      style={
        ajuste
          ? { width: ajuste.ancho * zoom, height: ajuste.alto * zoom }
          : { maxWidth: '92vw', maxHeight: 'calc(100vh - 140px)' }
      }
    />
  )
}

async function descargar(imagen: ImagenVisor) {
  if (imagen.id) return guardarArchivo(imagen.id, imagen.nombre)
  if (!imagen.url) return
  const enlace = document.createElement('a')
  enlace.href = imagen.url
  enlace.download = imagen.nombre
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
}

/**
 * Las imágenes de un mensaje, en miniatura. Una sola va grande; varias, en
 * una grilla de dos columnas con hasta cuatro a la vista y un «+N» en la
 * última, como en WhatsApp. Pulsar cualquiera abre el visor en esa.
 */
export function ImagenesDelMensaje({
  imagenes,
  className = '',
}: {
  imagenes: ImagenVisor[]
  /** Marco de cada miniatura: el fondo y la sombra los pone cada portal. */
  className?: string
}) {
  const [abierta, setAbierta] = useState<number | null>(null)
  if (imagenes.length === 0) return null

  const visibles = imagenes.slice(0, 4)
  const sobran = imagenes.length - visibles.length
  const varias = imagenes.length > 1

  return (
    <>
      <div className={varias ? 'grid w-[260px] max-w-full grid-cols-2 gap-1' : 'w-[260px] max-w-full'}>
        {visibles.map((imagen, i) => (
          <Miniatura
            key={imagen.id ?? imagen.url ?? i}
            imagen={imagen}
            cuadrada={varias}
            mas={i === visibles.length - 1 && sobran > 0 ? sobran : 0}
            className={className}
            onAbrir={() => setAbierta(i)}
          />
        ))}
      </div>
      {abierta !== null && (
        <VisorImagenes imagenes={imagenes} inicial={abierta} onCerrar={() => setAbierta(null)} />
      )}
    </>
  )
}

function Miniatura({
  imagen,
  cuadrada,
  mas,
  className,
  onAbrir,
}: {
  imagen: ImagenVisor
  cuadrada: boolean
  mas: number
  className: string
  onAbrir: () => void
}) {
  const remota = useArchivoLocal(imagen.url ? null : (imagen.id ?? null))
  const url = imagen.url ?? remota

  return (
    <button
      type="button"
      onClick={onAbrir}
      title={`Ver ${imagen.nombre}`}
      aria-label={`Ver ${imagen.nombre}`}
      className={`relative block w-full overflow-hidden rounded-xl outline-none transition-[filter] hover:brightness-95 focus-visible:ring-2 focus-visible:ring-primary ${
        cuadrada ? 'aspect-square' : ''
      } ${className}`}
    >
      {url ? (
        <img
          src={url}
          alt={imagen.nombre}
          draggable={false}
          className={`w-full object-cover ${cuadrada ? 'h-full' : 'max-h-64'}`}
        />
      ) : (
        <span className={`flex w-full items-center justify-center ${cuadrada ? 'h-full' : 'h-36'}`}>
          <LoaderCircle size={18} strokeWidth={2} className="animate-spin text-on-surface-variant" />
        </span>
      )}
      {mas > 0 && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-xl font-semibold text-white">
          +{mas}
        </span>
      )}
    </button>
  )
}
