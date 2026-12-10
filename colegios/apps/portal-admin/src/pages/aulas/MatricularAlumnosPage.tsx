import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Search, UserPlus, Users } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import { MatricularEsqueleto } from '../../components/esqueletos/Pagina'
import AlumnoCard from '../../components/alumnos/AlumnoCard'
import { EstadoCarga, mensajeAmable } from '@kooaly/api'
import {
  useAccionesAulas,
  useAlumnosDeAula,
  useAlumnosSinAula,
  useAulasPanel,
  type AlumnoAdmin,
} from '../../datos'
import { Paginacion, SelectorVista, type Vista } from '../../components/ui/explorador'
import AvatarPersona from '../../components/ui/AvatarPersona'
import {
  estiloFilas,
  useColumnas,
} from '../../components/ui/explorador-utils'
import { BOTON_PRIMARIO } from '../../components/ui/boton'

/** Filas por página en la vista de tarjetas y alumnos por página en la lista. */
const FILAS = 3
const POR_PAGINA_LISTA = 12

/**
 * Directorio de alumnos sin aula: se eligen los que se quieren matricular y
 * el botón del encabezado los suma al aula de la que se vino.
 */
export default function MatricularAlumnosPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { aulas, cargando, error, recargar } = useAulasPanel()
  const { matricular: matricularEnServidor } = useAccionesAulas()
  const aula = aulas.find(a => a.id === id)

  const [vista, setVista] = useState<Vista>('grid')
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(1)
  const [sel, setSel] = useState<Set<string>>(() => new Set())
  const [favoritos, setFavoritos] = useState<Set<string>>(() => new Set())
  const [guardando, setGuardando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)
  const { refGrid, columnas } = useColumnas()

  const { alumnos: dentro } = useAlumnosDeAula(aula?.id)
  const { alumnos: libres, recargar: recargarLibres } = useAlumnosSinAula()

  /*
   * Candidatos: quienes no tienen matrícula activa este año.
   *
   * La lista la calcula el servidor —hay un índice único que impide dos
   * matrículas activas del mismo alumno—, así que aquí solo se descarta,
   * por si acaso, a quien ya esté en esta aula.
   */
  const candidatos: AlumnoAdmin[] = useMemo(() => {
    const yaEstan = new Set(dentro.map(a => a.alumnoId))
    /* `perfilId` es la fila de `alumnos`, que es con lo que se matricula; el
       identificador de usuario no sirve aquí. */
    return libres
      .filter(a => a.perfilId && !yaEstan.has(a.perfilId))
      .map(a => ({
        id: a.perfilId,
        alumnoId: a.perfilId,
        matriculaId: '',
        nombre: a.nombre,
        email: a.email,
        avatarUrl: a.avatarUrl,
        codigo: a.meta,
        apoderado: '—',
        matriculado: 'Sin matrícula',
        matriculadoOrden: 0,
        ultimoAcceso: '—',
        ultimoAccesoOrden: Number.MAX_SAFE_INTEGER,
        aula: '',
      }))
  }, [dentro, libres])

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return candidatos.filter(
      a => q === '' || `${a.nombre} ${a.apoderado}`.toLowerCase().includes(q)
    )
  }, [candidatos, busqueda])

  /* Mientras carga no se redirige: mandar al catálogo a quien abrió un enlace
     válido, solo porque la red aún no respondió, es un error visible. */
  if (cargando && !aula) return <MatricularEsqueleto />

  if (!aula && error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6">
        <EstadoCarga cargando={false} error={error} recargar={recargar} que="el aula" />
      </div>
    )
  }

  if (!aula) return <Navigate to="/aulas" replace />

  const tamano =
    vista === 'grid' ? (columnas > 0 ? columnas * FILAS : filtrados.length) : POR_PAGINA_LISTA
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / Math.max(1, tamano)))
  const paginaActual = Math.min(pagina, totalPaginas)
  const visibles = filtrados.slice((paginaActual - 1) * tamano, paginaActual * tamano)

  /* Lo que el aula todavía admite. El servidor lo vuelve a contar dentro de
     la transacción —con la fila del aula bloqueada—; acá se evita siquiera
     elegir de más, que es lo que haría fallar la tanda a mitad de camino. */
  const lugares = Math.max(0, aula.cupo - aula.alumnos)
  const bloqueo = !aula.matriculaAbierta
    ? 'La matrícula de esta aula está cerrada. Abrila desde la configuración del aula.'
    : lugares === 0
      ? `El aula llegó a su cupo (${aula.cupo}). Subí el cupo desde la configuración del aula.`
      : null

  const alternar = (alumnoId: string) =>
    setSel(prev => {
      const next = new Set(prev)
      if (next.delete(alumnoId)) return next
      if (bloqueo) {
        setFallo(bloqueo)
        return prev
      }
      if (next.size >= lugares) {
        setFallo(
          `Solo queda${lugares === 1 ? '' : 'n'} ${lugares} lugar${lugares === 1 ? '' : 'es'} en el aula.`
        )
        return prev
      }
      setFallo(null)
      next.add(alumnoId)
      return next
    })

  const elegidos = candidatos.filter(a => sel.has(a.id))

  /**
   * Matricula a los elegidos, uno por uno.
   *
   * En serie y no en paralelo: cada matrícula comprueba el cupo del aula, y
   * lanzadas a la vez las veinte verían el mismo cupo libre y lo pasarían de
   * largo. Si una falla se detiene ahí y se avisa, con las anteriores ya
   * guardadas —que es lo correcto: son matrículas válidas—.
   */
  const matricular = async () => {
    setGuardando(true)
    setFallo(null)
    try {
      for (const alumno of elegidos) {
        await matricularEnServidor(alumno.alumnoId, aula.id)
      }
      recargarLibres()
      navigate(`/aulas/${aula.id}`)
    } catch (problema: unknown) {
      setFallo(mensajeAmable(problema))
      setGuardando(false)
      recargarLibres()
    }
  }

  return (
    <AppShell title={`Aulas / ${aula.nombre} / Matricular`} bare>
      <div className="flex w-full flex-1 flex-col p-6">
        <EstadoCarga cargando={cargando} error={error} recargar={recargar} que="el aula" />

        {bloqueo && !fallo && (
          <p
            role="status"
            className="mb-4 rounded-[7px] bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant"
          >
            {bloqueo}
          </p>
        )}

        {fallo && (
          <p
            role="alert"
            className="mb-4 rounded-[7px] border border-outline-variant bg-error-container px-4 py-3 text-sm text-error"
          >
            {fallo}
          </p>
        )}

        {/* Encabezado: identidad a la izquierda, vista al centro, acciones a la derecha */}
        <header className="grid shrink-0 items-center gap-4 border-b border-outline-variant pb-[18px] lg:grid-cols-[1fr_auto_1fr]">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to={`/aulas/${aula.id}`}
              aria-label={`Volver a ${aula.nombre}`}
              className="shrink-0 text-on-surface-variant transition-colors hover:text-on-surface"
            >
              <ArrowLeft size={18} strokeWidth={1.75} />
            </Link>
            <Users size={18} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-semibold leading-5 text-on-surface">
                Matricular alumnos
              </h1>
              <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
                {aula.nombre} ·{' '}
                {aula.matriculaAbierta ? `${lugares} cupos libres` : 'matrícula cerrada'}
              </p>
            </div>
          </div>

          <div className="lg:col-start-2 lg:justify-self-center">
            <SelectorVista vista={vista} onCambio={setVista} />
          </div>

          <div className="flex items-center gap-3 lg:col-start-3 lg:justify-self-end">
            <div className="relative">
              <Search
                size={15}
                strokeWidth={1.75}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
              />
              <input
                value={busqueda}
                onChange={e => {
                  setBusqueda(e.target.value)
                  setPagina(1)
                }}
                placeholder="Buscar"
                aria-label="Buscar alumno"
                className="h-[34px] w-[180px] rounded-[7px] border border-outline-variant bg-surface pl-9 pr-3.5 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
              />
            </div>

            <button
              type="button"
              onClick={matricular}
              disabled={
                guardando || elegidos.length === 0 || !!bloqueo || elegidos.length > lugares
              }
              className={BOTON_PRIMARIO}
            >
              <UserPlus size={14} strokeWidth={2} />
              Matricular{elegidos.length > 0 ? ` (${elegidos.length})` : ''}
            </button>
          </div>
        </header>

        {/* Directorio */}
        {visibles.length === 0 ? (
          <p className="flex flex-1 items-center justify-center text-center text-xs font-medium text-on-surface-variant">
            No hay alumnos disponibles para matricular.
          </p>
        ) : vista === 'grid' ? (
          <div
            ref={refGrid}
            style={estiloFilas(FILAS, 190)}
            className="-mx-1.5 mt-[18px] grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-1.5 pb-2 pt-1.5 [grid-template-columns:repeat(auto-fill,minmax(138px,1fr))]"
          >
            {visibles.map(alumno => (
              <AlumnoCard
                key={alumno.id}
                alumno={alumno}
                elegido={sel.has(alumno.id)}
                favorito={favoritos.has(alumno.id)}
                onElegir={() => alternar(alumno.id)}
                onClick={() => alternar(alumno.id)}
                onFavorito={() =>
                  setFavoritos(prev => {
                    const next = new Set(prev)
                    if (!next.delete(alumno.id)) next.add(alumno.id)
                    return next
                  })
                }
              />
            ))}
          </div>
        ) : (
          <div className="mt-[18px] min-h-0 flex-1 overflow-hidden rounded-[14px] bg-surface">
            <div className="h-full overflow-y-auto">
              <table className="w-full border-separate border-spacing-0">
                <thead className="sticky top-0 z-10 bg-surface">
                  <tr>
                    <th scope="col" className="w-10 border-b border-outline-variant px-4">
                      <span className="sr-only">Seleccionar</span>
                    </th>
                    <th
                      scope="col"
                      className="h-[42px] border-b border-outline-variant px-4 text-left text-[11px] font-semibold text-on-surface-variant"
                    >
                      Alumno
                    </th>
                    <th
                      scope="col"
                      className="h-[42px] border-b border-outline-variant px-4 text-left text-[11px] font-semibold text-on-surface-variant"
                    >
                      Apoderado
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {visibles.map(alumno => (
                    <Fila
                      key={alumno.id}
                      alumno={alumno}
                      elegido={sel.has(alumno.id)}
                      onElegir={() => alternar(alumno.id)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {totalPaginas > 1 && (
          <Paginacion pagina={paginaActual} total={totalPaginas} onCambio={setPagina} />
        )}
      </div>
    </AppShell>
  )
}

/** Fila del directorio: la fila entera alterna la selección. */
function Fila({
  alumno,
  elegido,
  onElegir,
}: {
  alumno: AlumnoAdmin
  elegido: boolean
  onElegir: () => void
}) {
  return (
    <tr
      onClick={onElegir}
      className={`cursor-pointer transition-colors ${elegido ? 'bg-primary-container' : 'hover:bg-surface-container-low'}`}
    >
      <Celda clase="w-10">
        <input
          type="checkbox"
          checked={elegido}
          onChange={onElegir}
          onClick={e => e.stopPropagation()}
          aria-label={`Seleccionar ${alumno.nombre}`}
          className="h-4 w-4 cursor-pointer rounded-[5px] accent-primary"
        />
      </Celda>

      <Celda>
        <span className="flex min-w-0 items-center gap-2.5">
          <AvatarPersona nombre={alumno.nombre} avatarUrl={alumno.avatarUrl} tam={24} />
          <span className="truncate">{alumno.nombre}</span>
        </span>
      </Celda>

      <Celda>
        <span className="truncate">{alumno.apoderado}</span>
      </Celda>
    </tr>
  )
}

function Celda({ children, clase = '' }: { children: React.ReactNode; clase?: string }) {
  return (
    <td
      className={`h-10 border-b border-outline-variant/60 px-4 text-xs font-medium text-on-surface ${clase}`}
    >
      {children}
    </td>
  )
}
