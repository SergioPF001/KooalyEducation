import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'

/* ── Piezas de la barra del visor ─────────────────────────────────────────
   Botones de herramienta con su rótulo flotante, menús desplegables y las
   pestañas del panel. Viven aparte del visor porque la barra, el panel de
   búsqueda y el lateral los comparten, y juntos el archivo del visor pasaba a
   leerse como un catálogo de botones. */

type Alineacion = 'inicio' | 'centro' | 'fin'

const POSICION: Record<Alineacion, string> = {
  inicio: 'left-0',
  centro: 'left-1/2 -translate-x-1/2',
  fin: 'right-0',
}

const BOTON =
  'flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40'
const REPOSO =
  'text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:hover:bg-transparent'
const ACTIVO = 'bg-primary-container text-primary'

/**
 * Rótulo que aparece bajo un botón al pasar el mouse o al llegar con el
 * teclado. Espera medio segundo antes de mostrarse: recorrer la barra con el
 * puntero no debe ir encendiendo rótulos a su paso.
 *
 * Es decorativo para el lector de pantalla —el botón ya lleva `aria-label`—,
 * por eso va oculto a la accesibilidad.
 */
function Pista({
  texto,
  alinear,
  oculta,
}: {
  texto: string
  alinear: Alineacion
  oculta: boolean
}) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute top-full z-40 mt-1.5 whitespace-nowrap rounded-md bg-inverse-surface px-2 py-1 text-[11px] font-semibold leading-4 text-inverse-on-surface opacity-0 shadow-md transition-opacity duration-150 ${
        oculta
          ? ''
          : 'group-hover/boton:opacity-100 group-hover/boton:delay-500 group-has-[:focus-visible]/boton:opacity-100'
      } ${POSICION[alinear]}`}
    >
      {texto}
    </span>
  )
}

export function BotonHerramienta({
  etiqueta,
  onClick,
  activo,
  deshabilitado = false,
  alinear = 'centro',
  children,
}: {
  etiqueta: string
  onClick: () => void
  /** Solo en los que se prenden y apagan: pinta el estado y lo anuncia. */
  activo?: boolean
  deshabilitado?: boolean
  alinear?: Alineacion
  children: ReactNode
}) {
  return (
    <span className="group/boton relative inline-flex shrink-0">
      <button
        type="button"
        onClick={onClick}
        disabled={deshabilitado}
        aria-label={etiqueta}
        aria-pressed={activo}
        className={`${BOTON} ${activo ? ACTIVO : REPOSO}`}
      >
        {children}
      </button>
      <Pista texto={etiqueta} alinear={alinear} oculta={deshabilitado} />
    </span>
  )
}

/**
 * Botón que despliega un menú debajo. Se cierra al elegir, con Escape o al
 * pulsar fuera, igual que el menú de estado del lector.
 *
 * El contenido llega como función para que cada opción decida si cierra el
 * menú: girar la página, por ejemplo, lo deja abierto para poder girar otra
 * vez sin volver a buscarlo.
 */
export function MenuDesplegable({
  etiqueta,
  disparador,
  alinear = 'inicio',
  ancho = 'w-60',
  deshabilitado = false,
  children,
}: {
  etiqueta: string
  disparador: ReactNode
  alinear?: 'inicio' | 'fin'
  ancho?: string
  deshabilitado?: boolean
  children: (cerrar: () => void) => ReactNode
}) {
  const [abierto, setAbierto] = useState(false)
  const envoltorio = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => {
      if (!envoltorio.current?.contains(e.target as Node)) setAbierto(false)
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false)
    }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto])

  const cerrar = () => setAbierto(false)

  return (
    <span ref={envoltorio} className="group/boton relative inline-flex shrink-0">
      <button
        type="button"
        onClick={() => setAbierto(v => !v)}
        disabled={deshabilitado}
        aria-label={etiqueta}
        aria-haspopup="menu"
        aria-expanded={abierto}
        className={`${BOTON} ${abierto ? 'bg-surface-container text-on-surface' : REPOSO}`}
      >
        {disparador}
      </button>
      <Pista texto={etiqueta} alinear={alinear} oculta={abierto || deshabilitado} />

      <div
        role="menu"
        aria-label={etiqueta}
        className={`absolute top-full z-50 mt-2 ${
          alinear === 'fin' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'
        } ${ancho} overflow-hidden rounded-[14px] border border-outline-variant bg-surface p-1.5 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)] transition-[opacity,transform,visibility] duration-150 ease-out ${
          abierto ? 'visible scale-100 opacity-100' : 'invisible scale-95 opacity-0'
        }`}
      >
        {children(cerrar)}
      </div>
    </span>
  )
}

/** Grupo del menú con su rótulo; desde el segundo, separado por una línea. */
export function SeccionMenu({
  titulo,
  primera = false,
  children,
}: {
  titulo: string
  primera?: boolean
  children: ReactNode
}) {
  return (
    <div className={primera ? '' : 'mt-1 border-t border-outline-variant pt-1'}>
      <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase leading-4 tracking-wider text-on-surface-variant">
        {titulo}
      </p>
      {children}
    </div>
  )
}

/**
 * Una opción. Con `activa` marca la vigente —es una de varias, o una casilla
 * con `casilla`—; sin ella es una acción suelta.
 */
export function OpcionMenu({
  icono,
  rotulo,
  activa,
  casilla = false,
  onClick,
}: {
  icono?: ReactNode
  rotulo: string
  activa?: boolean
  casilla?: boolean
  onClick: () => void
}) {
  const rol =
    activa === undefined ? 'menuitem' : casilla ? 'menuitemcheckbox' : 'menuitemradio'

  return (
    <button
      type="button"
      role={rol}
      aria-checked={activa}
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
    >
      {icono && <span className="flex shrink-0 text-on-surface-variant">{icono}</span>}
      <span className="min-w-0 flex-1 truncate text-[13px] font-medium leading-4 text-on-surface">
        {rotulo}
      </span>
      {activa && <Check size={14} strokeWidth={2.25} className="shrink-0 text-primary" />}
    </button>
  )
}

export function Divisor() {
  return <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-outline-variant" />
}

/**
 * Píldora de pestañas: el fondo se desliza hasta la elegida en vez de
 * encenderse y apagarse. Es la misma que `PillOpciones` de los portales,
 * repetida aquí porque el paquete no puede importar de una aplicación.
 */
export function Pestanas<T extends string>({
  opciones,
  valor,
  onCambio,
  etiqueta,
}: {
  opciones: readonly { id: T; label: string }[]
  valor: T
  onCambio: (valor: NoInfer<T>) => void
  etiqueta: string
}) {
  const indice = Math.max(
    opciones.findIndex(o => o.id === valor),
    0
  )
  const columnas = opciones.length

  return (
    <div
      role="tablist"
      aria-label={etiqueta}
      style={{ gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))` }}
      className="relative grid h-9 w-full items-center rounded-full border border-outline-variant bg-surface-container p-[3px]"
    >
      <span
        aria-hidden
        style={{
          width: `calc((100% - 6px) / ${columnas})`,
          transform: `translateX(${indice * 100}%)`,
        }}
        className="absolute inset-y-[3px] left-[3px] rounded-full border border-outline-variant bg-surface shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.28,0.64,1)] motion-reduce:transition-none"
      />

      {opciones.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={id === valor}
          onClick={() => onCambio(id)}
          className={`relative z-10 flex h-full items-center justify-center truncate rounded-full px-2 text-[13px] font-semibold outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-primary ${
            id === valor ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
