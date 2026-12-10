import type { InputHTMLAttributes, ReactNode } from 'react'
import { Info, type LucideIcon } from 'lucide-react'
import { Esqueleto } from '@kooaly/api'

/* ────────────────────────────────────────────────────────────
   Piezas de los formularios largos del portal —alta de cuenta,
   alta de aula—: cada bloque lleva su rótulo con la explicación
   a la izquierda, la tarjeta con los campos al centro y, a la
   derecha, un índice que acompaña el desplazamiento.
   ──────────────────────────────────────────────────────────── */

export type SeccionForm = {
  id: string
  titulo: string
  icono: LucideIcon
  descripcion: string
}

/** Bloque: rótulo con su explicación a la izquierda y la tarjeta al centro. */
export function Seccion({
  id,
  titulo,
  descripcion,
  children,
}: {
  id: string
  titulo: string
  descripcion: string
  children: ReactNode
}) {
  return (
    <section
      id={id}
      className="grid scroll-mt-6 gap-5 border-t border-outline-variant py-8 first:border-t-0 first:pt-0 lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-10"
    >
      <div>
        <h2 className="text-[13px] font-bold text-on-surface">{titulo}</h2>
        <p className="mt-1.5 text-[11px] leading-4 text-on-surface-variant">{descripcion}</p>
      </div>

      <div className="flex flex-col gap-5 rounded-2xl bg-surface p-5">{children}</div>
    </section>
  )
}

/** Campo: rótulo, control y, si corresponde, el aviso de error. */
export function Campo({
  etiqueta,
  pista,
  error,
  id,
  className = '',
  actualizando = false,
  children,
}: {
  etiqueta: string
  pista?: string
  error?: string
  id?: string
  className?: string
  /**
   * Su valor acaba de cambiar desde afuera —la persona lo editó en su
   * perfil—: el control va en gris un instante, con su mismo alto, y aparece
   * con el valor nuevo. El rótulo se queda.
   */
  actualizando?: boolean
  children: ReactNode
}) {
  return (
    <div id={id} className={`flex scroll-mt-24 flex-col gap-1.5 ${className}`}>
      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-on-surface">
        {etiqueta}
        {pista && (
          <span title={pista} className="flex text-on-surface-variant">
            <Info size={12} strokeWidth={2} />
          </span>
        )}
      </label>

      {actualizando ? <Esqueleto className="h-11 w-full rounded-[7px]" /> : children}

      {error && <span className="text-[10px] font-medium text-error">{error}</span>}
    </div>
  )
}

/** Campo de texto: alto y radio a juego con `SelectMenu`. */
export function Entrada({
  icono: Icono,
  error = false,
  accion,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  icono?: LucideIcon
  error?: boolean
  /** Control que va pegado al borde derecho, como el ojo de la contraseña. */
  accion?: ReactNode
}) {
  return (
    <div
      className={`flex h-11 items-center gap-2.5 rounded-[7px] border bg-surface px-4 transition-colors focus-within:border-primary ${
        error ? 'border-error' : 'border-outline-variant'
      } ${className}`}
    >
      {Icono && <Icono size={15} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />}
      <input
        {...props}
        className="min-w-0 flex-1 bg-transparent text-xs text-on-surface outline-none placeholder:text-on-surface-variant [&::-ms-reveal]:hidden"
      />
      {accion}
    </div>
  )
}

/** Casilla con título y explicación debajo. */
export function Casilla({
  marcada,
  onCambio,
  titulo,
  descripcion,
}: {
  marcada: boolean
  onCambio: () => void
  titulo: string
  descripcion: string
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 py-1.5">
      <input
        type="checkbox"
        checked={marcada}
        onChange={onCambio}
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded-[5px] accent-primary"
      />
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold text-on-surface">{titulo}</span>
        <span className="mt-0.5 block text-[11px] leading-4 text-on-surface-variant">
          {descripcion}
        </span>
      </span>
    </label>
  )
}

/** Opción única dentro de un grupo. */
export function Radio({
  nombre,
  marcado,
  onCambio,
  titulo,
}: {
  nombre: string
  marcado: boolean
  onCambio: () => void
  titulo: string
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 py-1.5">
      <input
        type="radio"
        name={nombre}
        checked={marcado}
        onChange={onCambio}
        className="h-4 w-4 shrink-0 cursor-pointer accent-primary"
      />
      <span className="text-[11px] font-semibold text-on-surface">{titulo}</span>
    </label>
  )
}

/** Índice del formulario: acompaña el desplazamiento y salta a cada bloque. */
export function IndiceFormulario({
  secciones,
  activa,
}: {
  secciones: SeccionForm[]
  activa: string
}) {
  return (
    <aside className="lg:w-[212px] lg:shrink-0">
      <nav className="rounded-2xl bg-surface p-1.5 lg:sticky lg:top-0">
        {secciones.map(({ id, titulo, icono: Icono }) => {
          const activo = activa === id

          return (
            <button
              key={id}
              type="button"
              onClick={() =>
                document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              aria-current={activo ? 'true' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[11px] transition-colors ${
                activo
                  ? 'bg-surface-container font-bold text-on-surface'
                  : 'font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <Icono size={14} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
              {titulo}
            </button>
          )
        })}
      </nav>
    </aside>
  )
}
