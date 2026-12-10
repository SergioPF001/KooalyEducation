import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { useArchivoLocal } from '../archivos'
import { useConsulta } from '../consulta'
import { api } from '../endpoints'
import { Esqueleto } from '../Esqueleto'
import { abrirNexa } from '../nexa/estado'
import type { AnuncioVigente } from '../tipos'

/* ────────────────────────────────────────────────────────────
   La cartelera: los anuncios del colegio arriba del inicio del
   alumno, del docente y del apoderado. Son los mismos para los
   tres. Cada quien
   puede cerrar un anuncio con la ✕ y deja de verlo en ese
   navegador; administración lo quita para todos, o caduca solo.

   Dos diseños:
    · tarjeta: imagen (o GIF), título, texto y botón, cada pieza
      donde la ubique el colegio, sobre el fondo de la página con
      un difuminado de color —tono, intensidad, alcance, suavidad
      y foco también a su gusto—.
    · solo imagen: el cartel entero es la imagen, y si tiene
      enlace, pulsarla lo abre.

   Uno solo es una tarjeta; varios, un carrusel que avanza solo,
   se desliza con el dedo o el mouse y lleva debajo los puntos de
   posición —el actual, una píldora—.
   ──────────────────────────────────────────────────────────── */

/** Cuánto se queda cada anuncio antes de pasar al siguiente. */
const INTERVALO_MS = 7000

/** Cuánto hay que arrastrar para que cuente como deslizar y no como clic. */
const UMBRAL_PX = 50

/**
 * Todas las piezas del carrusel miden lo mismo: no salta al pasar. Alcanza
 * para el título, dos líneas de descripción y el botón debajo, sin aire de
 * sobra arriba.
 */
const ALTO = 'h-[136px]'
const ALTO_PX = 136

const esExterno = (enlace: string) => /^https?:\/\//.test(enlace)

/**
 * El enlace reservado para abrir el chat de Nexa: un anuncio con este enlace
 * no navega, despliega el chat al lado del rail. Empieza con «/» como las
 * rutas del portal, así el servidor lo acepta sin una regla aparte.
 */
export const ENLACE_NEXA = '/nexa'

/**
 * Conserva el hueco de la imagen del anuncio mientras el navegador la decodifica.
 *
 * Los anuncios llegan antes que sus archivos, especialmente con conexiones
 * lentas. El esqueleto ocupa exactamente el mismo rectángulo y desaparece con
 * una transición corta cuando la imagen termina de cargar, sin mover el texto
 * ni el carrusel. Si el archivo ya no existe, volvemos al fondo propio de la
 * tarjeta en lugar de dejar el esqueleto latiendo indefinidamente.
 */
function ImagenDeAnuncio({
  src,
  alt,
  className,
}: {
  src: string
  alt: string
  className: string
}) {
  const [cargadaPara, setCargadaPara] = useState<string | null>(null)
  const [fallidaPara, setFallidaPara] = useState<string | null>(null)
  const cargada = cargadaPara === src
  const fallida = fallidaPara === src

  if (fallida) return null

  return (
    <>
      {!cargada && <Esqueleto className={className} />}
      <img
        src={src}
        alt={alt}
        draggable={false}
        onLoad={() => setCargadaPara(src)}
        onError={() => setFallidaPara(src)}
        className={`${className} transition-opacity duration-200 motion-reduce:transition-none ${
          cargada ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </>
  )
}

/**
 * Un enlace del anuncio: otra pestaña si es de afuera, navegación si es del
 * portal, y el chat de Nexa si es `ENLACE_NEXA`.
 */
function Enlace({
  enlace,
  className,
  etiqueta,
  style,
  ref,
  children,
}: {
  enlace: string
  className: string
  etiqueta?: string
  style?: CSSProperties
  ref?: Ref<HTMLElement>
  children: ReactNode
}) {
  if (enlace === ENLACE_NEXA) {
    return (
      <button
        ref={ref as Ref<HTMLButtonElement>}
        type="button"
        onClick={abrirNexa}
        aria-label={etiqueta}
        draggable={false}
        className={className}
        style={style}
      >
        {children}
      </button>
    )
  }
  return esExterno(enlace) ? (
    <a
      ref={ref as Ref<HTMLAnchorElement>}
      href={enlace}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={etiqueta}
      draggable={false}
      className={className}
      style={style}
    >
      {children}
    </a>
  ) : (
    <Link
      ref={ref as Ref<HTMLAnchorElement>}
      to={enlace}
      aria-label={etiqueta}
      draggable={false}
      className={className}
      style={style}
    >
      {children}
    </Link>
  )
}

/** Las piezas que se ubican por separado dentro de la tarjeta. */
export type PiezaAnuncio = 'imagen' | 'texto' | 'boton'

/**
 * Solo en el editor del panel: las piezas de la tarjeta se arrastran con el
 * puntero. `elegida` es la que se lleva a donde se haga clic en un hueco.
 */
export interface EdicionTarjeta {
  elegida: PiezaAnuncio
  onElegir: (pieza: PiezaAnuncio) => void
  onMover: (pieza: PiezaAnuncio, x: number, y: number) => void
}

/** Un anuncio en cualquiera de sus diseños. */
export function TarjetaAnuncio({
  anuncio,
  imagenLocal,
  onMoverBoton,
  edicion,
  onCerrar,
}: {
  anuncio: AnuncioVigente
  /** Una imagen todavía sin subir —la vista previa del formulario—. */
  imagenLocal?: string | null
  /**
   * Solo en el editor del panel: el botón del cartel de solo imagen se puede
   * arrastrar, y esto recibe su posición nueva (0–100 en cada eje).
   */
  onMoverBoton?: (x: number, y: number) => void
  /** Solo en el editor del panel: las piezas de la tarjeta se arrastran. */
  edicion?: EdicionTarjeta
  /** Con esto el anuncio lleva su ✕ para dejar de verlo. */
  onCerrar?: () => void
}) {
  const remota = useArchivoLocal(imagenLocal ? null : anuncio.imagenArchivoId)
  const imagen = imagenLocal ?? remota

  /* ── Solo imagen ── */
  if (anuncio.diseno === 'imagen') {
    return (
      <CartelDeImagen
        anuncio={anuncio}
        imagen={imagen}
        onMoverBoton={onMoverBoton}
        onCerrar={onCerrar}
      />
    )
  }

  return <TarjetaLibre anuncio={anuncio} imagen={imagen} edicion={edicion} onCerrar={onCerrar} />
}

/* Margen de las piezas con los bordes del anuncio, en píxeles. */
const MARGEN_X = 20
const MARGEN_Y = 16

/**
 * Dónde cae una pieza. `x` e `y` van de 0 a 100: 0 la pega al margen
 * izquierdo (o superior) y 100 al derecho (o inferior). Se calcula sobre el
 * espacio que queda descontando la propia pieza —por eso el `translate`—, así
 * nunca se sale del anuncio, sea cual sea el ancho de la pantalla.
 */
function ubicar(x: number, y: number): CSSProperties {
  return {
    left: `calc(${MARGEN_X}px + (100% - ${MARGEN_X * 2}px) * ${x / 100})`,
    top: `calc(${MARGEN_Y}px + (100% - ${MARGEN_Y * 2}px) * ${y / 100})`,
    transform: `translate(-${x}%, -${y}%)`,
  }
}

/* Lo que se aparta de la imagen la pieza que va a su derecha, y lo que se
   deja libre a la derecha para la ✕. */
const SEPARACION = 16
const RESERVA_CIERRE = 28

/* El botón del anuncio mide 32 px (`h-8`) y, en columna, va a esta distancia
   del texto. */
const ALTO_BOTON = 32
const ESPACIO_BOTON = 12

/* Al pasar el puntero el botón se oscurece —el azul con un poco de negro—, en
   los dos temas. El tono de omisión del sistema lo aclara en el oscuro. */
const BOTON_AL_PASAR = 'hover:bg-[color-mix(in_srgb,var(--color-action)_85%,black)]'

/**
 * Como `ubicar`, para una pieza que va a la derecha de la imagen: nunca
 * empieza antes de `borde`, el canto derecho de la imagen más la separación.
 * Las posiciones son proporcionales al ancho y la imagen no —se mide por el
 * alto—, así que sin este tope el texto se metía debajo de la imagen en una
 * pantalla angosta y se alejaba de ella en una ancha. `ancho` es el de la
 * propia pieza (en px o en %): se descuenta del espacio libre en lugar de
 * correrla con `translate`, que movería también el tope.
 */
function ubicarJunto(x: number, y: number, ancho: string, borde: string): CSSProperties {
  return {
    left: `max(calc(${MARGEN_X}px + (100% - ${MARGEN_X * 2}px - ${ancho}) * ${x / 100}), ${borde})`,
    top: `calc(${MARGEN_Y}px + (100% - ${MARGEN_Y * 2}px) * ${y / 100})`,
    transform: `translateY(-${y}%)`,
  }
}

/**
 * Sigue al puntero y traduce su posición a 0–100 sobre el espacio libre del
 * anuncio para esa pieza. Agarrada de la propia pieza, se arrastra sin que
 * salte; desde un hueco, la pieza se centra en el punto y sigue al puntero.
 */
function seguirPuntero(
  e: PointerEvent,
  marco: HTMLElement,
  pieza: HTMLElement,
  desdeLaPieza: boolean,
  onMover: (x: number, y: number) => void
) {
  e.preventDefault()
  e.stopPropagation()
  const cartel = marco.getBoundingClientRect()
  const caja = pieza.getBoundingClientRect()
  const agarre = desdeLaPieza
    ? { x: e.clientX - caja.left, y: e.clientY - caja.top }
    : { x: caja.width / 2, y: caja.height / 2 }
  const libreX = cartel.width - caja.width - MARGEN_X * 2
  const libreY = cartel.height - caja.height - MARGEN_Y * 2
  const mover = (ev: { clientX: number; clientY: number }) => {
    const x = ((ev.clientX - agarre.x - cartel.left - MARGEN_X) / Math.max(libreX, 1)) * 100
    const y = ((ev.clientY - agarre.y - cartel.top - MARGEN_Y) / Math.max(libreY, 1)) * 100
    onMover(Math.round(Math.min(100, Math.max(0, x))), Math.round(Math.min(100, Math.max(0, y))))
  }
  /* Un clic en un hueco ya la lleva ahí, sin esperar a que se mueva. */
  if (!desdeLaPieza) mover(e)
  const soltar = () => {
    window.removeEventListener('pointermove', mover)
    window.removeEventListener('pointerup', soltar)
  }
  window.addEventListener('pointermove', mover)
  window.addEventListener('pointerup', soltar)
}

/** El azul del proyecto en cada tema: el difuminado de omisión. */
const AZUL_CLARO = '#2d6ef0'
const AZUL_OSCURO = '#5c8ff5'

/**
 * El difuminado de la tarjeta como `radial-gradient`. El color se mantiene
 * firme hasta donde lo deja la suavidad y de ahí se funde hasta el alcance.
 * El alto de la elipse acompaña al ancho: el anuncio es apaisado, y así la
 * mancha se ve redonda y no como una franja.
 */
function difuminado(a: AnuncioVigente, color: string, factor: number): string {
  const n = Number.parseInt(color.slice(1), 16)
  const alfa = ((a.fondoIntensidad / 100) * factor).toFixed(3)
  const tono = `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${alfa})`
  const firme = 100 - a.fondoSuavidad
  return `radial-gradient(ellipse ${a.fondoAlcance}% ${a.fondoAlcance * 2.25}% at ${a.fondoX}% ${a.fondoY}%, ${tono} 0%, ${tono} ${firme}%, transparent 100%)`
}

/** La ✕ del anuncio. Sobre una foto lleva un fondo para leerse. */
function BotonCerrar({ onCerrar, sobreImagen }: { onCerrar: () => void; sobreImagen?: boolean }) {
  return (
    <button
      type="button"
      onClick={onCerrar}
      onPointerDown={e => e.stopPropagation()}
      aria-label="Cerrar anuncio"
      title="Cerrar anuncio"
      className={`absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary ${
        sobreImagen ? 'bg-surface/80 backdrop-blur-sm' : ''
      }`}
    >
      <X size={16} strokeWidth={2} />
    </button>
  )
}

/**
 * La tarjeta: el fondo de la página con un difuminado de color a la derecha,
 * y la imagen, el texto y el botón cada uno donde lo ubicó el colegio.
 */
function TarjetaLibre({
  anuncio,
  imagen,
  edicion,
  onCerrar,
}: {
  anuncio: AnuncioVigente
  imagen: string | null
  edicion?: EdicionTarjeta
  onCerrar?: () => void
}) {
  const marcoRef = useRef<HTMLElement>(null)
  const textoRef = useRef<HTMLDivElement>(null)
  const botonRef = useRef<HTMLElement>(null)
  const piezas = {
    imagen: useRef<HTMLDivElement>(null),
    texto: textoRef,
    boton: botonRef,
  }
  const [cargadaPara, setCargadaPara] = useState<string | null>(null)
  const conBoton = Boolean(anuncio.textoBoton && anuncio.enlace)
  const enEdicion = Boolean(edicion)

  /* Hasta dónde llega la imagen sale de su alto en el anuncio y de su
     proporción, que se conoce al cargarla. El ancho del botón y el alto del
     texto se miden. */
  const [proporcion, setProporcion] = useState(1)
  const [anchoBoton, setAnchoBoton] = useState(0)
  const [altoTexto, setAltoTexto] = useState(0)
  useLayoutEffect(() => {
    const nodo = textoRef.current
    if (!nodo) return
    const medir = () => setAltoTexto(nodo.offsetHeight)
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(nodo)
    return () => observador.disconnect()
  }, [])
  useLayoutEffect(() => {
    const nodo = botonRef.current
    if (!nodo) return
    const medir = () => setAnchoBoton(nodo.offsetWidth)
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(nodo)
    return () => observador.disconnect()
  }, [conBoton, enEdicion])

  const anchoImagen = (((ALTO_PX - MARGEN_Y * 2) * anuncio.imagenTam) / 100) * proporcion
  const bordeImagen = `calc(${MARGEN_X}px + (100% - ${MARGEN_X * 2}px - ${anchoImagen}px) * ${
    anuncio.imagenX / 100
  } + ${anchoImagen + SEPARACION}px)`
  /* Lo que el colegio puso a la derecha de la imagen —o tan a la izquierda
     como ella— arranca después de la imagen. Lo que puso más a la izquierda
     queda libre: puede ir encima a propósito. */
  const junto = (x: number) => Boolean(imagen) && anuncio.imagenX <= x

  const estiloTexto: CSSProperties = junto(anuncio.textoX)
    ? (() => {
        const lugar = ubicarJunto(
          anuncio.textoX,
          anuncio.textoY,
          `${anuncio.textoAncho}%`,
          bordeImagen
        )
        /* Corrido por el tope, el texto se angosta para no pasar del margen
           ni meterse debajo de la ✕. */
        const reserva = MARGEN_X + (onCerrar ? RESERVA_CIERRE : 0)
        return {
          ...lugar,
          width: `min(${anuncio.textoAncho}%, calc(100% - ${lugar.left} - ${reserva}px))`,
        }
      })()
    : { ...ubicar(anuncio.textoX, anuncio.textoY), width: `${anuncio.textoAncho}%` }
  const estiloBoton = junto(anuncio.botonX)
    ? ubicarJunto(anuncio.botonX, anuncio.botonY, `${anchoBoton}px`, bordeImagen)
    : ubicar(anuncio.botonX, anuncio.botonY)

  /* Texto y botón a la derecha de la imagen, el botón debajo: van en columna.
     El botón sigue a la descripción a una distancia fija —sea de una línea o
     de dos— y el bloque entero se ubica con la altura del texto. Sin esto el
     botón quedaba anclado abajo y, con una sola línea, muy lejos del texto. */
  const enColumna =
    conBoton &&
    altoTexto > 0 &&
    junto(anuncio.textoX) &&
    junto(anuncio.botonX) &&
    anuncio.botonY >= anuncio.textoY
  if (enColumna) {
    const bloque = altoTexto + ESPACIO_BOTON + ALTO_BOTON
    const arriba = MARGEN_Y + ((ALTO_PX - MARGEN_Y * 2 - bloque) * anuncio.textoY) / 100
    estiloTexto.top = `${arriba}px`
    estiloTexto.transform = 'none'
    estiloBoton.top = `${arriba + altoTexto + ESPACIO_BOTON}px`
    estiloBoton.transform = 'none'
  }

  const presionar = (e: PointerEvent) => {
    if (!edicion || !marcoRef.current || e.button !== 0) return
    const tocada = (Object.keys(piezas) as PiezaAnuncio[]).find(p =>
      piezas[p].current?.contains(e.target as Node)
    )
    const pieza = tocada ?? edicion.elegida
    const nodo = piezas[pieza].current
    if (!nodo) return
    if (tocada) edicion.onElegir(tocada)
    seguirPuntero(e, marcoRef.current, nodo, Boolean(tocada), (x, y) =>
      edicion.onMover(pieza, x, y)
    )
  }

  /** En el editor, la pieza elegida lleva un contorno punteado. */
  const marca = (pieza: PiezaAnuncio) =>
    edicion
      ? `cursor-grab active:cursor-grabbing ${
          edicion.elegida === pieza
            ? 'outline-2 outline-offset-4 outline-dashed outline-primary/70 rounded-md'
            : ''
        }`
      : ''

  /* Sin sombra: solo el cambio de tono al pasar el puntero. En el editor no
     lleva `outline-none`, que taparía el contorno de pieza elegida. */
  const clasesBoton = `absolute inline-flex h-8 items-center whitespace-nowrap rounded-[7px] bg-action px-4 text-[13px] font-semibold text-on-action transition-colors ${BOTON_AL_PASAR} ${
    edicion ? marca('boton') : 'outline-none focus-visible:ring-2 focus-visible:ring-primary'
  }`

  return (
    <article
      ref={marcoRef}
      onPointerDown={edicion ? presionar : undefined}
      className={`relative ${ALTO} overflow-hidden rounded-2xl bg-surface shadow-sm dark:bg-surface-container-low ${
        edicion ? 'cursor-crosshair touch-none select-none' : ''
      }`}
    >
      {/* El difuminado de color, como lo armó el colegio: una capa por tema,
          porque sobre el fondo oscuro el mismo color pide menos opacidad. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 dark:hidden"
        style={{ background: difuminado(anuncio, anuncio.fondoColor ?? AZUL_CLARO, 1) }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden dark:block"
        style={{ background: difuminado(anuncio, anuncio.fondoColor ?? AZUL_OSCURO, 0.8) }}
      />

      {imagen && (
        <div
          ref={piezas.imagen}
          className={`absolute ${marca('imagen')}`}
          style={{
            ...ubicar(anuncio.imagenX, anuncio.imagenY),
            height: `calc((100% - ${MARGEN_Y * 2}px) * ${anuncio.imagenTam / 100})`,
            maxWidth: `calc(100% - ${MARGEN_X * 2}px)`,
          }}
        >
          {cargadaPara !== imagen && (
            <Esqueleto className="absolute inset-0 aspect-square h-full rounded-xl" />
          )}
          <img
            src={imagen}
            alt=""
            draggable={false}
            onLoad={e => {
              setCargadaPara(imagen)
              const { naturalWidth, naturalHeight } = e.currentTarget
              if (naturalWidth && naturalHeight) setProporcion(naturalWidth / naturalHeight)
            }}
            className={`h-full w-auto max-w-full object-contain transition-opacity duration-200 motion-reduce:transition-none ${
              cargadaPara === imagen ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      )}

      <div
        ref={piezas.texto}
        className={`absolute flex flex-col gap-1 ${marca('texto')}`}
        style={estiloTexto}
      >
        <h3 className="line-clamp-1 text-[17px] font-bold leading-[22px] text-on-surface">
          {anuncio.titulo}
        </h3>
        {anuncio.descripcion && (
          <p className="line-clamp-2 text-[13px] font-medium leading-5 text-on-surface-variant">
            {anuncio.descripcion}
          </p>
        )}
      </div>

      {conBoton &&
        (edicion ? (
          <span
            ref={botonRef}
            role="button"
            tabIndex={-1}
            aria-label="Arrastrá el botón para ubicarlo"
            className={clasesBoton}
            style={estiloBoton}
          >
            {anuncio.textoBoton}
          </span>
        ) : (
          <Enlace
            ref={botonRef}
            enlace={anuncio.enlace ?? '/'}
            className={clasesBoton}
            style={estiloBoton}
          >
            {anuncio.textoBoton}
          </Enlace>
        ))}

      {onCerrar && <BotonCerrar onCerrar={onCerrar} />}
    </article>
  )
}

/**
 * El cartel de solo imagen, con su botón encima si lo tiene, ubicado con la
 * misma regla que las piezas de la tarjeta (`ubicar`).
 */
function CartelDeImagen({
  anuncio,
  imagen,
  onMoverBoton,
  onCerrar,
}: {
  anuncio: AnuncioVigente
  imagen: string | null
  onMoverBoton?: (x: number, y: number) => void
  onCerrar?: () => void
}) {
  const cartelRef = useRef<HTMLElement>(null)
  const botonRef = useRef<HTMLElement>(null)
  const conBoton = Boolean(anuncio.textoBoton && anuncio.enlace)

  const fondo = imagen ? (
    <ImagenDeAnuncio
      src={imagen}
      alt={anuncio.titulo}
      className="h-full w-full object-cover"
    />
  ) : (
    <div className="h-full w-full bg-surface-container" aria-label={anuncio.titulo} />
  )

  /*
   * En el editor el botón va a cualquier punto del cartel:
   *  · agarrado del propio botón, se arrastra sin que salte;
   *  · con un clic —o un arrastre— en cualquier otra parte de la imagen, el
   *    botón se centra en ese punto y sigue al puntero hasta soltar.
   */
  const arrastrar = (e: PointerEvent) => {
    if (!onMoverBoton || !cartelRef.current || !botonRef.current) return
    seguirPuntero(
      e,
      cartelRef.current,
      botonRef.current,
      botonRef.current.contains(e.target as Node),
      onMoverBoton
    )
  }

  const clasesBoton = `absolute inline-flex h-9 items-center whitespace-nowrap rounded-[7px] bg-action px-4 text-[13px] font-semibold text-on-action shadow-[0_4px_14px_rgba(0,0,0,0.25)] outline-none transition-colors ${BOTON_AL_PASAR} focus-visible:ring-2 focus-visible:ring-white`
  const posicion = ubicar(anuncio.botonX, anuncio.botonY)

  return (
    <article
      ref={cartelRef}
      onPointerDown={onMoverBoton && conBoton ? arrastrar : undefined}
      className={`relative ${ALTO} overflow-hidden rounded-2xl bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.05),0_8px_24px_-12px_rgba(0,0,0,0.18)] dark:bg-surface-container-lowest ${
        onMoverBoton && conBoton ? 'cursor-crosshair touch-none select-none' : ''
      }`}
    >
      {/* Sin botón, el cartel entero es el enlace; con botón, lo es el botón. */}
      {anuncio.enlace && !conBoton ? (
        <Enlace
          enlace={anuncio.enlace}
          etiqueta={anuncio.titulo}
          className="block h-full w-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          {fondo}
        </Enlace>
      ) : (
        fondo
      )}

      {conBoton &&
        (onMoverBoton ? (
          <span
            ref={botonRef}
            role="button"
            tabIndex={-1}
            aria-label="Arrastrá el botón para ubicarlo"
            className={`${clasesBoton} cursor-grab touch-none select-none ring-2 ring-white/70 active:cursor-grabbing`}
            style={posicion}
          >
            {anuncio.textoBoton}
          </span>
        ) : (
          <Enlace enlace={anuncio.enlace ?? '/'} className={clasesBoton} style={posicion}>
            {anuncio.textoBoton}
          </Enlace>
        ))}

      {onCerrar && <BotonCerrar onCerrar={onCerrar} sobreImagen />}
    </article>
  )
}

/**
 * Varios anuncios en carrusel. Con uno solo es la tarjeta, sin puntos.
 *
 * Avanza solo cada siete segundos y se detiene mientras el puntero está
 * encima o se está arrastrando: nadie quiere que el cartel cambie justo
 * cuando va a pulsar su botón.
 */
export function CarruselAnuncios({
  anuncios,
  imagenesLocales,
  onCerrar,
}: {
  anuncios: AnuncioVigente[]
  /** Imágenes todavía sin subir, por id de anuncio: la vista previa del panel. */
  imagenesLocales?: Record<string, string | null>
  /** Con esto cada anuncio lleva su ✕. */
  onCerrar?: (id: string) => void
}) {
  const [elegido, setElegido] = useState(0)
  const [pausado, setPausado] = useState(false)
  const [arrastre, setArrastre] = useState(0)
  const inicio = useRef<number | null>(null)
  /* Si el gesto fue un arrastre, el clic que llega al soltar no abre el
     enlace del cartel: se deslizó, no se pulsó. */
  const arrastro = useRef(false)
  const n = anuncios.length
  const actual = n === 0 ? 0 : Math.min(elegido, n - 1)

  useEffect(() => {
    if (n < 2 || pausado) return
    const reloj = setInterval(() => setElegido(i => (i + 1) % n), INTERVALO_MS)
    return () => clearInterval(reloj)
  }, [n, pausado])

  const ir = useCallback((i: number) => setElegido(((i % n) + n) % n), [n])

  /* El arrastre se sigue en la ventana y no con captura del puntero: así un
     toque en el botón sigue siendo un clic sobre él. */
  const empezar = (e: PointerEvent) => {
    if (n < 2 || e.button !== 0) return
    inicio.current = e.clientX
    arrastro.current = false
    setPausado(true)
    const mover = (ev: globalThis.PointerEvent) => {
      if (inicio.current === null) return
      const dx = ev.clientX - inicio.current
      if (Math.abs(dx) > 5) arrastro.current = true
      setArrastre(dx)
    }
    const soltar = (ev: globalThis.PointerEvent) => {
      const recorrido = inicio.current === null ? 0 : ev.clientX - inicio.current
      if (recorrido <= -UMBRAL_PX) ir(actual + 1)
      else if (recorrido >= UMBRAL_PX) ir(actual - 1)
      inicio.current = null
      setArrastre(0)
      setPausado(false)
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }

  const frenarClicTrasArrastre = (e: MouseEvent) => {
    if (!arrastro.current) return
    e.preventDefault()
    e.stopPropagation()
    arrastro.current = false
  }

  if (n === 0) return null

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Anuncios del colegio"
      className="flex flex-col items-center gap-3"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => inicio.current === null && setPausado(false)}
    >
      <div
        className="w-full touch-pan-y select-none overflow-hidden rounded-2xl"
        onPointerDown={empezar}
        onClickCapture={frenarClicTrasArrastre}
      >
        <div
          className={`flex ${arrastre === 0 ? 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]' : ''}`}
          style={{ transform: `translateX(calc(${-actual * 100}% + ${arrastre}px))` }}
        >
          {anuncios.map((anuncio, i) => (
            <div
              key={anuncio.id}
              className="w-full shrink-0"
              aria-roledescription="anuncio"
              aria-label={`${i + 1} de ${n}`}
              aria-hidden={i !== actual}
            >
              <TarjetaAnuncio
                anuncio={anuncio}
                imagenLocal={imagenesLocales?.[anuncio.id]}
                onCerrar={onCerrar && (() => onCerrar(anuncio.id))}
              />
            </div>
          ))}
        </div>
      </div>

      {n > 1 && (
        <div className="flex items-center gap-1.5 rounded-full bg-surface-container-high px-1.5 py-1 dark:bg-surface-container">
          {anuncios.map((anuncio, i) => (
            <button
              key={anuncio.id}
              type="button"
              onClick={() => ir(i)}
              aria-label={`Ver el anuncio ${i + 1} de ${n}`}
              aria-current={i === actual}
              className={`h-2.5 rounded-full outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-primary ${
                i === actual
                  ? 'w-7 bg-primary'
                  : 'w-2.5 bg-white hover:bg-surface dark:bg-on-surface-variant/50 dark:hover:bg-on-surface-variant'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  )
}

/** Los anuncios que esta persona cerró, en esta sesión del navegador. */
const CLAVE_CERRADOS = 'kooaly:cartelera:cerrados'

function leerCerrados(): string[] {
  try {
    /* Antes se recordaban para siempre en `localStorage`, y un anuncio
       cerrado una vez no volvía nunca: se descarta ese registro viejo. */
    localStorage.removeItem(CLAVE_CERRADOS)
  } catch {
    /* Sin almacenamiento no hay nada viejo que limpiar. */
  }
  try {
    const guardados: unknown = JSON.parse(sessionStorage.getItem(CLAVE_CERRADOS) ?? '[]')
    return Array.isArray(guardados) ? guardados.filter(id => typeof id === 'string') : []
  } catch {
    return []
  }
}

/**
 * La cartelera del portal: los anuncios vigentes del colegio, en carrusel.
 * Se refresca sola cuando administración publica, cambia o retira uno.
 *
 * Cerrar un anuncio lo esconde solo para quien lo cerró y solo mientras dure
 * la sesión del navegador —`sessionStorage`—: al volver a abrir el portal el
 * anuncio sigue en su inicio mientras esté vigente. Esconderlo para siempre
 * con un clic hacía que alguien dejara de ver los avisos del colegio sin
 * saber por qué; para todos los quita administración, o caducan solos.
 */
export function CarteleraDelPortal({ className = '' }: { className?: string }) {
  const { datos } = useConsulta(senal => api.anunciosVigentes(senal), [], {
    temas: ['contenido'],
  })
  const [cerrados, setCerrados] = useState(leerCerrados)

  const cerrar = (id: string) => {
    /* Se guardan los últimos: los de anuncios que ya caducaron no hacen falta. */
    const nuevos = [...cerrados.filter(c => c !== id), id].slice(-50)
    setCerrados(nuevos)
    try {
      sessionStorage.setItem(CLAVE_CERRADOS, JSON.stringify(nuevos))
    } catch {
      /* Sin almacenamiento se cierra igual, hasta recargar. */
    }
  }

  const visibles = datos?.filter(a => !cerrados.includes(a.id)) ?? []
  if (visibles.length === 0) return null

  return (
    <div className={className}>
      <CarruselAnuncios anuncios={visibles} onCerrar={cerrar} />
    </div>
  )
}
