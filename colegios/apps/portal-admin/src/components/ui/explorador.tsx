import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Star,
  Ellipsis,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight,
  List,
  LayoutGrid,
  type LucideIcon,
} from 'lucide-react'
import { degradados, iniciales } from './explorador-utils'

/** Hash corto y estable; reparte los degradados de los avatares. */
function semillaTexto(texto: string) {
  let h = 0
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) >>> 0
  return h
}

/* ────────────────────────────────────────────────────────────
   Piezas comunes de los exploradores de Cursos y Aulas: misma
   barra de pestañas, mismos controles de tarjeta y la misma
   paginación, para que las dos páginas no se separen con el uso.
   ──────────────────────────────────────────────────────────── */

/** Pestaña de sección: rótulo con subrayado cuando está activa. */
export function Pestana({
  children,
  activa,
  onClick,
}: {
  children: React.ReactNode
  activa: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activa}
      className={`flex h-9 shrink-0 items-center whitespace-nowrap border-b-2 px-3 text-[11px] font-medium transition-colors ${
        activa
          ? 'border-on-surface text-on-surface'
          : 'border-transparent text-on-surface-variant hover:text-on-surface'
      }`}
    >
      {children}
    </button>
  )
}

/** Botón de la barra de acciones: píldora con icono y rótulo. */
export function ToolbarButton({
  icono: Icono,
  children,
  onClick,
  disabled = false,
  peligro = false,
}: {
  icono: LucideIcon
  children: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  peligro?: boolean
}) {
  // El fondo va dentro de cada tono para no encadenar dos utilidades bg-*
  const tono = peligro
    ? 'bg-surface text-error hover:bg-error-container'
    : 'bg-surface text-on-surface hover:bg-surface-container'

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-[34px] shrink-0 items-center gap-1.5 rounded-[7px] border border-outline-variant px-[15px] text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 ${tono}`}
    >
      <Icono size={14} strokeWidth={1.75} />
      {children}
    </button>
  )
}

/** Pie de paginación: anterior, números con elipsis y siguiente. */
export function Paginacion({
  pagina,
  total,
  onCambio,
  /** Separación superior; se anula cuando el pie ya la aporta. */
  className = 'mt-5',
}: {
  pagina: number
  total: number
  onCambio: (p: number) => void
  className?: string
}) {
  return (
    <div className={`flex shrink-0 items-center justify-center ${className}`}>
      <div className="flex items-center gap-1.5">
        <PageButton
          etiqueta="Página anterior"
          disabled={pagina === 1}
          onClick={() => onCambio(pagina - 1)}
        >
          <ChevronLeft size={15} strokeWidth={1.75} />
        </PageButton>

        {paginasVisibles(pagina, total).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="px-1 text-xs font-medium text-on-surface-variant">
              …
            </span>
          ) : (
            <PageButton
              key={p}
              etiqueta={`Página ${p}`}
              activo={p === pagina}
              onClick={() => onCambio(p)}
            >
              {p}
            </PageButton>
          )
        )}

        <PageButton
          etiqueta="Página siguiente"
          disabled={pagina === total}
          onClick={() => onCambio(pagina + 1)}
        >
          <ChevronRight size={15} strokeWidth={1.75} />
        </PageButton>
      </div>
    </div>
  )
}

/** Números de página con elipsis, al estilo 1 2 3 … 21. */
function paginasVisibles(actual: number, total: number): (number | '…')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)
  if (actual <= 3) return [1, 2, 3, '…', total]
  if (actual >= total - 2) return [1, '…', total - 2, total - 1, total]
  return [1, '…', actual, '…', total]
}

/** Botón redondo de paginación. */
function PageButton({
  children,
  etiqueta,
  activo = false,
  disabled = false,
  onClick,
}: {
  children: React.ReactNode
  etiqueta: string
  activo?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={etiqueta}
      aria-current={activo ? 'page' : undefined}
      className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs font-medium tabular-nums transition-colors disabled:pointer-events-none disabled:opacity-40 ${
        activo
          ? 'border-outline-variant bg-surface-container text-on-surface'
          : 'border-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
      }`}
    >
      {children}
    </button>
  )
}

/**
 * Barra superior de la tarjeta: selección y destacado a la izquierda, menú de
 * opciones a la derecha. Va fuera del botón que abre el detalle para no anidar
 * botones dentro de botones.
 */
export function ControlesTarjeta({
  etiqueta,
  elegido,
  favorito,
  onElegir,
  onFavorito,
  onVer,
  onEliminar,
  verTexto,
  eliminarTexto = 'Eliminar',
}: {
  etiqueta: string
  elegido: boolean
  favorito: boolean
  onElegir: () => void
  onFavorito: () => void
  /** Sin esta acción el menú no ofrece la opción de ver. */
  onVer?: () => void
  /** Sin esta acción el menú no ofrece la opción de eliminar. */
  onEliminar?: () => void
  verTexto?: string
  eliminarTexto?: string
}) {
  return (
    <div className="flex w-full shrink-0 items-center gap-2 pb-2">
      <input
        type="checkbox"
        checked={elegido}
        onChange={onElegir}
        aria-label={`Seleccionar ${etiqueta}`}
        className="h-4 w-4 cursor-pointer rounded-[5px] accent-primary"
      />

      <button
        type="button"
        onClick={onFavorito}
        aria-pressed={favorito}
        aria-label={favorito ? `Quitar ${etiqueta} de destacados` : `Destacar ${etiqueta}`}
        className={`transition-colors ${favorito ? 'text-warning' : 'text-on-surface-variant hover:text-on-surface'}`}
      >
        <Star size={15} strokeWidth={1.75} className={favorito ? 'fill-current' : ''} />
      </button>

      <MenuOpciones
        etiqueta={etiqueta}
        className="ml-auto"
        opciones={[
          ...(onVer ? [{ icono: Eye, label: verTexto ?? 'Ver', onClick: onVer }] : []),
          ...(onEliminar
            ? [
                {
                  icono: Trash2,
                  label: eliminarTexto,
                  onClick: onEliminar,
                  peligro: true,
                },
              ]
            : []),
        ]}
      />
    </div>
  )
}

export type OpcionMenu = {
  icono: LucideIcon
  label: string
  onClick: () => void
  peligro?: boolean
}

/** Alto aproximado de una opción; sirve para decidir si el menú abre hacia arriba. */
const ALTO_OPCION = 30

/**
 * Botón de tres puntos con su menú desplegable. Cierra al elegir o al salir.
 *
 * Con `flotante`, el panel se cuelga del `body` en posición fija: dentro de un
 * contenedor con scroll —una tabla ancha, por ejemplo— el menú quedaría
 * recortado por el borde, y así pasa por encima de todo.
 */
export function MenuOpciones({
  etiqueta,
  opciones,
  className = '',
  tamano = 15,
  flotante = false,
  tono = 'text-on-surface-variant hover:text-on-surface',
  disparador,
  deshabilitado = false,
}: {
  etiqueta: string
  opciones: OpcionMenu[]
  className?: string
  tamano?: number
  flotante?: boolean
  /** Color del glifo y su hover; por defecto acompaña al texto secundario. */
  tono?: string
  /**
   * Un botón con texto en lugar de los tres puntos —«Exportar ▾»—: su
   * contenido y sus clases. Abre el mismo menú.
   */
  disparador?: { contenido: React.ReactNode; className: string }
  deshabilitado?: boolean
}) {
  const [abierto, setAbierto] = useState(false)
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => {
      const destino = e.target as Node
      // El panel flotante vive fuera de `ref`, así que se comprueba aparte.
      if (ref.current?.contains(destino) || panel.current?.contains(destino)) return
      setAbierto(false)
    }
    document.addEventListener('mousedown', fuera)
    return () => document.removeEventListener('mousedown', fuera)
  }, [abierto])

  // Sigue al botón mientras el menú está abierto: si la página se desplaza o
  // cambia de tamaño, el panel se recoloca en vez de quedarse flotando solo.
  useEffect(() => {
    if (!abierto || !flotante) return

    const colocar = () => {
      const caja = boton.current?.getBoundingClientRect()
      if (!caja) return

      const alto = opciones.length * ALTO_OPCION + 8
      const cabeDebajo = caja.bottom + alto + 8 < window.innerHeight
      setPos({
        top: cabeDebajo ? caja.bottom + 6 : caja.top - alto - 6,
        right: window.innerWidth - caja.right,
      })
    }

    colocar()
    window.addEventListener('scroll', colocar, true)
    window.addEventListener('resize', colocar)
    return () => {
      window.removeEventListener('scroll', colocar, true)
      window.removeEventListener('resize', colocar)
    }
  }, [abierto, flotante, opciones.length])

  const items = opciones.map(opcion => (
    <MenuItem
      key={opcion.label}
      icono={opcion.icono}
      peligro={opcion.peligro}
      onClick={() => {
        setAbierto(false)
        opcion.onClick()
      }}
    >
      {opcion.label}
    </MenuItem>
  ))

  const estilo =
    'min-w-[132px] rounded-lg border border-outline-variant bg-surface p-1 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.3)]'

  /* Sin opciones no hay nada que ofrecer: mejor no mostrar un botón que abre
     un menú vacío. */
  if (opciones.length === 0) return null

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto(v => !v)}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={disparador ? undefined : `Opciones de ${etiqueta}`}
        disabled={deshabilitado}
        className={disparador ? disparador.className : `flex transition-colors ${tono}`}
      >
        {disparador ? disparador.contenido : <Ellipsis size={tamano} strokeWidth={1.75} />}
      </button>

      {abierto &&
        (flotante ? (
          pos &&
          createPortal(
            <div
              ref={panel}
              role="menu"
              style={{
                position: 'fixed',
                top: pos.top,
                right: pos.right,
                zIndex: 60,
              }}
              className={estilo}
            >
              {items}
            </div>,
            document.body
          )
        ) : (
          <div
            ref={panel}
            role="menu"
            className={`absolute right-0 top-full z-30 mt-1.5 ${estilo}`}
          >
            {items}
          </div>
        ))}
    </div>
  )
}

/* ────────────────────────────────────────────────────────────
   Selector de vista
   ──────────────────────────────────────────────────────────── */

export type Vista = 'grid' | 'lista'

/** Píldora animada: el fondo se desliza entre las dos vistas. */
export function SelectorVista({ vista, onCambio }: { vista: Vista; onCambio: (v: Vista) => void }) {
  return (
    <div className="relative flex h-[34px] w-[180px] shrink-0 items-center rounded-full bg-surface-container p-[3px]">
      <span
        aria-hidden
        className={`absolute inset-y-[3px] left-[3px] w-[calc(50%-3px)] rounded-full border border-outline-variant bg-surface shadow-[0_1px_4px_rgba(0,0,0,0.04)] transition-transform duration-[180ms] ease-out ${
          vista === 'grid' ? 'translate-x-full' : 'translate-x-0'
        }`}
      />
      {(
        [
          { key: 'lista', label: 'Lista', icono: List },
          { key: 'grid', label: 'Grid', icono: LayoutGrid },
        ] as const
      ).map(({ key, label, icono: Icono }) => (
        <button
          key={key}
          type="button"
          onClick={() => onCambio(key)}
          aria-pressed={vista === key}
          className={`relative z-10 flex h-full flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-colors ${
            vista === key ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <Icono size={14} strokeWidth={1.75} />
          {label}
        </button>
      ))}
    </div>
  )
}

/** Opción del menú de la tarjeta. */
function MenuItem({
  icono: Icono,
  children,
  onClick,
  peligro = false,
}: {
  icono: LucideIcon
  children: React.ReactNode
  onClick: () => void
  peligro?: boolean
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors ${
        peligro
          ? 'text-error hover:bg-error-container'
          : 'text-on-surface hover:bg-surface-container'
      }`}
    >
      <Icono size={13} strokeWidth={1.75} />
      {children}
    </button>
  )
}

/** Pila de avatares con iniciales y contador del resto. */
export function AvatarPila({
  nombres,
  restantes,
  /** Qué se cuenta; sin avatares la píldora lo dice entero. */
  etiqueta = 'alumnos',
}: {
  nombres: string[]
  restantes: number
  etiqueta?: string
}) {
  /* Sin nombres la píldora deja de ser «y N más» y pasa a ser el total: un
     «+6» suelto, sin discos al lado, se lee como «seis además de ninguno». */
  const soloCuenta = nombres.length === 0

  return (
    <span className="flex w-full items-center">
      <span className="flex -space-x-2">
        {nombres.map((nombre, i) => (
          <span
            key={`${nombre}-${i}`}
            title={nombre}
            className={`flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br text-[8px] font-bold text-white ring-2 ring-surface ${
              degradados[semillaTexto(nombre) % degradados.length]
            }`}
          >
            {iniciales(nombre)}
          </span>
        ))}
      </span>
      {restantes > 0 && (
        <span className="flex h-6 items-center rounded-full border border-outline-variant px-2 text-[9px] font-semibold tabular-nums text-on-surface-variant">
          {soloCuenta ? `${restantes} ${etiqueta}` : `+${restantes}`}
        </span>
      )}
    </span>
  )
}
