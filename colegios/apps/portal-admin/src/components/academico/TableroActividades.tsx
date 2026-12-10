import { useState } from 'react'
import { Check, Clock, ListChecks, type LucideIcon } from 'lucide-react'
import { plazoDe, type Actividad, type EstadoActividad } from '../../data/actividades'
import { degradados, iniciales } from '../ui/explorador-utils'
import { Chip } from './tabla'
import ActividadDetalle from './ActividadDetalle'

/* ────────────────────────────────────────────────────────────
   Tablero de actividades de un curso: lo que publicó el docente
   repartido en columnas por estado. Al elegir una tarjeta, su
   ficha reemplaza al tablero en la sección completa.
   ──────────────────────────────────────────────────────────── */

/** Ancho de una columna del tablero. */
const ANCHO_COLUMNA = 244

const columnas: {
  estado: EstadoActividad
  label: string
  /** Punto de color del encabezado. */
  punto: string
  /** Píldora con el conteo, en tono pálido. */
  conteo: string
}[] = [
  {
    estado: 'programada',
    label: 'Programadas',
    punto: 'bg-primary',
    conteo: 'bg-primary-container text-on-primary-container',
  },
  {
    estado: 'en-curso',
    label: 'En curso',
    punto: 'bg-warning',
    conteo: 'bg-warning-container text-warning',
  },
  {
    estado: 'revision',
    label: 'Por revisar',
    punto: 'bg-[#5B4BD1] dark:bg-[#B0A2FF]',
    conteo: 'bg-[#F1EEFF] text-[#5B4BD1] dark:bg-[#231E44] dark:text-[#B0A2FF]',
  },
  {
    estado: 'calificada',
    label: 'Calificadas',
    punto: 'bg-tertiary',
    conteo: 'bg-tertiary-container text-tertiary',
  },
]

export default function TableroActividades({
  actividades,
  curso,
  docente,
  pestanas,
  guardando,
  onGuardar,
  onPublicar,
  onCalificar,
}: {
  /** Actividades del curso, ya filtradas por lo buscado. */
  actividades: Actividad[]
  curso: string
  docente?: string
  /** Barra de pestañas que va entre el resumen y el tablero, si la hay. */
  pestanas?: React.ReactNode
  guardando: boolean
  onGuardar: (id: string, cambios: Partial<Actividad>) => void
  /** Devuelve la actividad a borrador, o vuelve a publicarla. */
  onPublicar: (id: string, publicada: boolean) => void
  /** Abre el libro de calificaciones de una actividad concreta. */
  onCalificar?: (actividadId: string) => void
}) {
  /** Id de la actividad abierta en la ficha. */
  const [abierta, setAbierta] = useState<string | null>(null)

  // La ficha se lee del tablero: al guardar, muestra ya los datos nuevos.
  const actividad = actividades.find(a => a.id === abierta) ?? null

  const porRevisar = actividades.filter(a => a.estado === 'revision').length

  // La ficha ocupa la sección completa: reemplaza al tablero mientras está
  // abierta y se vuelve a él con la flecha del encabezado.
  if (actividad) {
    return (
      <ActividadDetalle
        key={actividad.id}
        actividad={actividad}
        curso={curso}
        guardando={guardando}
        onGuardar={cambios => {
          onGuardar(actividad.id, cambios)
          setAbierta(null)
        }}
        onPublicar={publicada => {
          onPublicar(actividad.id, publicada)
          setAbierta(null)
        }}
        onCalificar={onCalificar ? () => onCalificar(actividad.id) : undefined}
        onCerrar={() => setAbierta(null)}
      />
    )
  }

  return (
    <>
      {/* Resumen de la sección */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 pb-3 pt-[18px]">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h2 className="text-[13px] font-semibold text-on-surface">Actividades</h2>
          <span className="text-[11px] font-medium text-on-surface-variant">
            {actividades.length === 1 ? '1 actividad' : `${actividades.length} actividades`}
            {docente ? ` · ${docente}` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Chip>
            <span className="tabular-nums">{porRevisar}</span> por revisar
          </Chip>
        </div>
      </div>

      {pestanas}

      {/* Tablero: las columnas se recorren a lo ancho dentro del marco */}
      <div className="mt-3 flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-auto rounded-[14px] border border-outline-variant bg-surface-container-low dark:bg-surface-container-lowest">
          <div className="flex items-start gap-4 p-4">
            {columnas.map(({ estado, label, punto, conteo }) => {
              const tarjetas = actividades.filter(a => a.estado === estado)
              return (
                <div
                  key={estado}
                  style={{ width: ANCHO_COLUMNA, minWidth: ANCHO_COLUMNA }}
                  className="flex shrink-0 flex-col gap-2"
                >
                  {/* Encabezado en píldora */}
                  <div className="flex h-[30px] shrink-0 items-center gap-2 rounded-full border border-outline-variant bg-surface px-3">
                    <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${punto}`} />
                    <p className="min-w-0 flex-1 truncate text-[11px] font-semibold text-on-surface">
                      {label}
                    </p>
                    <span
                      className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[9px] font-semibold tabular-nums ${conteo}`}
                    >
                      {tarjetas.length}
                    </span>
                  </div>

                  {tarjetas.map(tarjeta => (
                    <TarjetaActividad
                      key={tarjeta.id}
                      actividad={tarjeta}
                      onElegir={() => setAbierta(tarjeta.id)}
                    />
                  ))}

                  {tarjetas.length === 0 && (
                    <p className="rounded-[12px] border border-dashed border-outline-variant px-3 py-6 text-center text-[11px] font-medium text-on-surface-variant">
                      Sin actividades
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}

/** Tarjeta del tablero: tipo, título, y el pie con entregas, adjuntos y plazo. */
function TarjetaActividad({ actividad, onElegir }: { actividad: Actividad; onElegir: () => void }) {
  const { plazo, urgente } = plazoDe(actividad)

  return (
    <button
      type="button"
      onClick={onElegir}
      title={`Abrir ${actividad.titulo}`}
      className="w-full overflow-hidden rounded-[12px] text-left bg-surface shadow-sm dark:bg-surface-container-low dark:shadow-none transition-[transform,box-shadow] duration-150 hover:-translate-y-px hover:shadow-[0_4px_12px_-6px_rgba(0,0,0,0.25)]"
    >
      <div className="p-[11px]">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium text-on-surface-variant">{actividad.tipo}</p>
            <p className="mt-0.5 line-clamp-2 text-xs font-semibold leading-4 text-on-surface">
              {actividad.titulo}
            </p>
          </div>

          <span
            title={actividad.docente}
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[8px] font-bold text-white ${
              degradados[actividad.docente.length % degradados.length]
            }`}
          >
            {iniciales(actividad.docente)}
          </span>
        </div>

        <div className="mt-2.5 flex items-center gap-3 text-[10px] font-medium text-on-surface-variant">
          <Dato icono={ListChecks}>
            {actividad.entregas}/{actividad.total}
          </Dato>
          {actividad.calificadas > 0 && (
            <Dato icono={Check}>{actividad.calificadas}</Dato>
          )}
          <Dato icono={Clock} clase={urgente ? 'text-error' : ''}>
            {plazo}
          </Dato>
        </div>
      </div>
    </button>
  )
}

/** Dato del pie de la tarjeta: glifo fino y su valor. */
function Dato({
  icono: Icono,
  children,
  clase = '',
}: {
  icono: LucideIcon
  children: React.ReactNode
  clase?: string
}) {
  return (
    <span className={`flex items-center gap-1 whitespace-nowrap tabular-nums ${clase}`}>
      <Icono size={12} strokeWidth={1.75} className="shrink-0" />
      {children}
    </span>
  )
}
