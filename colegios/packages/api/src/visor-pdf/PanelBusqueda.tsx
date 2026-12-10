import { Fragment, useEffect, useRef, useState, type RefObject } from 'react'
import { ChevronDown, ChevronUp, LoaderCircle, Search, X } from 'lucide-react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { EventBus } from 'pdfjs-dist/web/pdf_viewer.mjs'
import { BotonHerramienta } from './piezas'

/** Lo que pdf.js informa de la búsqueda en curso. */
export type Coincidencias = { actual: number; total: number; sinResultados: boolean } | null

type Resultado = { pagina: number; antes: string; texto: string; despues: string }

const MAXIMO_RESULTADOS = 200

/**
 * Panel derecho: buscar en el documento.
 *
 * El resaltado y el salto entre coincidencias los hace pdf.js sobre las
 * páginas. La lista de resultados con su contexto la arma este panel, porque
 * pdf.js cuenta coincidencias pero no dice qué hay alrededor de cada una, y
 * sin eso la lista sería «página 3, página 3, página 5».
 */
export default function PanelBusqueda({
  pdf,
  eventBus,
  coincidencias,
  entradaRef,
  onIrPagina,
  onCerrar,
}: {
  pdf: PDFDocumentProxy
  eventBus: EventBus
  coincidencias: Coincidencias
  entradaRef: RefObject<HTMLInputElement | null>
  onIrPagina: (numero: number) => void
  onCerrar: () => void
}) {
  const [consulta, setConsulta] = useState('')
  const [mayusculas, setMayusculas] = useState(false)
  const [palabraCompleta, setPalabraCompleta] = useState(false)
  const [resultados, setResultados] = useState<Resultado[] | null>(null)
  const [buscando, setBuscando] = useState(false)
  const textos = useRef(new Map<number, string>())

  useEffect(() => {
    /* Sin `preventScroll` el foco desplazaría también la página de fuera. */
    entradaRef.current?.focus({ preventScroll: true })
  }, [entradaRef])

  const pedir = (
    tipo: '' | 'again' | 'casesensitivitychange' | 'entirewordchange',
    cambios: { consulta?: string; mayusculas?: boolean; palabraCompleta?: boolean; anterior?: boolean } = {}
  ) => {
    eventBus.dispatch('find', {
      source: null,
      type: tipo,
      query: cambios.consulta ?? consulta,
      caseSensitive: cambios.mayusculas ?? mayusculas,
      entireWord: cambios.palabraCompleta ?? palabraCompleta,
      highlightAll: true,
      findPrevious: cambios.anterior ?? false,
      matchDiacritics: false,
    })
  }

  useEffect(() => {
    const termino = consulta.trim()
    let vigente = true

    const espera = setTimeout(async () => {
      if (!termino) {
        setResultados(null)
        setBuscando(false)
        return
      }

      setBuscando(true)
      const patron = patronDe(termino, mayusculas, palabraCompleta)
      const hallados: Resultado[] = []

      for (let numero = 1; numero <= pdf.numPages && hallados.length < MAXIMO_RESULTADOS; numero++) {
        const texto = await textoDePagina(pdf, numero, textos.current)
        if (!vigente) return

        for (const hallazgo of sinTildes(texto).matchAll(patron)) {
          const inicio = hallazgo.index
          const fin = inicio + hallazgo[0].length
          hallados.push({
            pagina: numero,
            antes: (inicio > 36 ? '…' : '') + texto.slice(Math.max(0, inicio - 36), inicio),
            texto: texto.slice(inicio, fin),
            despues: texto.slice(fin, fin + 48),
          })
          if (hallados.length >= MAXIMO_RESULTADOS) break
        }
      }

      if (vigente) {
        setResultados(hallados)
        setBuscando(false)
      }
    }, 300)

    return () => {
      vigente = false
      clearTimeout(espera)
    }
  }, [consulta, mayusculas, palabraCompleta, pdf])

  const hayConsulta = consulta.trim() !== ''
  const contador = !hayConsulta
    ? ''
    : coincidencias?.sinResultados
      ? 'Sin coincidencias'
      : coincidencias && coincidencias.total > 0
        ? `${coincidencias.actual} de ${coincidencias.total}`
        : 'Buscando…'
  const hayCoincidencias = hayConsulta && (coincidencias?.total ?? 0) > 0

  return (
    <aside
      aria-label="Buscar en el documento"
      className="flex w-64 shrink-0 flex-col border-l border-outline-variant bg-surface-container-low"
    >
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-outline-variant p-3">
        <div className="flex items-center gap-1">
          <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-outline-variant bg-surface px-2.5 transition-colors focus-within:border-primary">
            <Search size={15} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
            <input
              ref={entradaRef}
              type="text"
              value={consulta}
              onChange={e => {
                setConsulta(e.target.value)
                pedir('', { consulta: e.target.value })
              }}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (hayConsulta) pedir('again', { anterior: e.shiftKey })
                } else if (e.key === 'Escape') {
                  e.stopPropagation()
                  onCerrar()
                }
              }}
              placeholder="Buscar en el documento"
              aria-label="Buscar en el documento"
              className="min-w-0 flex-1 bg-transparent text-[13px] text-on-surface outline-none placeholder:text-on-surface-variant"
            />
          </label>
          <BotonHerramienta etiqueta="Cerrar búsqueda" onClick={onCerrar} alinear="fin">
            <X size={16} strokeWidth={2} />
          </BotonHerramienta>
        </div>

        <div className="flex h-8 items-center justify-between gap-2">
          <span aria-live="polite" className="text-xs font-medium tabular-nums text-on-surface-variant">
            {contador}
          </span>
          <div className="flex items-center gap-0.5">
            <BotonHerramienta
              etiqueta="Anterior (Mayús + Enter)"
              onClick={() => pedir('again', { anterior: true })}
              deshabilitado={!hayCoincidencias}
            >
              <ChevronUp size={17} strokeWidth={2} />
            </BotonHerramienta>
            <BotonHerramienta
              etiqueta="Siguiente (Enter)"
              onClick={() => pedir('again')}
              deshabilitado={!hayCoincidencias}
              alinear="fin"
            >
              <ChevronDown size={17} strokeWidth={2} />
            </BotonHerramienta>
          </div>
        </div>

        <Casilla
          etiqueta="Distinguir mayúsculas y minúsculas"
          marcada={mayusculas}
          onCambio={valor => {
            setMayusculas(valor)
            pedir('casesensitivitychange', { mayusculas: valor })
          }}
        />
        <Casilla
          etiqueta="Palabra completa"
          marcada={palabraCompleta}
          onCambio={valor => {
            setPalabraCompleta(valor)
            pedir('entirewordchange', { palabraCompleta: valor })
          }}
        />
      </div>

      <div className="scroll-con-flechas min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {!hayConsulta ? (
          <p className="px-2 py-4 text-center text-xs leading-5 text-on-surface-variant">
            Escribí una palabra para encontrarla en todas las páginas.
          </p>
        ) : buscando && resultados === null ? (
          <div className="flex items-center justify-center gap-2 py-6 text-xs font-medium text-on-surface-variant">
            <LoaderCircle size={14} strokeWidth={2} className="animate-spin" />
            Buscando…
          </div>
        ) : resultados && resultados.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs leading-5 text-on-surface-variant">
            No hay coincidencias en el documento.
          </p>
        ) : (
          resultados?.map((r, i) => (
            <Fragment key={i}>
              {(i === 0 || resultados[i - 1]?.pagina !== r.pagina) && (
                <p className="px-2 pb-1 pt-3 text-[11px] font-semibold uppercase leading-4 tracking-wider text-on-surface-variant first:pt-1">
                  Página {r.pagina}
                </p>
              )}
              <button
                type="button"
                onClick={() => onIrPagina(r.pagina)}
                className="block w-full rounded-[10px] px-2 py-1.5 text-left text-xs leading-5 text-on-surface-variant outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
              >
                {r.antes}
                {/* Sin relleno lateral: una coincidencia dentro de una palabra
                    —«proceso» en «procesos»— se leería partida en dos. */}
                <mark className="rounded-sm bg-warning-container font-semibold text-on-warning-container">
                  {r.texto}
                </mark>
                {r.despues}
              </button>
            </Fragment>
          ))
        )}

        {resultados && resultados.length >= MAXIMO_RESULTADOS && (
          <p className="px-2 pt-3 text-center text-[11px] leading-4 text-on-surface-variant">
            Se muestran las primeras {MAXIMO_RESULTADOS} coincidencias.
          </p>
        )}
      </div>
    </aside>
  )
}

function Casilla({
  etiqueta,
  marcada,
  onCambio,
}: {
  etiqueta: string
  marcada: boolean
  onCambio: (valor: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium leading-5 text-on-surface">
      <input
        type="checkbox"
        checked={marcada}
        onChange={e => onCambio(e.target.checked)}
        className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-action)]"
      />
      {etiqueta}
    </label>
  )
}

/** El texto de una página en una sola línea, guardado para no volver a pedirlo. */
async function textoDePagina(pdf: PDFDocumentProxy, numero: number, cache: Map<number, string>) {
  const guardado = cache.get(numero)
  if (guardado !== undefined) return guardado

  const hoja = await pdf.getPage(numero)
  const contenido = await hoja.getTextContent()
  const texto = contenido.items
    .map(item => ('str' in item ? item.str + (item.hasEOL ? ' ' : '') : ''))
    .join('')
    .replace(/\s+/g, ' ')

  cache.set(numero, texto)
  return texto
}

/**
 * Quita las tildes sin mover las posiciones: cada carácter pasa a su letra
 * base, así el índice de una coincidencia sirve para recortar el texto
 * original con sus tildes. Es lo que hace pdf.js por defecto: buscar
 * «funcion» encuentra «función».
 */
function sinTildes(texto: string) {
  return texto.replace(/[^ -]/g, c => c.normalize('NFD').charAt(0))
}

function patronDe(termino: string, mayusculas: boolean, palabraCompleta: boolean) {
  const escapado = sinTildes(termino)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\s+/g, '\\s+')
  const cuerpo = palabraCompleta
    ? `(?<![\\p{L}\\p{N}_])${escapado}(?![\\p{L}\\p{N}_])`
    : escapado
  return new RegExp(cuerpo, mayusculas ? 'gu' : 'giu')
}
