import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, Minus, Plus } from 'lucide-react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { Pestanas } from './piezas'

export type PestanaLateral = 'miniaturas' | 'indice'

const PESTANAS = [
  { id: 'miniaturas', label: 'Miniaturas' },
  { id: 'indice', label: 'Índice' },
] as const

/**
 * Panel izquierdo del visor: las páginas en miniatura o el índice que trae
 * el propio PDF. Los dos sirven para lo mismo —moverse por el documento sin
 * desplazarse página a página—, así que comparten sitio y se elige con la
 * píldora de arriba.
 */
export default function PanelLateral({
  pdf,
  pestana,
  onPestana,
  pagina,
  rotacion,
  oscuro,
  onIrPagina,
  onIrDestino,
}: {
  pdf: PDFDocumentProxy
  pestana: PestanaLateral
  onPestana: (pestana: PestanaLateral) => void
  pagina: number
  rotacion: number
  oscuro: boolean
  onIrPagina: (numero: number) => void
  onIrDestino: (destino: string | unknown[]) => void
}) {
  return (
    <aside
      aria-label="Páginas del documento"
      className={`flex w-56 shrink-0 flex-col border-r border-outline-variant bg-surface-container-low ${
        oscuro ? 'documento-oscuro' : ''
      }`}
    >
      <div className="shrink-0 p-3 pb-2">
        <Pestanas
          opciones={PESTANAS}
          valor={pestana}
          onCambio={onPestana}
          etiqueta="Qué mostrar en el panel"
        />
      </div>

      {pestana === 'miniaturas' ? (
        <Miniaturas pdf={pdf} pagina={pagina} rotacion={rotacion} onIrPagina={onIrPagina} />
      ) : (
        <Indice pdf={pdf} onIrDestino={onIrDestino} />
      )}
    </aside>
  )
}

/* ── Miniaturas ──────────────────────────────────────────────────────── */

const ANCHO_MINIMO = 72
const ANCHO_MAXIMO = 168
const PASO = 16

function Miniaturas({
  pdf,
  pagina,
  rotacion,
  onIrPagina,
}: {
  pdf: PDFDocumentProxy
  pagina: number
  rotacion: number
  onIrPagina: (numero: number) => void
}) {
  const [ancho, setAncho] = useState(112)
  /* El deslizador mueve el tamaño en el acto, pero volver a dibujar cada
     miniatura se espera a que el usuario suelte: redibujar treinta páginas
     por cada píxel del recorrido traba el panel. */
  const [anchoDibujo, setAnchoDibujo] = useState(112)
  useEffect(() => {
    const espera = setTimeout(() => setAnchoDibujo(ancho), 250)
    return () => clearTimeout(espera)
  }, [ancho])

  /* Proporción de la primera página: da el alto a las que todavía no se
     dibujaron, para que la lista no salte al ir llegando. */
  const [proporcion, setProporcion] = useState(Math.SQRT2)
  useEffect(() => {
    let vigente = true
    void pdf.getPage(1).then(hoja => {
      if (!vigente) return
      const vista = hoja.getViewport({ scale: 1, rotation: hoja.rotate + rotacion })
      setProporcion(vista.height / vista.width)
    })
    return () => {
      vigente = false
    }
  }, [pdf, rotacion])

  const numeros = useMemo(() => Array.from({ length: pdf.numPages }, (_, i) => i + 1), [pdf])

  /* Sigue a la página que se lee. A mano y no con `scrollIntoView`: ese
     desplaza también a los contenedores de fuera, y movería la página entera
     cada vez que se pasa de hoja. */
  const lista = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const caja = lista.current
    const actual = caja?.querySelector<HTMLElement>(`[data-pagina="${pagina}"]`)
    if (!caja || !actual) return

    const arriba = actual.offsetTop
    const abajo = arriba + actual.offsetHeight
    if (arriba < caja.scrollTop) caja.scrollTop = arriba - 8
    else if (abajo > caja.scrollTop + caja.clientHeight)
      caja.scrollTop = abajo - caja.clientHeight + 8
  }, [pagina])

  const botonTamano =
    'flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40'

  return (
    <>
      <div className="flex shrink-0 items-center gap-1.5 px-3 pb-2">
        <button
          type="button"
          onClick={() => setAncho(a => Math.max(ANCHO_MINIMO, a - PASO))}
          disabled={ancho <= ANCHO_MINIMO}
          aria-label="Miniaturas más chicas"
          className={botonTamano}
        >
          <Minus size={14} strokeWidth={2.25} />
        </button>
        <input
          type="range"
          min={ANCHO_MINIMO}
          max={ANCHO_MAXIMO}
          step={PASO}
          value={ancho}
          onChange={e => setAncho(Number(e.target.value))}
          aria-label="Tamaño de las miniaturas"
          className="h-1 min-w-0 flex-1 cursor-pointer accent-[var(--color-action)]"
        />
        <button
          type="button"
          onClick={() => setAncho(a => Math.min(ANCHO_MAXIMO, a + PASO))}
          disabled={ancho >= ANCHO_MAXIMO}
          aria-label="Miniaturas más grandes"
          className={botonTamano}
        >
          <Plus size={14} strokeWidth={2.25} />
        </button>
      </div>

      <div
        ref={lista}
        className="scroll-con-flechas relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3"
      >
        <ul className="flex flex-col items-center gap-4 py-2">
          {numeros.map(numero => (
            <li key={numero} data-pagina={numero}>
              <Miniatura
                pdf={pdf}
                numero={numero}
                ancho={ancho}
                anchoDibujo={anchoDibujo}
                proporcion={proporcion}
                rotacion={rotacion}
                activa={numero === pagina}
                onClick={() => onIrPagina(numero)}
              />
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

/**
 * Una página en pequeño. Se dibuja cuando se asoma a la lista y no antes: un
 * documento de doscientas páginas no debe pedir doscientas páginas al abrir
 * el panel, y menos si llegan por tramos.
 */
function Miniatura({
  pdf,
  numero,
  ancho,
  anchoDibujo,
  proporcion,
  rotacion,
  activa,
  onClick,
}: {
  pdf: PDFDocumentProxy
  numero: number
  ancho: number
  anchoDibujo: number
  proporcion: number
  rotacion: number
  activa: boolean
  onClick: () => void
}) {
  const boton = useRef<HTMLButtonElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const ultimaTarea = useRef<RenderTask | null>(null)
  const [visible, setVisible] = useState(false)
  const [propia, setPropia] = useState<number | null>(null)
  const [dibujada, setDibujada] = useState(false)

  useEffect(() => {
    const elemento = boton.current
    if (!elemento || visible) return
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada?.isIntersecting) setVisible(true)
      },
      { rootMargin: '240px 0px' }
    )
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [visible])

  useEffect(() => {
    if (!visible) return
    let vigente = true

    void (async () => {
      /* pdf.js no deja dibujar dos veces a la vez sobre el mismo lienzo: se
         espera a que la anterior termine de cancelarse. */
      await ultimaTarea.current?.promise.catch(() => undefined)
      const hoja = await pdf.getPage(numero)
      const destino = lienzo.current
      if (!vigente || !destino) return

      const giro = (hoja.rotate + rotacion) % 360
      const base = hoja.getViewport({ scale: 1, rotation: giro })
      const vista = hoja.getViewport({
        scale: (anchoDibujo * window.devicePixelRatio) / base.width,
        rotation: giro,
      })

      destino.width = Math.floor(vista.width)
      destino.height = Math.floor(vista.height)
      setPropia(base.height / base.width)

      const tarea = hoja.render({ canvas: destino, viewport: vista })
      ultimaTarea.current = tarea
      await tarea.promise
      if (vigente) setDibujada(true)
    })().catch(() => {
      /* Cancelada al cambiar de tamaño o al cerrar el panel: no es un fallo. */
    })

    return () => {
      vigente = false
      ultimaTarea.current?.cancel()
    }
  }, [visible, pdf, numero, anchoDibujo, rotacion])

  return (
    <button
      ref={boton}
      type="button"
      onClick={onClick}
      aria-label={`Página ${numero}`}
      aria-current={activa ? 'page' : undefined}
      className="group flex flex-col items-center gap-1.5 outline-none"
    >
      <span
        className={`relative block overflow-hidden rounded-md bg-white shadow-sm ring-2 transition-shadow ${
          activa
            ? 'ring-primary'
            : 'ring-transparent group-hover:ring-outline group-focus-visible:ring-primary'
        }`}
        style={{ width: ancho, height: Math.round(ancho * (propia ?? proporcion)) }}
      >
        {!dibujada && <span className="absolute inset-0 animate-pulse bg-surface-container" />}
        <canvas ref={lienzo} className="block h-full w-full" />
      </span>
      <span
        className={`text-xs font-semibold tabular-nums ${
          activa ? 'text-primary' : 'text-on-surface-variant'
        }`}
      >
        {numero}
      </span>
    </button>
  )
}

/* ── Índice ──────────────────────────────────────────────────────────── */

type NodoIndice = {
  title: string
  dest: string | unknown[] | null
  url: string | null
  items: NodoIndice[]
}

function Indice({
  pdf,
  onIrDestino,
}: {
  pdf: PDFDocumentProxy
  onIrDestino: (destino: string | unknown[]) => void
}) {
  const [nodos, setNodos] = useState<NodoIndice[] | null>(null)

  useEffect(() => {
    let vigente = true
    pdf.getOutline().then(
      indice => {
        if (vigente) setNodos((indice ?? []) as NodoIndice[])
      },
      () => {
        if (vigente) setNodos([])
      }
    )
    return () => {
      vigente = false
    }
  }, [pdf])

  if (nodos === null) {
    return (
      <p className="px-4 py-6 text-center text-xs font-medium text-on-surface-variant">
        Leyendo el índice…
      </p>
    )
  }

  if (nodos.length === 0) {
    return (
      <div className="flex flex-col gap-1 px-4 py-6 text-center">
        <p className="text-[13px] font-semibold text-on-surface">Este documento no tiene índice.</p>
        <p className="text-xs font-normal leading-5 text-on-surface-variant">
          Usá las miniaturas para moverte entre las páginas.
        </p>
      </div>
    )
  }

  return (
    <div className="scroll-con-flechas min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
      <ul role="tree" aria-label="Índice del documento">
        {nodos.map((nodo, i) => (
          <RamaIndice key={i} nodo={nodo} nivel={0} onIrDestino={onIrDestino} />
        ))}
      </ul>
    </div>
  )
}

function RamaIndice({
  nodo,
  nivel,
  onIrDestino,
}: {
  nodo: NodoIndice
  nivel: number
  onIrDestino: (destino: string | unknown[]) => void
}) {
  const [abierta, setAbierta] = useState(false)
  const conHijos = nodo.items.length > 0

  const ir = () => {
    if (nodo.dest) onIrDestino(nodo.dest)
    else if (nodo.url) window.open(nodo.url, '_blank', 'noopener,noreferrer')
  }

  return (
    <li role="treeitem" aria-expanded={conHijos ? abierta : undefined}>
      <div className="flex items-start" style={{ paddingLeft: nivel * 12 }}>
        {conHijos ? (
          <button
            type="button"
            onClick={() => setAbierta(v => !v)}
            aria-label={abierta ? 'Contraer' : 'Desplegar'}
            className="mt-0.5 flex h-7 w-6 shrink-0 items-center justify-center rounded-md text-on-surface-variant outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ChevronRight
              size={14}
              strokeWidth={2.25}
              className={`transition-transform duration-200 ${abierta ? 'rotate-90' : ''}`}
            />
          </button>
        ) : (
          <span aria-hidden className="w-6 shrink-0" />
        )}
        <button
          type="button"
          onClick={ir}
          className="min-w-0 flex-1 rounded-md px-1.5 py-1.5 text-left text-[13px] font-medium leading-5 text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        >
          {nodo.title}
        </button>
      </div>

      {conHijos && abierta && (
        <ul role="group">
          {nodo.items.map((hijo, i) => (
            <RamaIndice key={i} nodo={hijo} nivel={nivel + 1} onIrDestino={onIrDestino} />
          ))}
        </ul>
      )}
    </li>
  )
}
