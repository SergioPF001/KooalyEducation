import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { Link } from 'react-router-dom'
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  History,
  MessageSquarePlus,
  Mic,
  RotateCw,
  SendHorizontal,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import { useConsulta } from '../consulta'
import { ErrorApi } from '../errores'
import { api } from '../endpoints'
import { Esqueleto } from '../Esqueleto'
import type { ConversacionNexa, MensajeNexa, SeccionNexa } from '../tipos'
import { OrbeNexa } from './OrbeNexa'
import {
  abrirConversacionNexa,
  cerrarNexa,
  detenerNexa,
  escribirNexa,
  nuevaConversacionNexa,
  olvidarConversacionNexa,
  portalNexa,
  preguntarANexa,
  refrescarHistorialNexa,
  registrarPanelNexa,
  reintentarNexa,
  useNexa,
  verChatNexa,
  verHistorialNexa,
  type FallaNexa,
} from './estado'
import { precargarSonidosNexa, sonarNexa, type SonidoNexa } from './sonidos'
import './nexa.css'

/* ────────────────────────────────────────────────────────────
   El panel de Nexa. Sale de detrás del rail, de izquierda a
   derecha, dentro de su propio marco junto a la página. Empuja
   la página completa y permite seguir usándola mientras se
   pregunta. Dos vistas: el chat y el historial.

   Las esquinas son las de los botones del sistema (7 px): el
   cuadro de texto, las burbujas, las tarjetas y el aviso de falla.
   ──────────────────────────────────────────────────────────── */

const EASE = 'duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
const ESQUINA = 'rounded-[7px]'
const PREGUNTA_MAXIMA = 2000

/**
 * El sonido de pasar por encima, solo con mouse: en una pantalla táctil el
 * dedo dispara el «pasar» y el clic juntos, y sonarían los dos.
 */
const alPasar = (sonido: SonidoNexa) => (e: PointerEvent) => {
  if (e.pointerType === 'mouse') sonarNexa(sonido)
}

/** Pulsar una opción: el clic suena y después pasa lo que tenga que pasar. */
const conClic =
  <E,>(accion: (e: E) => void) =>
  (e: E) => {
    sonarNexa('clic')
    accion(e)
  }

/**
 * «Nueva»: el clic y, enseguida, el de la conversación que se abre. Va
 * desfasado lo que dura el clic para que no se pisen.
 */
const empezarConversacion = () => {
  sonarNexa('clic')
  nuevaConversacionNexa()
  sonarNexa('nuevoChat', 0.04)
}

export function PanelNexa() {
  const { abierto, vista } = useNexa()

  /* Mientras haya un panel montado, la página sabe si correrse. Va antes de
     pintar: al navegar, el panel de una pantalla se desmonta y el de la
     siguiente se monta en el mismo paso, y el contenido no salta. */
  useLayoutEffect(() => registrarPanelNexa(), [])

  /* Al abrirlo quedan listos los sonidos de sus botones. */
  useEffect(() => {
    if (abierto) precargarSonidosNexa()
  }, [abierto])

  /* Escape lo cierra, como cualquier panel. */
  useEffect(() => {
    if (!abierto) return
    const alPulsar = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) cerrarNexa()
    }
    window.addEventListener('keydown', alPulsar)
    return () => window.removeEventListener('keydown', alPulsar)
  }, [abierto])

  /* El marco compartido conserva el mismo margen exterior y separa ambos
     paneles. Recorta la entrada del chat y desplaza toda la página con la
     misma curva, incluida su cabecera. */
  return (
    <div
      aria-hidden={!abierto}
      className={`portal-nexa-panel fixed z-40 hidden overflow-hidden md:block ${
        abierto ? '' : 'pointer-events-none'
      }`}
    >
      <section
        aria-label="Nexa"
        inert={!abierto}
        className={`flex h-full w-full flex-col bg-background transition-[translate,visibility] motion-reduce:transition-none ${EASE} ${
          abierto ? 'visible translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <Cabecera />
        {vista === 'chat' ? <VistaChat /> : <VistaHistorial />}
      </section>
    </div>
  )
}

/* ── Cabecera ─────────────────────────────────────────────── */

function Cabecera() {
  const { vista } = useNexa()
  return (
    <header className="flex h-[52px] shrink-0 items-center gap-2.5 border-b border-outline-variant px-4">
      <OrbeNexa className="block h-[30px] w-[30px] shrink-0" />
      <h2 className="flex-1 text-[15px] font-bold text-on-surface">Nexa</h2>
      {vista === 'chat' ? (
        <BotonIcono etiqueta="Historial de conversaciones" onClick={verHistorialNexa}>
          <History size={17} strokeWidth={2} />
        </BotonIcono>
      ) : (
        <BotonIcono etiqueta="Volver al chat" onClick={verChatNexa}>
          <ArrowLeft size={17} strokeWidth={2} />
        </BotonIcono>
      )}
      <BotonIcono etiqueta="Cerrar Nexa" onClick={cerrarNexa}>
        <X size={17} strokeWidth={2} />
      </BotonIcono>
    </header>
  )
}

function BotonIcono({
  etiqueta,
  onClick,
  peligro = false,
  children,
}: {
  etiqueta: string
  onClick: (e: MouseEvent<HTMLButtonElement>) => void
  peligro?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={conClic(onClick)}
      onPointerEnter={alPasar('opcion')}
      aria-label={etiqueta}
      title={etiqueta}
      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center ${ESQUINA} outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary ${
        peligro ? 'text-error' : 'text-on-surface-variant hover:text-on-surface'
      }`}
    >
      {children}
    </button>
  )
}

/* ── Chat ─────────────────────────────────────────────────── */

function VistaChat() {
  const n = useNexa()
  const lista = useRef<HTMLDivElement>(null)

  /* Siempre a la vista lo último: la pregunta, el «pensando» o la falla. */
  useLayoutEffect(() => {
    const nodo = lista.current
    if (nodo) nodo.scrollTop = nodo.scrollHeight
  }, [n.mensajes.length, n.pensando, n.falla, n.pendiente, n.cargandoMensajes])

  return (
    <>
      <div ref={lista} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="flex flex-col gap-3">
          <BurbujaNexa>
            Hola, soy{' '}
            <OrbeNexa className="mx-0.5 inline-block h-[18px] w-[18px] align-[-4px]" />{' '}
            <strong className="font-bold text-primary">Nexa</strong>. Te ayudo a resolver tus dudas
            y a aprender a usar el portal.
          </BurbujaNexa>

          {n.cargandoMensajes && (
            <>
              <Esqueleto className={`h-9 w-2/3 self-end ${ESQUINA}`} />
              <Esqueleto className={`h-20 w-4/5 ${ESQUINA}`} />
            </>
          )}

          {n.mensajes.map(m => (
            <Mensaje key={m.id} mensaje={m} />
          ))}

          {n.pendiente && <BurbujaPersona>{n.pendiente}</BurbujaPersona>}

          {n.pensando && (
            <div
              role="status"
              aria-live="polite"
              className={`self-start ${ESQUINA} bg-surface-container px-3.5 py-2 text-[13px] font-medium`}
            >
              <TextoOruga texto="Nexa está pensando…" />
            </div>
          )}

          {n.falla && <CajaFalla falla={n.falla} conReintento={Boolean(n.pendiente)} />}
        </div>
      </div>
      <Redactor />
    </>
  )
}

/**
 * Un texto que avanza como una oruga: cada letra va en su propia caja con
 * la misma animación, corrida 55 ms respecto de la anterior (`nexa.css`). Los
 * lectores de pantalla leen la frase entera, no letra por letra.
 */
function TextoOruga({ texto }: { texto: string }) {
  return (
    <span className="nexa-oruga">
      <span className="sr-only">{texto}</span>
      {Array.from(texto, (letra, i) => (
        <span key={i} aria-hidden style={{ animationDelay: `${i * 55}ms` }}>
          {letra === ' ' ? '\u00a0' : letra}
        </span>
      ))}
    </span>
  )
}

function Mensaje({ mensaje }: { mensaje: MensajeNexa }) {
  if (mensaje.rol === 'usuario') return <BurbujaPersona>{mensaje.contenido}</BurbujaPersona>
  const ms = mensaje.pensamientoMs ?? 0
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[12px] text-on-surface-variant">
        {ms >= 1000 ? `Pensé por ${Math.round(ms / 1000)}s` : 'Pensé un momento'}
      </p>
      {mensaje.secciones.length > 0 && <SeccionesSugeridas secciones={mensaje.secciones} />}
      <BurbujaNexa>
        <Markdown texto={mensaje.contenido} />
      </BurbujaNexa>
    </div>
  )
}

/**
 * Las secciones que sugiere Nexa, aparte del texto: cada una con dónde está,
 * qué se hace ahí y su botón para ir. Ir no cierra el chat: la página cambia
 * al lado y se puede seguir preguntando.
 */
function SeccionesSugeridas({ secciones }: { secciones: SeccionNexa[] }) {
  return (
    <div className="mb-1.5 flex w-full max-w-[92%] flex-col gap-1.5 self-start">
      <p className="text-[12px] font-semibold text-primary">Te llevo a</p>
      <ul
        className={`divide-y divide-outline-variant overflow-hidden ${ESQUINA} border border-outline-variant bg-surface`}
      >
        {secciones.map(s => (
          <li key={s.id} className="flex items-center gap-3 px-3.5 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold leading-5 text-on-surface">{s.titulo}</p>
              <p className="text-[11px] leading-4 text-on-surface-variant">{s.ubicacion}</p>
              <p className="mt-1 text-[12px] leading-[18px] text-on-surface-variant">
                {s.descripcion}
              </p>
            </div>
            <Link
              to={s.ruta}
              onClick={() => sonarNexa('clic')}
              onPointerEnter={alPasar('boton')}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 ${ESQUINA} bg-action px-3 text-[13px] font-semibold text-on-action outline-none transition-colors hover:bg-[color-mix(in_srgb,var(--color-action)_85%,black)] focus-visible:ring-2 focus-visible:ring-primary`}
            >
              Ir
              <ArrowRight size={14} strokeWidth={2.25} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function BurbujaNexa({ children }: { children: ReactNode }) {
  return (
    <div
      className={`max-w-[88%] self-start break-words ${ESQUINA} bg-surface-container px-3.5 py-2.5 text-[14px] leading-[22px] text-on-surface`}
    >
      {children}
    </div>
  )
}

function BurbujaPersona({ children }: { children: ReactNode }) {
  return (
    <div
      className={`max-w-[85%] self-end whitespace-pre-wrap break-words ${ESQUINA} bg-action px-3.5 py-2 text-[14px] leading-[21px] text-on-action`}
    >
      {children}
    </div>
  )
}

/** El aviso de que la respuesta no llegó, con el motivo y qué hacer. */
function CajaFalla({ falla, conReintento }: { falla: FallaNexa; conReintento: boolean }) {
  return (
    <div
      role="alert"
      className={`max-w-[88%] self-start ${ESQUINA} border border-error/40 bg-error/5 px-3.5 py-3`}
    >
      <p className="text-[14px] font-semibold leading-5 text-error">{falla.titulo}</p>
      <p className="mt-0.5 text-[13px] leading-5 text-on-surface-variant">{falla.detalle}</p>
      {falla.reintentable && conReintento && (
        <button
          type="button"
          onClick={conClic(reintentarNexa)}
          onPointerEnter={alPasar('opcion')}
          className="mt-2 inline-flex items-center gap-1.5 rounded-[5px] text-[13px] font-semibold text-error outline-none hover:underline focus-visible:ring-2 focus-visible:ring-error"
        >
          <RotateCw size={14} strokeWidth={2.25} />
          Reintentar
        </button>
      )}
    </div>
  )
}

/* ── Texto de las respuestas ──────────────────────────────── */

/**
 * Lo poco de Markdown que usa Nexa: párrafos, listas y negritas. Se arma con
 * elementos de React —nunca HTML—, así una respuesta no puede inyectar nada.
 */
function Markdown({ texto }: { texto: string }) {
  const bloques: ReactNode[] = []
  let parrafo: string[] = []
  let lista: { ordenada: boolean; items: string[] } | null = null

  const cerrarParrafo = () => {
    if (!parrafo.length) return
    const lineas = parrafo
    bloques.push(
      <p key={bloques.length}>
        {lineas.map((l, i) => (
          <Fragment key={i}>
            {i > 0 && <br />}
            {enLinea(l)}
          </Fragment>
        ))}
      </p>
    )
    parrafo = []
  }
  const cerrarLista = () => {
    if (!lista) return
    const { ordenada, items } = lista
    const Etiqueta = ordenada ? 'ol' : 'ul'
    bloques.push(
      <Etiqueta
        key={bloques.length}
        className={`flex flex-col gap-1 pl-5 ${ordenada ? 'list-decimal' : 'list-disc'}`}
      >
        {items.map((item, i) => (
          <li key={i}>{enLinea(item)}</li>
        ))}
      </Etiqueta>
    )
    lista = null
  }

  for (const cruda of texto.split('\n')) {
    const linea = cruda.trimEnd()
    const vineta = /^\s*[-*•]\s+(.*)$/.exec(linea)
    const numero = /^\s*\d+[.)]\s+(.*)$/.exec(linea)
    const titulo = /^#{1,6}\s+(.*)$/.exec(linea)
    if (vineta || numero) {
      cerrarParrafo()
      const ordenada = Boolean(numero)
      if (lista && lista.ordenada !== ordenada) cerrarLista()
      lista ??= { ordenada, items: [] }
      lista.items.push((vineta ?? numero)?.[1] ?? '')
    } else if (!linea.trim()) {
      cerrarParrafo()
      cerrarLista()
    } else {
      cerrarLista()
      parrafo.push(titulo ? `**${titulo[1]}**` : linea)
    }
  }
  cerrarParrafo()
  cerrarLista()
  return <div className="flex flex-col gap-2.5">{bloques}</div>
}

/** Un enlace de Nexa a una sección: solo rutas del propio portal. */
const ENLACE = /^\[([^\]\n]+)\]\((\/[a-z0-9/-]*)\)$/i

function enLinea(texto: string): ReactNode[] {
  return texto.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]\n]+\]\(\/[a-z0-9/-]*\))/gi).map((parte, i) => {
    const enlace = ENLACE.exec(parte)
    if (enlace) {
      return (
        <Link
          key={i}
          to={enlace[2] ?? '/'}
          className="font-semibold text-primary underline decoration-primary/40 underline-offset-2 transition-colors hover:decoration-primary"
        >
          {(enlace[1] ?? '').replace(/\*\*/g, '')}
        </Link>
      )
    }
    if (parte.length > 4 && parte.startsWith('**') && parte.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold">
          {parte.slice(2, -2)}
        </strong>
      )
    }
    if (parte.length > 2 && parte.startsWith('`') && parte.endsWith('`')) {
      return (
        <code key={i} className="rounded-[4px] bg-surface-container-high px-1 text-[13px]">
          {parte.slice(1, -1)}
        </code>
      )
    }
    return parte
  })
}

/** La vista previa del historial, sin las marcas de formato. */
const sinMarcas = (texto: string) =>
  texto
    .replace(/\[([^\]\n]+)\]\([^)\s]*\)/g, '$1')
    .replace(/\*\*|`|^#+\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()

/* ── Cuadro para escribir ─────────────────────────────────── */

/** Lo mínimo del dictado del navegador que se usa acá. */
interface Dictado {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start(): void
  stop(): void
}
type ClaseDictado = new () => Dictado

const ClaseDeDictado: ClaseDictado | undefined =
  typeof window === 'undefined'
    ? undefined
    : ((window as unknown as { SpeechRecognition?: ClaseDictado }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: ClaseDictado }).webkitSpeechRecognition)

function Redactor() {
  const { abierto, vista, pensando, borrador } = useNexa()
  const area = useRef<HTMLTextAreaElement>(null)
  const dictado = useRef<Dictado | null>(null)
  const [escuchando, setEscuchando] = useState(false)

  /* Crece con el texto hasta unas cinco líneas; de ahí, se desplaza. */
  useLayoutEffect(() => {
    const nodo = area.current
    if (!nodo) return
    nodo.style.height = 'auto'
    nodo.style.height = `${Math.min(nodo.scrollHeight, 132)}px`
  }, [borrador])

  /* Al abrir el panel, el cursor ya está para escribir. */
  useEffect(() => {
    if (!abierto || vista !== 'chat') return
    const t = window.setTimeout(() => area.current?.focus(), 120)
    return () => window.clearTimeout(t)
  }, [abierto, vista])

  useEffect(() => () => dictado.current?.stop(), [])

  const enviar = () => {
    if (!borrador.trim() || pensando) return
    dictado.current?.stop()
    void preguntarANexa(borrador)
  }

  const alPulsar = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      enviar()
    }
  }

  /* El dictado suma lo que se dice a lo que ya estaba escrito. */
  const alternarDictado = () => {
    if (!ClaseDeDictado) return
    if (escuchando) {
      dictado.current?.stop()
      return
    }
    const base = borrador.trim()
    const d = new ClaseDeDictado()
    d.lang = 'es-PE'
    d.interimResults = true
    d.continuous = false
    d.onresult = e => {
      const dicho = Array.from(e.results, r => r[0]?.transcript ?? '').join('')
      escribirNexa(base ? `${base} ${dicho}` : dicho)
    }
    d.onend = () => setEscuchando(false)
    d.onerror = () => setEscuchando(false)
    dictado.current = d
    setEscuchando(true)
    d.start()
  }

  return (
    <div className="shrink-0 border-t border-outline-variant px-3 pb-2.5 pt-3">
      <div
        className={`flex items-end gap-2 ${ESQUINA} border border-outline-variant bg-surface px-2 py-1.5 transition-colors focus-within:border-primary`}
      >
        {ClaseDeDictado && (
          <button
            type="button"
            onClick={alternarDictado}
            aria-label={escuchando ? 'Dejar de dictar' : 'Dictar la pregunta'}
            title={escuchando ? 'Dejar de dictar' : 'Dictar la pregunta'}
            aria-pressed={escuchando}
            className={`mb-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
              escuchando
                ? 'animate-pulse bg-primary-container text-primary'
                : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Mic size={14} strokeWidth={2.25} />
          </button>
        )}
        <textarea
          ref={area}
          rows={1}
          value={borrador}
          maxLength={PREGUNTA_MAXIMA}
          onChange={e => escribirNexa(e.target.value)}
          onKeyDown={alPulsar}
          placeholder="Preguntale lo que quieras a Nexa…"
          aria-label="Tu pregunta para Nexa"
          className="max-h-[132px] min-h-[32px] flex-1 resize-none bg-transparent px-1 py-1.5 text-[14px] leading-5 text-on-surface outline-none placeholder:text-on-surface-variant"
        />
        {pensando ? (
          <button
            type="button"
            onClick={detenerNexa}
            aria-label="Detener la respuesta"
            title="Detener"
            className="mb-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] text-action outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Square size={15} strokeWidth={0} fill="currentColor" />
          </button>
        ) : (
          <button
            type="button"
            onClick={enviar}
            disabled={!borrador.trim()}
            aria-label="Enviar la pregunta"
            title="Enviar"
            className="mb-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] text-action outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:text-on-surface-variant/50"
          >
            <SendHorizontal size={17} strokeWidth={2} />
          </button>
        )}
      </div>
      <p className="mt-2 flex items-center justify-center gap-1 text-[11px] text-on-surface-variant">
        <b className="font-semibold text-on-surface">Tip:</b>
        <Tecla>Enter</Tecla> envía ·<Tecla>Shift</Tecla>+<Tecla>Enter</Tecla> agrega línea
      </p>
    </div>
  )
}

function Tecla({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-[18px] items-center rounded-[4px] border border-outline-variant bg-surface-container px-1.5 font-sans text-[10px] font-semibold text-on-surface">
      {children}
    </kbd>
  )
}

/* ── Historial ────────────────────────────────────────────── */

const FECHA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Lima',
})
const PARTES_DIA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'numeric',
  timeZone: 'America/Lima',
})
/** «09/10»: el formato de Perú no rellena con cero aunque se le pida. */
const diaMes = (iso: string) => {
  const partes = PARTES_DIA.formatToParts(new Date(iso))
  const de = (tipo: string) => (partes.find(p => p.type === tipo)?.value ?? '').padStart(2, '0')
  return `${de('day')}/${de('month')}`
}

type Pestana = 'activas' | 'archivadas'

/** Cuántas activas y cuántas archivadas guarda cada cuenta (lo impone el servidor). */
const MAXIMO_CONVERSACIONES = 5

function VistaHistorial() {
  const { version, conversacionId } = useNexa()
  const portal = portalNexa()
  const [pestana, setPestana] = useState<Pestana>('activas')
  const consulta = useConsulta(
    senal => (portal ? api.conversacionesNexa(portal, pestana, senal) : Promise.resolve([])),
    [portal, pestana, version],
    { temas: [] }
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <h3 className="text-[16px] font-bold leading-6 text-on-surface">Historial</h3>
          <p className="text-[12px] text-on-surface-variant">Todas tus conversaciones con Nexa</p>
        </div>
        <button
          type="button"
          onClick={empezarConversacion}
          onPointerEnter={alPasar('boton')}
          className={`inline-flex h-8 items-center gap-1.5 ${ESQUINA} bg-action px-3 text-[13px] font-semibold text-on-action outline-none transition-colors hover:bg-[color-mix(in_srgb,var(--color-action)_85%,black)] focus-visible:ring-2 focus-visible:ring-primary`}
        >
          <MessageSquarePlus size={15} strokeWidth={2} />
          Nueva
        </button>
      </div>

      <div role="tablist" aria-label="Conversaciones" className="mt-3 flex border-b border-outline-variant px-2">
        {(['activas', 'archivadas'] as const).map(p => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={pestana === p}
            /* La pestaña ya elegida no es una opción: ni suena al pasar ni al
               pulsarla otra vez. */
            onPointerEnter={pestana === p ? undefined : alPasar('opcion')}
            onClick={() => {
              if (pestana === p) return
              sonarNexa('pestana')
              setPestana(p)
            }}
            className={`relative flex-1 pb-2.5 pt-1 text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
              pestana === p
                ? 'font-semibold text-on-surface after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-on-surface'
                : 'font-medium text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {p === 'activas' ? 'Activas' : 'Archivadas'}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {consulta.cargando ? (
          <div className="flex flex-col gap-2.5">
            {[0, 1, 2].map(i => (
              <Esqueleto key={i} className={`h-[104px] w-full ${ESQUINA}`} />
            ))}
          </div>
        ) : consulta.error ? (
          <Vacio
            titulo="No pudimos cargar tu historial."
            detalle="Revisá tu conexión y volvé a intentar."
            accion={{ texto: 'Reintentar', alPulsar: consulta.recargar }}
          />
        ) : !consulta.datos?.length ? (
          pestana === 'activas' ? (
            <Vacio
              titulo="Todavía no tenés conversaciones"
              detalle="Las preguntas que le hagas a Nexa van a aparecer acá."
            />
          ) : (
            <Vacio
              titulo="No tenés conversaciones archivadas"
              detalle="Las conversaciones que archives van a aparecer acá."
            />
          )
        ) : (
          <>
            <ul className="flex flex-col gap-2.5">
              {consulta.datos.map(c => (
                <TarjetaConversacion key={c.id} conversacion={c} abierta={c.id === conversacionId} />
              ))}
            </ul>
            {/* El tope, dicho: así nadie se sorprende cuando la más vieja se va. */}
            <p className="px-1 pt-3 text-[11px] leading-4 text-on-surface-variant">
              {pestana === 'activas'
                ? `Se guardan tus últimas ${MAXIMO_CONVERSACIONES} conversaciones: al empezar una nueva, la más antigua se reemplaza. Archivá las que quieras conservar.`
                : `Podés archivar hasta ${MAXIMO_CONVERSACIONES} conversaciones.`}
            </p>
          </>
        )}
      </div>
    </div>
  )
}

function Vacio({
  titulo,
  detalle,
  accion,
}: {
  titulo: string
  detalle: string
  accion?: { texto: string; alPulsar: () => void }
}) {
  return (
    <div className="flex h-full min-h-[240px] flex-col items-center justify-center px-6 text-center">
      <p className="text-[14px] font-semibold text-on-surface">{titulo}</p>
      <p className="mt-1 text-[12px] text-on-surface-variant">{detalle}</p>
      {accion && (
        <button
          type="button"
          onClick={accion.alPulsar}
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline"
        >
          <RotateCw size={14} strokeWidth={2.25} />
          {accion.texto}
        </button>
      )}
    </div>
  )
}

/**
 * Una conversación del historial. Toda la tarjeta la abre —el botón del
 * título se estira por encima—; archivar y eliminar van por delante. Eliminar
 * pide confirmación ahí mismo.
 */
function TarjetaConversacion({
  conversacion: c,
  abierta,
}: {
  conversacion: ConversacionNexa
  abierta: boolean
}) {
  const [confirmando, setConfirmando] = useState(false)
  const [ocupada, setOcupada] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const archivar = async (e: MouseEvent) => {
    e.stopPropagation()
    setOcupada(true)
    setError(null)
    try {
      await api.archivarConversacionNexa(c.id, !c.archivada)
      refrescarHistorialNexa()
    } catch (e) {
      /* Con el tope de archivadas lleno, el servidor dice qué hacer. */
      setError(
        e instanceof ErrorApi && e.codigo === 'REGLA_VIOLADA'
          ? e.message
          : c.archivada
            ? 'No se pudo desarchivar.'
            : 'No se pudo archivar.'
      )
      setOcupada(false)
    }
  }

  const eliminar = async () => {
    setOcupada(true)
    setError(null)
    try {
      await api.eliminarConversacionNexa(c.id)
      olvidarConversacionNexa(c.id)
    } catch {
      setError('No se pudo eliminar.')
      setOcupada(false)
    }
  }

  return (
    <li
      className={`relative ${ESQUINA} border border-outline-variant bg-surface px-3.5 py-3 transition-[background-color,opacity] hover:bg-surface-container ${
        ocupada ? 'pointer-events-none opacity-60' : ''
      }`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={conClic(() => void abrirConversacionNexa(c.id))}
          onPointerEnter={alPasar('opcion')}
          className={`text-left text-[15px] font-bold leading-6 text-on-surface outline-none after:absolute after:inset-0 after:rounded-[7px] focus-visible:after:ring-2 focus-visible:after:ring-primary`}
        >
          #{diaMes(c.creadaEn)}
        </button>
        {abierta && (
          <span className="rounded-full bg-action px-2 py-0.5 text-[11px] font-semibold leading-4 text-on-action">
            Activa
          </span>
        )}
        <div className="ml-auto flex items-center">
          <BotonIcono etiqueta={c.archivada ? 'Desarchivar' : 'Archivar'} onClick={archivar}>
            {c.archivada ? (
              <ArchiveRestore size={16} strokeWidth={2} />
            ) : (
              <Archive size={16} strokeWidth={2} />
            )}
          </BotonIcono>
          <BotonIcono
            etiqueta="Eliminar"
            peligro
            onClick={e => {
              e.stopPropagation()
              setConfirmando(true)
            }}
          >
            <Trash2 size={16} strokeWidth={2} />
          </BotonIcono>
        </div>
      </div>

      {c.vistaPrevia && (
        <p className="mt-1 line-clamp-2 pr-2 text-[12px] leading-[18px] text-on-surface-variant">
          {sinMarcas(c.vistaPrevia)}
        </p>
      )}

      {confirmando ? (
        <div className="relative z-10 mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
          <span className="text-on-surface">¿Eliminar esta conversación?</span>
          <button
            type="button"
            onClick={conClic(() => void eliminar())}
            onPointerEnter={alPasar('opcion')}
            className="font-semibold text-error hover:underline"
          >
            Eliminar
          </button>
          <button
            type="button"
            onClick={conClic(() => setConfirmando(false))}
            onPointerEnter={alPasar('opcion')}
            className="font-medium text-on-surface-variant hover:text-on-surface"
          >
            Cancelar
          </button>
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-on-surface-variant">
          Creada {FECHA.format(new Date(c.creadaEn))} · Actualizada{' '}
          {FECHA.format(new Date(c.actualizadaEn))}
        </p>
      )}
      {error && <p className="relative z-10 mt-1 text-[12px] font-medium text-error">{error}</p>}
    </li>
  )
}
