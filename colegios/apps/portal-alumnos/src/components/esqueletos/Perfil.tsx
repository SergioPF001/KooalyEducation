import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueleto de las fichas del perfil.
 *
 * No cubre la cabecera —la portada, el retrato, el nombre y las pestañas—
 * porque esos datos vienen de la sesión, que ya está en memoria cuando se
 * abre la página: taparlos sería fingir una espera que no existe. Lo que sí
 * llega por red es la ficha del colegio, y eso es lo que se reemplaza.
 *
 * Los títulos de las tarjetas se escriben tal cual —«Información personal»,
 * «Colegio», «Apoderados»— porque son rótulos de la interfaz y no datos: en
 * gris quedarían tres cajas indistinguibles y quien espera no sabría qué está
 * esperando.
 */

/* Gemelo de `Field` + `Readonly` en pages/profile/PerfilPage.tsx. */
function CampoEsqueleto() {
  return (
    <div className="space-y-2">
      <span className="flex items-center gap-2">
        <Esqueleto className="h-4 w-4 rounded" />
        <Esqueleto className="h-3 w-24" />
      </span>
      {/* El alto del recuadro de solo lectura: py-2 sobre texto de 20px. */}
      <Esqueleto className="h-[38px] w-full rounded-[10px]" />
    </div>
  )
}

/* Gemelo de `Card`: sin borde, la sombra es la que dibuja el canto. */
function TarjetaFichaEsqueleto({
  titulo,
  className = '',
  children,
}: {
  titulo: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={`rounded-2xl border border-outline-variant bg-surface p-6 ${className}`}>
      <div className="mb-5 border-b border-outline-variant pb-4">
        <h2 className="text-base font-semibold text-on-surface">{titulo}</h2>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  )
}

/* Gemelo de `ApoderadoCard`: la persona arriba y sus tres campos debajo. */
function ApoderadoEsqueleto() {
  return (
    <div className="rounded-[12px] border border-outline-variant bg-surface-container-low/40 p-4">
      <div className="flex items-center gap-3">
        <Esqueleto className="h-[18px] w-[18px] rounded" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Esqueleto className="h-3.5 w-40" />
          <Esqueleto className="h-2.5 w-20" />
        </div>
      </div>

      <div className="mt-4 space-y-4">
        <CampoEsqueleto />
        <CampoEsqueleto />
        <CampoEsqueleto />
      </div>
    </div>
  )
}

/** Las tarjetas de la pestaña General, en el mismo reparto que las de verdad. */
export function FichaPerfilEsqueleto() {
  return (
    <ZonaEsqueleto que="tu ficha">
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <TarjetaFichaEsqueleto titulo="Información personal">
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <CampoEsqueleto key={i} />
            ))}
          </div>
        </TarjetaFichaEsqueleto>

        <TarjetaFichaEsqueleto titulo="Colegio">
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <CampoEsqueleto key={i} />
            ))}
          </div>
        </TarjetaFichaEsqueleto>
      </div>

      <TarjetaFichaEsqueleto titulo="Apoderados" className="mt-6">
        {/* Dos: padre y madre es el caso corriente. Si llega uno solo, la
            tarjeta encoge; si llegan tres, crece. Cualquiera de los dos
            movimientos es menor que arrancar sin nada. */}
        <div className="grid gap-4 lg:grid-cols-2">
          <ApoderadoEsqueleto />
          <ApoderadoEsqueleto />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <CampoEsqueleto key={i} />
          ))}
        </div>
      </TarjetaFichaEsqueleto>
    </ZonaEsqueleto>
  )
}
