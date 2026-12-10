import { type CSSProperties, type ReactNode } from 'react'
import { Coffee, Radio, UserRound, UtensilsCrossed } from 'lucide-react'

export type ModalidadHorario = 'presencial' | 'virtual'
export type ColorHorario =
  | 'blue'
  | 'green'
  | 'purple'
  | 'orange'
  | 'red'
  | 'cyan'
  | 'yellow'
  | 'pink'
  | 'teal'

export interface BloqueCalendarioHorario {
  id: string
  titulo: string
  docente?: string | null
  dia: number | null
  inicio: number
  fin: number
  tipo: 'clase' | 'receso' | 'almuerzo'
  modalidad?: ModalidadHorario
  color?: ColorHorario
  enVivo?: boolean
}

const COLORES_SOLIDOS: Record<ColorHorario, string> = {
  blue: '#2563EB',
  green: '#15803D',
  purple: '#7C3AED',
  orange: '#C2410C',
  red: '#DC2626',
  cyan: '#0E7490',
  yellow: '#A16207',
  pink: '#BE185D',
  teal: '#0F766E',
}

const COLOR_VIRTUAL = '#B31D64'

const aHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`

const VENTANA = {
  inicio: 7 * 60,
  fin: 21 * 60,
  /** Incluye las 21:00 para rotular también el borde final de la jornada. */
  horas: Array.from({ length: 15 }, (_, indice) => (7 + indice) * 60),
}

const posicionEn = (minutos: number, ventana: { inicio: number; fin: number }) =>
  ((minutos - ventana.inicio) / (ventana.fin - ventana.inicio)) * 100

const mismoDia = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

export function CalendarioHorarioSemanal<T extends BloqueCalendarioHorario>({
  bloques,
  dias,
  fechas,
  hoy,
  altoHora = 112,
  minWidth = 720,
  acciones,
  envolverTarjeta,
}: {
  bloques: readonly T[]
  dias: readonly string[]
  fechas?: readonly Date[]
  hoy?: Date
  altoHora?: number
  minWidth?: number
  acciones?: (bloque: T) => ReactNode
  envolverTarjeta?: (bloque: T, tarjeta: ReactNode) => ReactNode
}) {
  const ventana = VENTANA
  const columnaHoy = hoy && fechas ? fechas.findIndex(fecha => mismoDia(fecha, hoy)) : -1
  const anchoDia = 100 / dias.length
  const columnas = { gridTemplateColumns: `58px repeat(${dias.length}, 1fr)` }
  const altoCabecera = 48

  return (
    /* Las mismas esquinas que el selector de semana que va encima: los dos
       son el mismo control partido en dos piezas, y con una recortada y la
       otra a escuadra no se leen como tal.

       El recorte va acá y no en cada portal porque las celdas de dentro
       llevan su propio fondo blanco: sin él, sus esquinas cuadradas asoman
       por debajo del radio. No rompe el encabezado pegajoso —el contenedor
       de scroll que le sirve de referencia es el `overflow-x-auto` de abajo,
       que ya existía—. */
    <div className="overflow-hidden rounded-[7px] bg-white dark:bg-surface">
      <div className="overflow-x-auto overflow-y-clip pb-2">
        <div
          className="flex flex-col bg-white dark:bg-surface"
          style={{ minWidth, height: altoCabecera + ((ventana.fin - ventana.inicio) / 60) * altoHora }}
        >
          <div
            className="sticky top-0 z-20 grid shrink-0 bg-white dark:bg-surface"
            style={{ ...columnas, height: altoCabecera }}
          >
            <div aria-hidden className="bg-white dark:bg-surface" />
            {dias.map((dia, indice) => {
              const fecha = fechas?.[indice]
              const esHoy = indice === columnaHoy
              return (
                <div
                  key={dia}
                  className={`flex items-center justify-center gap-2 border-b border-l border-outline-variant bg-white px-2 text-xs font-semibold dark:bg-surface ${
                    indice < dias.length - 1 ? 'border-r border-outline-variant' : ''
                  } ${esHoy ? 'text-primary' : 'text-on-surface'}`}
                >
                  <span className="truncate">{dia}</span>
                  {fecha && (
                    <span
                      className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 tabular-nums ${
                        esHoy ? 'bg-action text-on-action' : 'text-on-surface-variant'
                      }`}
                    >
                      {fecha.getDate()}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          <div className="grid min-h-0 flex-1 bg-white dark:bg-surface" style={columnas}>
            <div className="relative bg-white dark:bg-surface">
              {ventana.horas.map((hora, indice) => (
                <span
                  key={hora}
                  style={{ top: `${posicionEn(hora, ventana)}%` }}
                  className={`absolute inset-x-0 flex -translate-y-1/2 items-center justify-end gap-1.5 text-[10px] font-medium tabular-nums text-black dark:text-on-surface ${
                    indice > 0 ? '' : 'mt-2'
                  }`}
                >
                  {aHora(hora)}
                  <span aria-hidden className="w-2.5 border-t border-outline-variant" />
                </span>
              ))}
            </div>

            <div className="relative" style={{ gridColumn: `span ${dias.length}` }}>
              <div aria-hidden className="absolute inset-y-0 left-0 border-l border-outline-variant" />
              {ventana.horas.slice(1).map(hora => (
                <div
                  key={hora}
                  aria-hidden
                  style={{ top: `${posicionEn(hora, ventana)}%` }}
                  className="absolute inset-x-0 border-t border-outline-variant"
                />
              ))}
              {ventana.horas.slice(0, -1).map(hora => (
                <div
                  key={`${hora}-media`}
                  aria-hidden
                  style={{ top: `${posicionEn(hora + 30, ventana)}%` }}
                  className="absolute inset-x-0 border-t border-dashed border-outline-variant/70"
                />
              ))}
              {dias.slice(1).map((dia, indice) => (
                <div
                  key={dia}
                  aria-hidden
                  style={{ left: `${(indice + 1) * anchoDia}%` }}
                  className="absolute inset-y-0 border-l border-outline-variant"
                />
              ))}
              {columnaHoy >= 0 && (
                <div
                  aria-hidden
                  style={{ left: `${columnaHoy * anchoDia}%`, width: `${anchoDia}%` }}
                  className="absolute inset-y-0 bg-brand-a5"
                />
              )}

              {bloques.map(bloque => (
                <BloqueHorario
                  key={bloque.id}
                  bloque={bloque}
                  ventana={ventana}
                  anchoDia={anchoDia}
                  acciones={acciones?.(bloque)}
                  envolverTarjeta={envolverTarjeta}
                />
              ))}

              {hoy && columnaHoy >= 0 && (
                <LineaActual
                  hoy={hoy}
                  columna={columnaHoy}
                  anchoDia={anchoDia}
                  ventana={ventana}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function BloqueHorario<T extends BloqueCalendarioHorario>({
  bloque,
  ventana,
  anchoDia,
  acciones,
  envolverTarjeta,
}: {
  bloque: T
  ventana: { inicio: number; fin: number }
  anchoDia: number
  acciones?: ReactNode
  envolverTarjeta?: (bloque: T, tarjeta: ReactNode) => ReactNode
}) {
  const ubicacion: CSSProperties = {
    top: `${posicionEn(bloque.inicio, ventana)}%`,
    height: `${posicionEn(bloque.fin, ventana) - posicionEn(bloque.inicio, ventana)}%`,
    left: bloque.dia === null ? '0%' : `${bloque.dia * anchoDia}%`,
    width: bloque.dia === null ? '100%' : `${anchoDia}%`,
  }

  if (bloque.tipo !== 'clase') {
    const Icono = bloque.tipo === 'receso' ? Coffee : UtensilsCrossed
    const fondo = bloque.tipo === 'receso' ? '#B45309' : '#0F766E'
    return (
      <div style={ubicacion} className="absolute p-[3px]">
        <div
          style={{ backgroundColor: fondo }}
          className="relative flex h-full items-center gap-2.5 overflow-hidden rounded-[7px] border border-black/5 px-3 text-white shadow-[0_2px_8px_rgba(15,23,42,0.12)]"
        >
          <span className="inline-flex h-[18px] shrink-0 items-center gap-1 rounded-full bg-white px-2 text-[9px] font-bold text-slate-800">
            <Icono size={10} strokeWidth={2} />
            {bloque.tipo === 'receso' ? 'Descanso' : 'Pausa'}
          </span>
          <span className="truncate text-[11px] font-bold text-white">{bloque.titulo}</span>
          <span className="shrink-0 text-[10px] font-semibold tabular-nums text-white/90">
            {aHora(bloque.inicio)} – {aHora(bloque.fin)}
          </span>
          {acciones && <span className="ml-auto shrink-0 text-white">{acciones}</span>}
        </div>
      </div>
    )
  }

  const modalidad = bloque.modalidad ?? 'presencial'
  const fondo = modalidad === 'virtual' ? COLOR_VIRTUAL : COLORES_SOLIDOS[bloque.color ?? 'blue']
  const tarjeta = (
    <div
      title={`${bloque.titulo} · ${aHora(bloque.inicio)} – ${aHora(bloque.fin)}${bloque.docente ? ` · ${bloque.docente}` : ''}`}
      style={{ backgroundColor: fondo }}
      className="group/tarjeta relative flex h-full min-h-0 flex-col overflow-hidden rounded-[7px] border border-black/5 px-2 py-1 text-white shadow-[0_2px_8px_rgba(15,23,42,0.12)] transition-transform duration-200 hover:-translate-y-px hover:shadow-[0_7px_16px_rgba(15,23,42,0.20)]"
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="inline-flex h-4 shrink-0 items-center gap-1 rounded-full bg-white px-1.5 text-[8px] font-bold text-slate-800">
          {modalidad === 'virtual' && <Radio size={9} strokeWidth={2.4} />}
          {modalidad === 'virtual' ? 'Virtual' : 'Presencial'}
        </span>
        {bloque.enVivo && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-black/20 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            En vivo
          </span>
        )}
        {acciones && <span className="ml-auto shrink-0 text-white">{acciones}</span>}
      </span>
      <p className="mt-0.5 min-h-[13px] shrink-0 truncate text-[10.5px] font-bold leading-[13px] text-white">
        {bloque.titulo}
      </p>
      <p className="shrink-0 text-[9.5px] font-semibold leading-3 tabular-nums text-white/90">
        {aHora(bloque.inicio)} – {aHora(bloque.fin)}
      </p>
      {bloque.docente && (
        <span className="mt-auto flex min-w-0 items-center gap-1 pt-0.5 text-[8.5px] font-medium leading-3 text-white/95">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-inset ring-white/35">
            <UserRound size={9} strokeWidth={2} />
          </span>
          <span className="truncate">{bloque.docente}</span>
        </span>
      )}
    </div>
  )

  return (
    <div style={ubicacion} className="absolute p-[3px]">
      {envolverTarjeta ? envolverTarjeta(bloque, tarjeta) : tarjeta}
    </div>
  )
}

function LineaActual({
  hoy,
  columna,
  anchoDia,
  ventana,
}: {
  hoy: Date
  columna: number
  anchoDia: number
  ventana: { inicio: number; fin: number }
}) {
  const posicion = posicionEn(hoy.getHours() * 60 + hoy.getMinutes(), ventana)
  if (posicion < 0 || posicion > 100) return null

  return (
    <div
      aria-hidden
      style={{ top: `${posicion}%` }}
      className="pointer-events-none absolute inset-x-0 -translate-y-1/2"
    >
      <div className="border-t border-dashed border-error/30" />
      <div
        style={{ left: `${columna * anchoDia}%`, width: `${anchoDia}%` }}
        className="absolute inset-y-0 border-t border-error"
      >
        <span className="absolute left-0 top-0 h-2 w-2 -translate-y-1/2 rounded-full bg-error" />
      </div>
    </div>
  )
}
