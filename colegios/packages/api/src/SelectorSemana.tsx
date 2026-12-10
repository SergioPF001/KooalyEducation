import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const
const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const

const mesDe = (fecha: Date) => MESES[fecha.getMonth()] ?? ''

const sumarDias = (fecha: Date, dias: number) => {
  const resultado = new Date(fecha)
  resultado.setDate(resultado.getDate() + dias)
  return resultado
}

const inicioDeSemana = (fecha: Date) => {
  const lunes = sumarDias(fecha, -((fecha.getDay() + 6) % 7))
  lunes.setHours(0, 0, 0, 0)
  return lunes
}

const mismaFecha = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

const dentro = (fecha: Date, inicio: Date, fin: Date) => {
  const valor = new Date(fecha).setHours(0, 0, 0, 0)
  return valor >= inicio.getTime() && valor <= fin.getTime()
}

function etiqueta(fechas: readonly Date[]) {
  const desde = fechas[0]
  const hasta = fechas.at(-1)
  if (!desde || !hasta) return 'Seleccionar semana'
  if (desde.getMonth() === hasta.getMonth()) {
    return `Sem: ${desde.getDate()} – ${hasta.getDate()} ${mesDe(hasta).slice(0, 3)} ${hasta.getFullYear()}`
  }
  return `Sem: ${desde.getDate()} ${mesDe(desde).slice(0, 3)} – ${hasta.getDate()} ${mesDe(hasta).slice(0, 3)}`
}

/** Selector mensual que navega el calendario semanal sin añadir fines de semana a la tabla. */
export function SelectorSemana({
  fechas,
  onSeleccionarFecha,
  hoy = new Date(),
  compacto = false,
  texto,
  fechaVisible,
  textoVolver = 'Volver a esta semana',
}: {
  fechas: readonly Date[]
  onSeleccionarFecha: (fecha: Date) => void
  hoy?: Date
  compacto?: boolean
  texto?: string
  fechaVisible?: Date
  textoVolver?: string
}) {
  const contenedor = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const [abierto, setAbierto] = useState(false)
  const [mesVisible, setMesVisible] = useState(() => fechaVisible ?? fechas[0] ?? hoy)
  const inicioSeleccionado = inicioDeSemana(fechas[0] ?? hoy)
  const finSeleccionado = sumarDias(inicioSeleccionado, compacto ? 6 : 4)

  useEffect(() => {
    if (!abierto) return
    const cerrar = (evento: MouseEvent) => {
      if (!contenedor.current?.contains(evento.target as Node)) setAbierto(false)
    }
    const teclado = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        evento.preventDefault()
        setAbierto(false)
        boton.current?.focus()
      }
    }
    document.addEventListener('mousedown', cerrar)
    document.addEventListener('keydown', teclado)
    return () => {
      document.removeEventListener('mousedown', cerrar)
      document.removeEventListener('keydown', teclado)
    }
  }, [abierto])

  const celdas = useMemo(() => {
    const primero = new Date(mesVisible.getFullYear(), mesVisible.getMonth(), 1)
    const inicio = sumarDias(primero, -((primero.getDay() + 6) % 7))
    return Array.from({ length: 42 }, (_, indice) => sumarDias(inicio, indice))
  }, [mesVisible])

  const moverMes = (cantidad: number) => {
    setMesVisible(actual => new Date(actual.getFullYear(), actual.getMonth() + cantidad, 1))
  }

  return (
    <div ref={contenedor} className={`relative z-30${compacto ? ' agenda-selector' : ''}`}>
      <button
        ref={boton}
        type="button"
        onClick={() => {
          if (!abierto) setMesVisible(fechaVisible ?? fechas[0] ?? hoy)
          setAbierto(valor => !valor)
        }}
        aria-expanded={abierto}
        aria-haspopup="dialog"
        className={compacto
          ? 'flex h-8 items-center gap-2 rounded-[7px] px-2 text-[13px] font-normal text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary'
          : 'flex h-10 min-w-[224px] items-center gap-2 rounded-[7px] bg-white px-3 text-[13px] font-semibold text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container-low dark:bg-surface dark:hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary'}
      >
        <CalendarDays size={17} strokeWidth={1.8} className="shrink-0 text-on-surface-variant" />
        <span className="min-w-0 flex-1 truncate text-left">{texto ?? etiqueta(fechas)}</span>
        <ChevronDown
          size={15}
          strokeWidth={2}
          className={`shrink-0 ${compacto ? 'text-on-surface-variant' : 'text-primary'} transition-transform ${abierto ? 'rotate-180' : ''}`}
        />
      </button>

      {abierto && (
        <div
          role="dialog"
          aria-label="Seleccionar semana"
          className={`absolute left-0 ${compacto ? 'top-10 w-[280px] shadow-[0_3px_12px_rgba(0,0,0,0.1)]' : 'top-12 w-[304px] shadow-[0_18px_45px_rgba(15,23,42,0.22)]'} rounded-[12px] border border-outline-variant bg-surface p-4`}
        >
          <header className="mb-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => moverMes(-1)}
              aria-label="Mes anterior"
              className="flex h-8 w-8 items-center justify-center rounded-[7px] text-on-surface-variant hover:bg-surface-container"
            >
              <ChevronLeft size={17} />
            </button>
            <strong className={`text-[13px] capitalize ${compacto ? 'font-medium text-on-surface' : 'font-bold text-primary'}`}>
              {mesDe(mesVisible)} {mesVisible.getFullYear()}
            </strong>
            <button
              type="button"
              onClick={() => moverMes(1)}
              aria-label="Mes siguiente"
              className="flex h-8 w-8 items-center justify-center rounded-[7px] text-on-surface-variant hover:bg-surface-container"
            >
              <ChevronRight size={17} />
            </button>
          </header>

          <div className="grid grid-cols-7 text-center">
            {DIAS.map((dia, indice) => (
              <span key={`${dia}-${indice}`} className="pb-2 text-[10px] font-bold text-on-surface-variant">
                {dia}
              </span>
            ))}
            {celdas.map(fecha => {
              const esHoy = mismaFecha(fecha, hoy)
              const seleccionada = dentro(fecha, inicioSeleccionado, finSeleccionado)
              const otroMes = fecha.getMonth() !== mesVisible.getMonth()
              return (
                <button
                  type="button"
                  key={fecha.toISOString()}
                  onClick={() => {
                    onSeleccionarFecha(fecha)
                    setAbierto(false)
                    boton.current?.focus()
                  }}
                  aria-label={fecha.toLocaleDateString('es-PE', { dateStyle: 'long' })}
                  aria-current={esHoy ? 'date' : undefined}
                  className={`relative flex h-9 items-center justify-center text-[11px] font-medium outline-none transition-colors focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-primary ${
                    seleccionada && !compacto ? 'bg-primary-container text-primary' : 'hover:bg-surface-container'
                  } ${otroMes ? 'text-on-surface-variant/45' : 'text-on-surface'} ${
                    fecha.getDay() === 1 && seleccionada && !compacto ? 'rounded-l-full' : ''
                  } ${fecha.getDay() === 5 && seleccionada && !compacto ? 'rounded-r-full' : ''}`}
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full ${
                      esHoy ? compacto ? 'bg-primary-container text-primary' : 'bg-action font-bold text-on-action shadow-sm' : ''
                    }`}
                  >
                    {fecha.getDate()}
                  </span>
                </button>
              )
            })}
          </div>
          {compacto ? <button type="button" className="mt-3 text-[12px] font-normal text-primary" onClick={() => { onSeleccionarFecha(hoy); setAbierto(false); boton.current?.focus() }}>{textoVolver}</button> : (
            <p className="mt-3 border-t border-outline-variant pt-3 text-[10px] font-medium text-on-surface-variant">Selecciona cualquier fecha para mostrar su semana de lunes a viernes.</p>
          )}
        </div>
      )}
    </div>
  )
}
