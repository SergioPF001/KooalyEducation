import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueleto del legajo del docente.
 *
 * No cubre la cabecera —la portada, el retrato, el nombre y las pestañas—
 * porque esos datos vienen de la sesión, que ya está en memoria cuando se
 * abre la página: taparlos sería fingir una espera que no existe. Lo que sí
 * llega por red es el legajo —código, cargo, especialidad, tutoría— y eso es
 * lo que se reemplaza.
 *
 * Los títulos de las tarjetas se escriben tal cual —«Información personal»,
 * «Datos docentes», «Tutoría a cargo»— porque son rótulos de la interfaz y no
 * datos: en gris quedarían tres cajas indistinguibles y quien espera no
 * sabría qué está esperando.
 */

/* Gemelo de `Field` + `Readonly` en pages/perfil/PerfilPage.tsx. */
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

/* Gemelo de `Card`: el mismo filete gris delgado, sin sombra. */
function TarjetaLegajoEsqueleto({
  titulo,
  campos,
  columnas = 'sm:grid-cols-2',
  className = '',
}: {
  titulo: string
  campos: number
  columnas?: string
  className?: string
}) {
  return (
    <div className={`rounded-2xl border border-outline-variant bg-surface p-6 ${className}`}>
      <div className="mb-5 border-b border-outline-variant pb-4">
        <h2 className="text-base font-semibold text-on-surface">{titulo}</h2>
      </div>
      <div className={`grid gap-4 ${columnas}`}>
        {Array.from({ length: campos }, (_, i) => (
          <CampoEsqueleto key={i} />
        ))}
      </div>
    </div>
  )
}

/** Las tarjetas de la pestaña General, en el mismo reparto que las de verdad. */
export function LegajoDocenteEsqueleto() {
  return (
    <ZonaEsqueleto que="tu legajo">
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <TarjetaLegajoEsqueleto titulo="Información personal" campos={5} />
        <TarjetaLegajoEsqueleto titulo="Datos docentes" campos={8} />
      </div>

      {/* La tutoría puede no existir —no todo docente es tutor—, y en ese caso
          la tarjeta trae una sola línea. Se finge el caso con tutoría, que es
          el alto mayor: encoger al cargar mueve menos que crecer. */}
      <TarjetaLegajoEsqueleto
        titulo="Tutoría a cargo"
        campos={6}
        columnas="sm:grid-cols-2 lg:grid-cols-3"
        className="mt-6"
      />
    </ZonaEsqueleto>
  )
}
