import { useEffect, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Info, LoaderCircle, X } from 'lucide-react'
import type { Tono } from '../lib/formato'

const unir = (...clases: (string | false | null | undefined)[]) => clases.filter(Boolean).join(' ')

type Variante = 'primario' | 'secundario' | 'fantasma' | 'peligro'

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-action text-on-action hover:bg-action-hover active:bg-action-active disabled:bg-action-disabled',
  secundario: 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-hover disabled:text-text-muted',
  fantasma: 'text-text-secondary hover:bg-surface-hover hover:text-on-surface disabled:text-text-muted',
  peligro: 'bg-error text-white hover:bg-[#c93a3f] disabled:opacity-50',
}

export function Boton({
  variante = 'primario',
  cargando,
  icono,
  className,
  children,
  disabled,
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; cargando?: boolean; icono?: ReactNode }) {
  return (
    <button
      type="button"
      {...resto}
      disabled={disabled || cargando}
      className={unir(
        'panel-button inline-flex h-10 items-center justify-center gap-2 rounded-[11px] px-4 text-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed',
        VARIANTES[variante],
        className,
      )}
    >
      {cargando ? <LoaderCircle size={16} className="animate-spin" /> : icono}
      {children}
    </button>
  )
}

const CAMPO =
  'w-full rounded-[8px] border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface placeholder:text-text-muted transition-colors hover:border-border-hover focus:border-outline focus:outline-none focus-visible:outline-none disabled:bg-surface-container disabled:text-text-secondary'

function Envoltura({ etiqueta, ayuda, error, id, children, opcional }: { etiqueta?: string; ayuda?: string; error?: string | null; id: string; children: ReactNode; opcional?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      {etiqueta && (
        <label htmlFor={id} className="text-sm font-medium text-on-surface">
          {etiqueta}
          {opcional && <span className="ml-1 font-normal text-text-muted">(opcional)</span>}
        </label>
      )}
      {children}
      {error ? <p className="text-xs font-medium text-error">{error}</p> : ayuda && <p className="text-xs text-on-surface-variant">{ayuda}</p>}
    </div>
  )
}

type Extra = { etiqueta?: string; ayuda?: string; error?: string | null; opcional?: boolean }

export function Campo({ etiqueta, ayuda, error, opcional, className, ...resto }: InputHTMLAttributes<HTMLInputElement> & Extra) {
  const id = useId()
  return (
    <Envoltura etiqueta={etiqueta} ayuda={ayuda} error={error} id={resto.id ?? id} opcional={opcional}>
      <input id={resto.id ?? id} {...resto} aria-invalid={Boolean(error) || undefined} className={unir(CAMPO, error && 'border-error', className)} />
    </Envoltura>
  )
}

export function Selector({ etiqueta, ayuda, error, opcional, className, children, ...resto }: SelectHTMLAttributes<HTMLSelectElement> & Extra) {
  const id = useId()
  return (
    <Envoltura etiqueta={etiqueta} ayuda={ayuda} error={error} id={resto.id ?? id} opcional={opcional}>
      <select id={resto.id ?? id} {...resto} className={unir(CAMPO, 'pr-9', error && 'border-error', className)}>
        {children}
      </select>
    </Envoltura>
  )
}

export function AreaTexto({ etiqueta, ayuda, error, opcional, className, ...resto }: TextareaHTMLAttributes<HTMLTextAreaElement> & Extra) {
  const id = useId()
  return (
    <Envoltura etiqueta={etiqueta} ayuda={ayuda} error={error} id={resto.id ?? id} opcional={opcional}>
      <textarea id={resto.id ?? id} rows={4} {...resto} className={unir(CAMPO, 'resize-y', error && 'border-error', className)} />
    </Envoltura>
  )
}

/** Panel blanco con el filete gris delgado del sistema de diseño. */
export function Tarjeta({ className, children, titulo, accion, icono }: { className?: string; children: ReactNode; titulo?: ReactNode; accion?: ReactNode; icono?: ReactNode }) {
  return (
    <section className={unir('panel-card rounded-[11px] border border-outline-variant bg-surface p-5 sm:p-6', className)}>
      {(titulo || accion) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-on-surface">
            {icono && <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-container-low">{icono}</span>}
            {titulo}
          </h2>
          {accion}
        </header>
      )}
      {children}
    </section>
  )
}

const ACENTOS = {
  violeta: 'bg-[#7752d7] text-white',
  naranja: 'bg-[#f27422] text-white',
  azul: 'bg-[#1688e8] text-white',
  rosa: 'bg-[#d94e9b] text-white',
} as const

/** Tarjeta de métrica compartida por las páginas del panel. */
export function Metrica({ titulo, valor, detalle, icono, tono = 'violeta', a }: {
  titulo: string
  valor: ReactNode
  detalle?: ReactNode
  icono: ReactNode
  tono?: keyof typeof ACENTOS
  a?: string
}) {
  const contenido = <>
    <span className={unir('kpi-icon absolute right-4 top-4 flex h-10 w-10 shrink-0 items-center justify-center rounded-[7px] shadow-sm', ACENTOS[tono])} aria-hidden="true">{icono}</span>
    <span className="block min-w-0 pr-12 text-[12px] font-medium text-on-surface-variant">{titulo}</span>
    <strong className="mt-1 block truncate text-[clamp(1.25rem,1.6vw,1.9rem)] leading-tight font-semibold tracking-[-0.045em] text-on-surface">{valor}</strong>
    <span className="mt-auto block truncate pt-3 text-[11px] text-on-surface-variant">{detalle ?? 'Datos actualizados'}</span>
  </>
  const clase = unir('kpi-card relative flex min-h-[126px] flex-col rounded-[9px] border border-outline-variant bg-surface px-5 py-[17px] text-left shadow-sm transition-[border-color,transform,box-shadow]', a && 'hover:-translate-y-0.5 hover:border-border-hover hover:shadow-md')
  return a ? <Link to={a} className={clase}>{contenido}</Link> : <div className={clase}>{contenido}</div>
}

const TONOS: Record<Tono, string> = {
  neutro: 'bg-surface-container text-text-secondary',
  info: 'bg-info-container text-on-info-container',
  exito: 'bg-success-container text-on-success-container',
  aviso: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
  violeta: 'bg-violet-container text-on-violet-container',
}

/* El estado va en un punto de color; la etiqueta es neutra, en blanco y negro. */
const PUNTOS: Record<Tono, string> = {
  neutro: 'bg-[#a1a1aa]',
  info: 'bg-[#111]',
  exito: 'bg-success',
  aviso: 'bg-warning',
  error: 'bg-error',
  violeta: 'bg-[#52525b]',
}

export function Insignia({ tono = 'neutro', children }: { tono?: Tono; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-outline-variant bg-surface px-2 py-[3px] text-xs font-semibold whitespace-nowrap text-on-surface">
      <span className={unir('h-1.5 w-1.5 shrink-0 rounded-full', PUNTOS[tono])} />
      {children}
    </span>
  )
}

export function Aviso({ tono = 'info', titulo, children, accion }: { tono?: 'info' | 'exito' | 'aviso' | 'error'; titulo?: string; children?: ReactNode; accion?: ReactNode }) {
  const Icono = tono === 'exito' ? CheckCircle2 : tono === 'info' ? Info : AlertCircle
  return (
    <div role={tono === 'error' ? 'alert' : 'status'} className={unir('flex items-start gap-3 rounded-[8px] px-4 py-3.5 text-sm', TONOS[tono])}>
      <Icono size={18} strokeWidth={2} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className={unir(titulo && 'mt-0.5', 'leading-relaxed opacity-90')}>{children}</div>}
      </div>
      {accion && <div className="shrink-0 self-center">{accion}</div>}
    </div>
  )
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-on-surface-variant">
      <LoaderCircle size={18} className="animate-spin" />
      {texto}
    </div>
  )
}

export function Vacio({ icono, titulo, texto, accion }: { icono?: ReactNode; titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="panel-empty flex flex-col items-center rounded-[11px] border border-dashed border-outline-variant px-6 py-12 text-center">
      {icono && <div className="mb-3 text-on-surface-variant">{icono}</div>}
      <p className="font-semibold text-on-surface">{titulo}</p>
      {texto && <p className="mt-1 max-w-md text-sm text-on-surface-variant">{texto}</p>}
      {accion && <div className="mt-5">{accion}</div>}
    </div>
  )
}

export function Encabezado({ titulo, descripcion, accion, volver }: { titulo: ReactNode; descripcion?: ReactNode; accion?: ReactNode; volver?: ReactNode }) {
  return (
    <header className="panel-heading mb-7 flex flex-col gap-4 border-b border-outline-variant pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {volver}
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-on-surface sm:text-[32px]">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-on-surface-variant">{descripcion}</p>}
      </div>
      {accion && <div className="flex shrink-0 flex-wrap gap-2">{accion}</div>}
    </header>
  )
}

export function Dialogo({ abierto, titulo, onCerrar, children, ancho = 'max-w-lg' }: { abierto: boolean; titulo: string; onCerrar: () => void; children: ReactNode; ancho?: string }) {
  useEffect(() => {
    if (!abierto) return
    const alPulsar = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', alPulsar)
    return () => document.removeEventListener('keydown', alPulsar)
  }, [abierto, onCerrar])
  if (!abierto) return null
  /* Se monta en <body>: así ningún contenedor de la página (con scroll,
     recorte o animación) puede encerrarlo ni cortarlo. */
  return createPortal(
    <div className="velo fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 pt-[8vh] sm:p-4 sm:pt-[10vh]" onMouseDown={onCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onMouseDown={(e) => e.stopPropagation()}
        className={unir('bajar flex max-h-[84vh] w-full flex-col overflow-hidden rounded-[9px] bg-surface sombra-modal', ancho)}
      >
        <header className="flex items-center justify-between gap-3 border-b border-outline-variant px-5 py-4">
          <h2 className="text-base font-semibold">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-[8px] p-1.5 text-on-surface-variant hover:bg-surface-hover">
            <X size={18} strokeWidth={2} />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

/** Filas «etiqueta: valor» para fichas de datos. */
export function Ficha({ filas }: { filas: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-outline-variant">
      {filas.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5 text-sm first:pt-0 last:pb-0">
          <dt className="text-on-surface-variant">{k}</dt>
          <dd className="min-w-0 break-words font-medium text-on-surface">{v || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export { unir }
