import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { EstadoCarga, type DiaDeAlumno } from '@kooaly/api'
import type { AlumnoDeAula } from './ExploradorAlumnos'
import { porcentajeAsistencia, type EstadoAsistencia } from '../../data/asistencia'
import { useDiasDeAsistencia } from '../../datos'
import { Chip } from './tabla'
import { estadosAsistencia, porEstadoAsistencia } from './estados'
import { BOTON_ICONO, BOTON_SECUNDARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Asistencia del alumno en calendario: un mes por vista y, en
   el cuadro de cada día de clase, las dos marcas de esa fecha
   —el estado de la entrada y el registro de salida—.
   ──────────────────────────────────────────────────────────── */

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Setiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

/** Punto de color de cada estado; acompaña al rótulo dentro del cuadro. */
const punto: Record<EstadoAsistencia, string> = {
  asistio: 'bg-tertiary',
  tardanza: 'bg-warning',
  parcial: 'bg-warning',
  falta: 'bg-error',
  justificado: 'bg-primary',
  'sin-registro': 'bg-outline',
}

const iso = (fecha: Date) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(
    fecha.getDate()
  ).padStart(2, '0')}`

export default function CalendarioAsistencia({ alumno }: { alumno: AlumnoDeAula | null }) {
  const { dias: registros, cargando, error, recargar } = useDiasDeAsistencia(alumno?.alumnoId)

  /** Marca de cada fecha del periodo, para buscarla por el día del cuadro. */
  const porFecha = new Map(registros.map(registro => [registro.dia, registro]))

  /** Meses con clases, del primero al último: entre ellos se navega. */
  const meses = [...new Set(registros.map(r => r.dia.slice(0, 7)))].sort()

  /* Sin elección propia se muestra el último mes con clases, que es el que
     interesa mirar; el panel no se remonta al cambiar de alumno, así que la
     posición no puede vivir en el valor inicial del estado. */
  const [elegido, setElegido] = useState<number | null>(null)
  const ultimo = Math.max(meses.length - 1, 0)
  const indice = elegido === null ? ultimo : Math.min(elegido, ultimo)
  const actual = meses[indice] ?? ''

  /** Conteo por estado y porcentaje del periodo; alimenta la cabecera. */
  const conteos = Object.fromEntries(
    estadosAsistencia.map(e => [e.key, 0])
  ) as Record<EstadoAsistencia, number>
  registros.forEach(r => (conteos[r.estado] += 1))
  const porcentaje = porcentajeAsistencia(registros.map(r => r.estado))

  if (!alumno) {
    return (
      <p className="flex min-h-0 flex-1 items-center justify-center px-6 text-center text-xs font-medium text-on-surface-variant">
        Elegí un alumno de la nómina para ver sus registros.
      </p>
    )
  }

  const [anio, mes] = actual.split('-').map(Number)
  const celdas = celdasDelMes(anio, mes - 1)

  return (
    <>
      {/* Cabecera: de quién son los registros y cómo le fue en el periodo */}
      <header className="shrink-0 border-b border-outline-variant px-[18px] py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-on-surface">{alumno.nombre}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
              {alumno.email}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Chip>
              {alumno.aula} · {alumno.codigo}
            </Chip>

            <Chip>
              Asistencia
              <span className="font-semibold tabular-nums text-on-surface">
                {porcentaje === null ? '—' : `${porcentaje}%`}
              </span>
            </Chip>

            {estadosAsistencia.map(({ key, label, icono: Icono, tono }) => (
              <Chip key={key}>
                <Icono size={13} strokeWidth={2} className={`shrink-0 ${tono}`} />
                {label}
                <span className="font-semibold tabular-nums text-on-surface">{conteos[key]}</span>
              </Chip>
            ))}
          </div>
        </div>
      </header>

      {/* Barra del mes: navegación entre los meses con clases */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-outline-variant px-[18px] py-2.5">
        <h3 className="text-[13px] font-semibold text-on-surface">
          {MESES[mes - 1]} {anio}
        </h3>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setElegido(null)}
            disabled={indice === ultimo}
            className={BOTON_SECUNDARIO}
          >
            Último mes
          </button>

          <FlechaMes
            etiqueta="Mes anterior"
            disabled={indice === 0}
            onClick={() => setElegido(Math.max(indice - 1, 0))}
          >
            <ChevronLeft size={16} strokeWidth={2} />
          </FlechaMes>

          <FlechaMes
            etiqueta="Mes siguiente"
            disabled={indice >= ultimo}
            onClick={() => setElegido(Math.min(indice + 1, ultimo))}
          >
            <ChevronRight size={16} strokeWidth={2} />
          </FlechaMes>
        </div>
      </div>

      <EstadoCarga
        cargando={cargando}
        error={error}
        recargar={recargar}
        que="la asistencia del alumno"
      />

      {/* Días de la semana */}
      <div className="grid shrink-0 grid-cols-7 border-b border-outline-variant">
        {DIAS.map(dia => (
          <span
            key={dia}
            className="px-2 py-2 text-center text-[11px] font-semibold text-on-surface-variant"
          >
            {dia}
          </span>
        ))}
      </div>

      {/* Cuadrícula del mes: las filas se reparten el alto que queda, con un
          piso de 92px para que en pantallas bajas se pueda desplazar. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div
          className="grid h-full grid-cols-7"
          style={{
            gridTemplateRows: `repeat(${celdas.length / 7}, minmax(92px, 1fr))`,
          }}
        >
          {celdas.map(({ fecha, delMes }) => {
            const registro = delMes ? porFecha.get(iso(fecha)) : undefined

            return (
              <div
                key={iso(fecha)}
                className="border-b border-r border-outline-variant/60 p-1.5 [&:nth-child(7n)]:border-r-0 [&:nth-last-child(-n+7)]:border-b-0"
              >
                <p
                  className={`px-1 text-[11px] font-medium tabular-nums ${
                    delMes ? 'text-on-surface' : 'text-on-surface-variant/40'
                  }`}
                >
                  {fecha.getDate()}
                </p>

                {registro && <MarcasDelDia registro={registro} />}
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}

/** Las dos marcas de la fecha: el estado de la entrada y la salida. */
function MarcasDelDia({ registro }: { registro: DiaDeAlumno }) {
  const { label, tono } = porEstadoAsistencia[registro.estado]

  return (
    <ul className="mt-1.5 space-y-1">
      <li className="flex items-center gap-1.5 px-1">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${punto[registro.estado]}`} />
        <span className={`min-w-0 truncate text-[11px] font-medium ${tono}`}>{label}</span>
        {registro.entrada && (
          <span className="ml-auto shrink-0 text-[10px] font-medium tabular-nums text-on-surface-variant">
            {registro.entrada}
          </span>
        )}
      </li>

      {/* La salida es del mismo día: se lee igual que la entrada, con su
          punto, y en rojo para separarla de un vistazo */}
      <li className="flex items-center gap-1.5 px-1">
        {registro.salida ? (
          <>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-error" />
            <span className="min-w-0 truncate text-[11px] font-medium text-error">Salió</span>
            <span className="ml-auto shrink-0 text-[10px] font-medium tabular-nums text-on-surface-variant">
              {registro.salida}
            </span>
          </>
        ) : (
          <>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-outline/50" />
            <span className="min-w-0 truncate text-[11px] font-medium text-on-surface-variant/70">
              Sin salida
            </span>
          </>
        )}
      </li>

    </ul>
  )
}

/** Flecha de la barra del mes. */
function FlechaMes({
  children,
  etiqueta,
  disabled,
  onClick,
}: {
  children: React.ReactNode
  etiqueta: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={etiqueta}
      className={BOTON_ICONO}
    >
      {children}
    </button>
  )
}

/**
 * Cuadros del mes: se completa la primera semana con los días del mes anterior
 * y la última con los del siguiente, para que la cuadrícula cierre en filas de
 * siete empezando en lunes.
 */
function celdasDelMes(anio: number, mes: number) {
  const primero = new Date(anio, mes, 1)
  // getDay() arranca en domingo; la semana del portal, en lunes.
  const desplazamiento = (primero.getDay() + 6) % 7
  const dias = new Date(anio, mes + 1, 0).getDate()
  const total = Math.ceil((desplazamiento + dias) / 7) * 7

  return Array.from({ length: total }, (_, i) => {
    const dia = i - desplazamiento + 1
    return { fecha: new Date(anio, mes, dia), delMes: dia >= 1 && dia <= dias }
  })
}
