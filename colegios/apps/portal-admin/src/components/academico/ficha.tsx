/* ────────────────────────────────────────────────────────────
   Piezas comunes de las fichas —la de una actividad y las de
   configuración de un aula o un curso—: los bloques con rótulo,
   los campos y la altura de los controles, para que todas se
   vean iguales.
   ──────────────────────────────────────────────────────────── */

/** Controles de una línea: misma altura en toda la ficha. */
export const control =
  'h-[30px] w-full rounded-[7px] border border-outline-variant bg-surface px-3 text-[11px] font-medium text-on-surface outline-none transition-colors focus:border-primary'

/* Los botones del encabezado salen de `components/ui/boton`: son los mismos
   que en el resto del panel, así que no tienen por qué definirse aquí. */

/** Bloque de la ficha: rótulo con línea inferior y su contenido. */
export function Seccion({
  titulo,
  children,
  ultima = false,
}: {
  titulo: string
  children: React.ReactNode
  /** La última de la columna no lleva separación inferior. */
  ultima?: boolean
}) {
  return (
    <section className={ultima ? '' : 'mb-4'}>
      <p className="mb-2.5 border-b border-outline-variant pb-1.5 text-[11px] font-semibold text-on-surface">
        {titulo}
      </p>
      {children}
    </section>
  )
}

/** Campo con rótulo arriba; mantiene alineados los controles de una columna. */
export function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block pl-1 text-[10px] font-medium text-on-surface-variant">
        {rotulo}
      </span>
      {children}
    </label>
  )
}
