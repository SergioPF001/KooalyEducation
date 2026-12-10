import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { ErrorApi, Esqueleto, EstadoCarga, useRefrescoVisible } from '@kooaly/api'
import { useAccionesAsistencia, useAsistenciaDeAula } from '../../datos'
import {
  porcentajeAsistencia,
  sesionDe,
  sesionesPorMes,
  type EstadoAsistencia,
} from '../../data/asistencia'
import {
  ALTO_COLUMNA,
  ALTO_GRUPO,
  CabeceraAlumno,
  CeldaAlumno,
  Chip,
  altoFila,
  lineaColumna,
  lineaGrupo,
  thBase,
  tonoResumen,
} from './tabla'
import { estadosAsistencia as estados, porEstadoAsistencia as porEstado } from './estados'

/* ────────────────────────────────────────────────────────────
   Asistencia de un aula: las columnas son los días de clase
   agrupados por mes, y cada celda resume las clases de ese día.
   Misma tabla que Notas: nómina fija a la izquierda y cabeceras
   fijas arriba.
   ──────────────────────────────────────────────────────────── */

/** Ancho de la columna de un día; solo entra el glifo del estado. */
const ANCHO_DIA = 62
/** Ancho de la columna de resumen del alumno. */
const ANCHO_RESUMEN = 88

export default function TablaAsistencia({
  aulaId,
  busqueda,
}: {
  aulaId: string | undefined
  busqueda: string
}) {
  /* El mes que se mira: arranca en el actual y se recorre hacia atrás. */
  const [mes, setMes] = useState(() => {
    const hoy = new Date()
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1)
  })
  const esMesActual = (() => {
    const hoy = new Date()
    return mes.getFullYear() === hoy.getFullYear() && mes.getMonth() === hoy.getMonth()
  })()
  const moverMes = (paso: number) =>
    setMes(m => new Date(m.getFullYear(), m.getMonth() + paso, 1))
  const nombreMes = mes.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })

  const {
    dias,
    filas: registros,
    cargando,
    refrescando,
    error,
    recargar,
  } = useAsistenciaDeAula(aulaId, mes)
  const { corregirDia } = useAccionesAsistencia(recargar)
  const [actualizando, setActualizando] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<ErrorApi | null>(null)

  const sesiones = useMemo(() => dias.map(sesionDe), [dias])
  const meses = useMemo(() => sesionesPorMes(sesiones), [sesiones])

  /** Días que abren un mes: llevan la línea entera a la izquierda. */
  const inicioDeMes = useMemo(
    () => new Set(meses.map(m => m.sesiones[0]?.id).filter(Boolean)),
    [meses]
  )

  /** Una fila por alumno: su estado en cada día y su porcentaje del periodo. */
  const filas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()

    return registros
      .filter(r => texto === '' || `${r.nombre} ${r.codigo}`.toLowerCase().includes(texto))
      .map(registro => {
        const estadosDelAlumno = dias.map(dia => registro.dias[dia] ?? 'sin-registro')
        return {
          alumno: { id: registro.alumnoId, nombre: registro.nombre, codigo: registro.codigo },
          dias: estadosDelAlumno,
          porcentaje: porcentajeAsistencia(estadosDelAlumno),
        }
      })
  }, [registros, dias, busqueda])

  /** Cuántas marcas hay de cada estado; alimenta la leyenda. */
  const conteos = useMemo(() => {
    const total = Object.fromEntries(estados.map(e => [e.key, 0])) as Record<
      EstadoAsistencia,
      number
    >
    filas.forEach(fila => fila.dias.forEach(estado => (total[estado] += 1)))
    return total
  }, [filas])

  /* Que el docente pase lista desde su portal hace releer esta tabla. El
     gris se queda acá dentro; mientras se corrige un día a mano tampoco se
     pinta, que taparía la celda que se está tocando. */
  const releyendo = useRefrescoVisible(refrescando && !actualizando)

  if ((cargando && registros.length === 0) || releyendo) return <AsistenciaEsqueleto />

  const cambiarEstado = async (
    alumnoId: string,
    fecha: string,
    estado: 'asistio' | 'tardanza' | 'falta' | 'justificado'
  ) => {
    if (!aulaId) return
    const clave = `${alumnoId}:${fecha}`
    setActualizando(clave)
    try {
      setErrorAccion(null)
      await corregirDia(aulaId, { alumnoId, fecha, estado })
    } catch (causa) {
      setErrorAccion(causa instanceof ErrorApi ? causa : ErrorApi.sinConexion())
    } finally {
      setActualizando(null)
    }
  }

  return (
    <>
      {/* Resumen de la sección y leyenda de estados */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 pb-3 pt-[18px]">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h2 className="text-[13px] font-semibold text-on-surface">Asistencia</h2>
          {/* El mes que se mira: hacia atrás sin límite, hacia adelante hasta hoy. */}
          <div className="flex items-center gap-0.5 rounded-full border border-outline-variant bg-surface px-0.5">
            <button
              type="button"
              onClick={() => moverMes(-1)}
              aria-label="Mes anterior"
              className="flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
            >
              <ChevronLeft size={15} strokeWidth={2} />
            </button>
            <span className="min-w-[112px] text-center text-[11px] font-semibold capitalize text-on-surface">
              {nombreMes}
            </span>
            <button
              type="button"
              onClick={() => moverMes(1)}
              disabled={esMesActual}
              aria-label="Mes siguiente"
              className="flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface disabled:pointer-events-none disabled:opacity-35"
            >
              <ChevronRight size={15} strokeWidth={2} />
            </button>
          </div>
          <span className="text-[11px] font-medium text-on-surface-variant">
            {sesiones.length} {sesiones.length === 1 ? 'día de clase' : 'días de clase'}
          </span>
          <span className="text-[11px] font-medium text-on-surface-variant">
            Seleccioná un día para corregir su estado.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {estados.map(({ key, label, icono: Icono, tono }) => (
            <Chip key={key}>
              <Icono size={13} strokeWidth={2} className={`shrink-0 ${tono}`} />
              {label}
              <span className="font-semibold tabular-nums text-on-surface">{conteos[key]}</span>
            </Chip>
          ))}
        </div>
      </div>

      {/* Solo el fallo: la espera la cuenta el gris de la tabla. */}
      {(error || errorAccion) && (
        <EstadoCarga
          cargando={false}
          error={error ?? errorAccion}
          recargar={recargar}
          que={errorAccion ? 'guardar la asistencia' : 'la asistencia del aula'}
        />
      )}

      {/* Tabla de asistencia: se recorre a lo alto y a lo ancho dentro del marco */}
      <div className="min-h-0 flex-1 overflow-hidden rounded-[14px] border border-outline-variant">
        <div className="h-full overflow-auto">
          <table className="w-full border-separate border-spacing-0">
            <thead>
              <tr>
                <CabeceraAlumno />

                {meses.map(({ mes, sesiones: dias }) => (
                  <th
                    key={mes}
                    scope="colgroup"
                    colSpan={dias.length}
                    style={{ height: ALTO_GRUPO }}
                    className={`sticky top-0 z-20 whitespace-nowrap bg-surface px-4 text-center font-semibold text-on-surface ${lineaGrupo} ${thBase}`}
                  >
                    {mes}
                  </th>
                ))}

                <th
                  scope="col"
                  rowSpan={2}
                  style={{ width: ANCHO_RESUMEN, minWidth: ANCHO_RESUMEN }}
                  className={`sticky top-0 z-20 whitespace-nowrap bg-surface-container-low px-3 text-center ${lineaGrupo} ${thBase}`}
                >
                  % Asist.
                </th>
              </tr>

              <tr>
                {meses.flatMap(({ sesiones: dias }) =>
                  dias.map((sesion, i) => (
                    <th
                      key={sesion.id}
                      scope="col"
                      style={{
                        top: ALTO_GRUPO,
                        height: ALTO_COLUMNA,
                        width: ANCHO_DIA,
                        minWidth: ANCHO_DIA,
                      }}
                      className={`sticky z-20 bg-surface px-1 text-center font-medium ${
                        i === 0 ? lineaGrupo : lineaColumna
                      } ${thBase}`}
                    >
                      <span className="block leading-[13px]">{sesion.dia}</span>
                      <span className="block leading-[15px] tabular-nums text-on-surface">
                        {sesion.numero}
                      </span>
                    </th>
                  ))
                )}
              </tr>
            </thead>

            <tbody>
              {filas.map(({ alumno, dias: estadosDelAlumno, porcentaje }) => (
                <tr
                  key={alumno.id}
                  className="group transition-colors hover:bg-surface-container-low"
                >
                  <CeldaAlumno alumno={alumno} />

                  {estadosDelAlumno.map((estado, i) => {
                    const sesion = sesiones[i]
                    if (!sesion) return null
                    const { label } = porEstado[estado]
                    return (
                      <td
                        key={sesion.id}
                        title={`${sesion.dia} ${sesion.numero} · ${label}`}
                        style={{ width: ANCHO_DIA, minWidth: ANCHO_DIA }}
                        className={`${altoFila} border-b border-outline-variant/60 px-1 ${
                          inicioDeMes.has(sesion.id) ? lineaGrupo : lineaColumna
                        }`}
                      >
                        <SelectorEstadoAsistencia
                          estado={estado}
                          etiqueta={`Modificar asistencia de ${alumno.nombre} el ${sesion.numero}`}
                          deshabilitado={actualizando === `${alumno.id}:${sesion.id}`}
                          onCambiar={nuevo => void cambiarEstado(alumno.id, sesion.id, nuevo)}
                        />
                      </td>
                    )
                  })}

                  <td
                    style={{ width: ANCHO_RESUMEN, minWidth: ANCHO_RESUMEN }}
                    className={`${altoFila} border-b border-outline-variant/60 px-3 text-center text-xs font-semibold tabular-nums text-on-surface ${lineaGrupo} ${tonoResumen}`}
                  >
                    {porcentaje === null ? '—' : `${porcentaje}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filas.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs font-medium text-on-surface-variant">
              {cargando
                ? 'Cargando la asistencia…'
                : registros.length === 0
                  ? 'El aula no tiene alumnos matriculados.'
                  : 'Ningún alumno coincide con la búsqueda.'}
            </p>
          ) : (
            sesiones.length === 0 && (
              <p className="px-4 py-10 text-center text-xs font-medium text-on-surface-variant">
                En {nombreMes} no hay días de clase según el horario del aula.
              </p>
            )
          )}
        </div>
      </div>
    </>
  )
}

const ESTADOS_EDITABLES = ['asistio', 'tardanza', 'falta', 'justificado'] as const
type EstadoEditable = (typeof ESTADOS_EDITABLES)[number]

/** Menú propio y flotante: no queda recortado por el desplazamiento de la tabla. */
function SelectorEstadoAsistencia({
  estado,
  etiqueta,
  deshabilitado,
  onCambiar,
}: {
  estado: EstadoAsistencia
  etiqueta: string
  deshabilitado: boolean
  onCambiar: (estado: EstadoEditable) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [posicion, setPosicion] = useState<{ top: number; left: number } | null>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const actual = porEstado[estado]
  const Icono = actual.icono

  useEffect(() => {
    if (!abierto) return
    const colocar = () => {
      const caja = boton.current?.getBoundingClientRect()
      if (!caja) return
      const altoMenu = ESTADOS_EDITABLES.length * 36 + 12
      setPosicion({
        top: caja.bottom + altoMenu + 8 < window.innerHeight ? caja.bottom + 6 : caja.top - altoMenu - 6,
        left: Math.min(caja.left - 52, window.innerWidth - 164),
      })
    }
    const cerrarFuera = (evento: MouseEvent) => {
      const destino = evento.target as Node
      if (!boton.current?.contains(destino) && !menu.current?.contains(destino)) setAbierto(false)
    }
    colocar()
    document.addEventListener('mousedown', cerrarFuera)
    window.addEventListener('resize', colocar)
    window.addEventListener('scroll', colocar, true)
    return () => {
      document.removeEventListener('mousedown', cerrarFuera)
      window.removeEventListener('resize', colocar)
      window.removeEventListener('scroll', colocar, true)
    }
  }, [abierto])

  return (
    <>
      <button
        ref={boton}
        type="button"
        aria-label={etiqueta}
        aria-haspopup="menu"
        aria-expanded={abierto}
        disabled={deshabilitado}
        onClick={() => setAbierto(valor => !valor)}
        className="relative flex h-8 w-full items-center justify-center rounded-[7px] transition-colors hover:bg-surface-container disabled:cursor-wait"
      >
        <Icono size={17} strokeWidth={2} className={actual.tono} aria-hidden />
        <ChevronDown size={10} strokeWidth={2} aria-hidden className="absolute bottom-0.5 right-0.5 text-on-surface-variant" />
      </button>
      {abierto && posicion && createPortal(
        <div
          ref={menu}
          role="menu"
          style={{ position: 'fixed', top: posicion.top, left: posicion.left, zIndex: 70 }}
          className="w-40 rounded-[10px] border border-outline-variant bg-surface p-1.5 shadow-[0_16px_32px_-12px_rgba(0,0,0,0.42)]"
        >
          {ESTADOS_EDITABLES.map(opcion => {
            const dato = porEstado[opcion]
            const IconoOpcion = dato.icono
            return (
              <button
                key={opcion}
                type="button"
                role="menuitem"
                onClick={() => { setAbierto(false); onCambiar(opcion) }}
                className={`flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-surface-container ${opcion === estado ? 'bg-surface-container' : ''}`}
              >
                <IconoOpcion size={15} strokeWidth={2} className={dato.tono} aria-hidden />
                <span className="text-on-surface">{dato.label}</span>
              </button>
            )
          })}
        </div>,
        document.body
      )}
    </>
  )
}

/** Estructura de la grilla mientras se calcula la asistencia del aula. */
function AsistenciaEsqueleto() {
  return (
    <div className="mt-[18px] overflow-hidden rounded-[14px] border border-outline-variant p-4">
      <div className="mb-4 flex items-center justify-between">
        <Esqueleto className="h-4 w-36" />
        <Esqueleto className="h-4 w-24" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: 6 }, (_, fila) => (
          <div key={fila} className="grid grid-cols-[minmax(160px,1fr)_repeat(5,44px)] gap-2">
            <Esqueleto className="h-9" />
            {Array.from({ length: 5 }, (_, celda) => <Esqueleto key={celda} className="h-9" />)}
          </div>
        ))}
      </div>
    </div>
  )
}
