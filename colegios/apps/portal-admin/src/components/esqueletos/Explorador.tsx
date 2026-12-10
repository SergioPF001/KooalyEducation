import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueletos de los exploradores —aulas y cursos— y del carrusel de tarjetas
 * que los encabeza.
 *
 * Las dos cuadrículas comparten anatomía: una tarjeta con los controles
 * arriba, el nombre debajo, unas píldoras y un pie con el dato de cabecera.
 * Por eso hay un solo esqueleto para las dos, con el texto del pie regulable.
 */

/* ── Tarjeta de la cuadrícula ────────────────────────────────
   Gemela de `AulaTarjeta` en components/aulas/AulasExplorer.tsx y de la del
   explorador de cursos: `rounded-xl`, borde de 1px y `p-3`. La celda mide
   184px de alto, que es lo que le pasa `estiloFilas`. */
function TarjetaExploradorEsqueleto() {
  return (
    <article className="flex h-[184px] flex-col rounded-xl p-3 bg-surface shadow-sm dark:bg-surface-container-low dark:shadow-none">
      {/* Controles: casilla a la izquierda y tres glifos a la derecha */}
      <div className="flex items-center justify-between gap-2">
        <Esqueleto className="h-4 w-4 rounded" />
        <span className="flex items-center gap-1">
          <Esqueleto className="h-6 w-6 rounded-[7px]" />
          <Esqueleto className="h-6 w-6 rounded-[7px]" />
        </span>
      </div>

      {/* Nombre, a dos renglones */}
      <div className="flex flex-col gap-1.5 pt-2">
        <Esqueleto className="h-3 w-[85%]" />
        <Esqueleto className="h-3 w-[55%]" />
      </div>

      {/* Las píldoras de los cursos */}
      <div className="mt-2 flex items-center gap-1 overflow-hidden">
        <Esqueleto className="h-[19px] w-16 rounded-full" />
        <Esqueleto className="h-[19px] w-20 rounded-full" />
      </div>

      {/* Pie: matriculados y tutor */}
      <div className="mt-auto flex flex-col gap-1.5">
        <Esqueleto className="h-2.5 w-24" />
        <Esqueleto className="h-2.5 w-32" />
      </div>
    </article>
  )
}

/**
 * La cuadrícula del explorador.
 *
 * Mismas columnas que la de verdad —`minmax(196px,1fr)` y `gap-4`— para que
 * el reparto no cambie al llegar los datos. No se le pasa `estiloFilas`: ese
 * alto lo calcula el explorador midiendo su propio panel, y el esqueleto vive
 * dentro de ese mismo panel, así que le alcanza con el alto fijo de la
 * tarjeta.
 */
export function CuadriculaExploradorEsqueleto({
  que = 'las aulas',
  tarjetas = 12,
}: {
  que?: string
  tarjetas?: number
}) {
  return (
    <ZonaEsqueleto
      que={que}
      className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-[18px] [grid-template-columns:repeat(auto-fill,minmax(196px,1fr))]"
    >
      {Array.from({ length: tarjetas }, (_, i) => (
        <TarjetaExploradorEsqueleto key={i} />
      ))}
    </ZonaEsqueleto>
  )
}

/* ── Carrusel ────────────────────────────────────────────────
   Gemelo de `TarjetaCuenta` en components/cuentas/CarruselCuentas.tsx: el
   disco de iniciales al centro, el nombre debajo y el vínculo al pie. El
   ancho mínimo de la tarjeta es 168px, el mismo `ANCHO_MIN` de allá. */
export function CarruselEsqueleto({ tarjetas = 8 }: { tarjetas?: number }) {
  return (
    <section aria-label="Cuentas destacadas">
      <div className="mb-2.5 flex items-center justify-between">
        <Esqueleto className="h-2.5 w-52" />
        <span className="flex items-center gap-0.5">
          <Esqueleto className="h-7 w-7 rounded-[7px]" />
          <Esqueleto className="h-7 w-7 rounded-[7px]" />
        </span>
      </div>

      <ZonaEsqueleto que="las cuentas" className="flex gap-3.5 overflow-hidden py-2">
        {Array.from({ length: tarjetas }, (_, i) => (
          <article
            key={i}
            className="flex w-[168px] shrink-0 flex-col rounded-xl p-3 bg-surface shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <Esqueleto className="h-4 w-4 rounded" />
              <Esqueleto className="h-6 w-6 rounded-[7px]" />
            </div>

            <div className="flex flex-col items-center pb-1 pt-2">
              <Esqueleto className="h-14 w-14 rounded-full" />
              <Esqueleto className="mt-3 h-3 w-28" />
              <Esqueleto className="mt-1.5 h-2.5 w-20" />
            </div>
          </article>
        ))}
      </ZonaEsqueleto>
    </section>
  )
}

/* ── Contactos de mensajería ─────────────────────────────────
   Gemela de `TarjetaContacto`: la persona arriba y, debajo, una línea por
   cada dato de contacto —vínculo, correo, teléfono y último mensaje—. Las
   tarjetas van sueltas sobre el lienzo, sin marco que las agrupe. */
export function ContactosEsqueleto({ tarjetas = 12 }: { tarjetas?: number }) {
  return (
    <ZonaEsqueleto
      que="los contactos"
      className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(224px,1fr))]"
    >
      {Array.from({ length: tarjetas }, (_, i) => (
        <article key={i} className="rounded-[14px] bg-surface">
          <div className="flex w-full flex-col gap-3.5 p-3.5">
            {/* Quién es */}
            <span className="flex min-w-0 items-center gap-2.5 pr-7">
              <Esqueleto className="h-10 w-10 rounded-full" />
              <span className="min-w-0 flex-1 space-y-1.5">
                <Esqueleto className="h-3 w-[80%]" />
                <Esqueleto className="h-2.5 w-[55%]" />
              </span>
            </span>

            {/* Cómo llegarle: cuatro líneas de glifo y valor */}
            <span className="flex flex-col gap-2">
              {['w-24', 'w-32', 'w-20', 'w-28'].map((ancho, j) => (
                <span key={j} className="flex items-center gap-2">
                  <Esqueleto className="h-3.5 w-3.5 rounded" />
                  <Esqueleto className={`h-2.5 ${ancho}`} />
                </span>
              ))}
            </span>
          </div>
        </article>
      ))}
    </ZonaEsqueleto>
  )
}

/* ── Banco de trabajo del aula ───────────────────────────────
   Gemelo de `AulaWorkspace`: el rail de aulas por nivel a la izquierda y, a
   la derecha, el carrusel de cursos sobre la nómina. Es lo que llena la
   sección «Aulas» del tablero, que es lo más alto de esa pantalla: sin
   esqueleto, el inicio abre con medio metro de hueco blanco. */
export function AulaWorkspaceEsqueleto() {
  return (
    <ZonaEsqueleto que="las aulas" className="flex flex-col gap-[18px] lg:flex-row">
      {/* Rail de aulas */}
      <aside className="w-full shrink-0 rounded-[18px] bg-surface-container-low p-3 lg:w-[190px]">
        <div className="flex items-center justify-between gap-2 px-2 pb-2">
          <p className="text-[11px] font-semibold text-on-surface-variant">Aulas</p>
          <Esqueleto className="h-[15px] w-[15px] rounded" />
        </div>

        {/* Tres niveles —Inicial, Primaria y Secundaria— con sus aulas */}
        <div className="flex gap-3 overflow-hidden pb-1 lg:block lg:space-y-3 lg:pb-0">
          {[3, 4, 3].map((cuantas, nivel) => (
            <div key={nivel} className="shrink-0 lg:shrink">
              <Esqueleto className="mx-3 mb-1.5 hidden h-2.5 w-16 lg:block" />
              <ul className="flex gap-1 lg:block lg:space-y-0.5">
                {Array.from({ length: cuantas }, (_, i) => (
                  <li key={i} className="shrink-0 lg:shrink">
                    <Esqueleto className="h-[34px] w-[150px] rounded-full lg:w-full" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </aside>

      {/* Cursos del aula + nómina */}
      <div className="min-w-0 flex-1 space-y-[14px]">
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => (
            <Esqueleto key={i} className="h-[84px] w-[190px] rounded-xl" />
          ))}
        </div>

        <div className="overflow-hidden rounded-xl bg-surface">
          {/* Cabecera de la nómina */}
          <div className="flex h-[42px] items-center gap-4 border-b border-outline-variant px-4">
            {['w-24', 'w-16', 'w-32', 'w-20', 'w-16'].map((ancho, i) => (
              <Esqueleto key={i} className={`h-2.5 ${ancho}`} />
            ))}
          </div>

          {Array.from({ length: 6 }, (_, i) => (
            <div
              key={i}
              className="flex h-[46px] items-center gap-4 border-b border-outline-variant/60 px-4 last:border-b-0"
            >
              <span className="flex flex-1 items-center gap-2">
                <Esqueleto className="h-[15px] w-[15px] rounded-full" />
                <Esqueleto className="h-3 w-40" />
              </span>
              <Esqueleto className="h-3 w-16" />
              <Esqueleto className="h-3 w-32" />
              <Esqueleto className="h-3 w-20" />
              <Esqueleto className="h-[22px] w-16 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </ZonaEsqueleto>
  )
}
