import { useMemo, useState, type ReactNode } from 'react'
import { Folder, Search } from 'lucide-react'
import type { Nivel } from '../../data/aulas'
import { useAulasPanel, useNominaDeAulas } from '../../datos'
import { EstadoCarga } from '@kooaly/api'
import { ExploradorAlumnosEsqueleto } from '../esqueletos/Carga'
import type { Alumno } from '../../data/alumnos'

/* ────────────────────────────────────────────────────────────
   Explorador de tres columnas que comparten Notas y Asistencia:
   a la izquierda las aulas —con los niveles como filtro—, en el
   centro la nómina del aula elegida y a la derecha el panel de
   la sección, que cada página resuelve a su manera.
   ──────────────────────────────────────────────────────────── */

const NIVELES: Nivel[] = ['Inicial', 'Primaria', 'Secundaria']

/** Punto de color del nivel; los mismos acentos que usan las tarjetas de aula. */
const puntoNivel: Record<Nivel, string> = {
  Inicial: 'bg-[#0E9F6E]',
  Primaria: 'bg-[#2D6EF0]',
  Secundaria: 'bg-[#5B54E8]',
}

/** Aula seleccionada; `todas` junta la nómina de las aulas a la vista. */
type Seleccion = string | 'todas'

/** Alumno de la nómina con el aula de la que salió. */
export type AlumnoDeAula = Alumno & { aula: string }

type Props = {
  titulo: string
  descripcion: string
  /** Contenido del panel derecho; recibe el alumno elegido. */
  children: (alumno: AlumnoDeAula | null) => ReactNode
  /**
   * Con la lista ya filtrada, deja elegido al primer alumno. Sirve donde el
   * panel derecho siempre tiene algo que mostrar.
   */
  autoElegir?: boolean
  /**
   * Acciones junto al buscador. Reciben el alumno elegido, el aula elegida
   * —nula con «Todas las aulas»— y su nómina completa, sin el filtro de la
   * búsqueda.
   */
  acciones?: (contexto: {
    alumno: AlumnoDeAula | null
    aula: { id: string; nombre: string } | null
    alumnos: AlumnoDeAula[]
  }) => ReactNode
}

export default function ExploradorAlumnos({
  titulo,
  descripcion,
  children,
  autoElegir = false,
  acciones,
}: Props) {
  const [nivel, setNivel] = useState<Nivel | null>(null)
  const [seleccion, setSeleccion] = useState<Seleccion>('todas')
  const [alumnoId, setAlumnoId] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')

  const { aulas, cargando, error, recargar } = useAulasPanel()

  /** Aulas de la columna izquierda: todas, o las del nivel filtrado. */
  const visibles = useMemo(
    () => (nivel ? aulas.filter(a => a.nivel === nivel) : aulas),
    [aulas, nivel]
  )

  /**
   * Nómina de la columna central, con el aula de cada alumno.
   *
   * Se piden las nóminas de las aulas visibles, no la de todas: con «Todas»
   * marcado y tres niveles serían decenas de peticiones para una lista que
   * casi nunca se mira entera.
   */
  const aulasAPedir = useMemo(
    () => (seleccion === 'todas' ? visibles : visibles.filter(a => a.id === seleccion)),
    [visibles, seleccion]
  )
  const { alumnos } = useNominaDeAulas(aulasAPedir)

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return alumnos
    return alumnos.filter(
      a =>
        a.nombre.toLowerCase().includes(texto) ||
        a.codigo.toLowerCase().includes(texto) ||
        a.email.toLowerCase().includes(texto)
    )
  }, [alumnos, busqueda])

  const aulaElegida = seleccion === 'todas' ? null : visibles.find(a => a.id === seleccion)

  /* Lo elegido se resuelve contra la lista a la vista: si un filtro deja fuera
     al alumno, el panel derecho no se queda con alguien que ya no está. */
  const enLista = filtrados.find(a => a.id === alumnoId) ?? null
  const elegido = enLista ?? (autoElegir ? (filtrados[0] ?? null) : null)

  /** Cambiar de nivel puede dejar fuera al aula elegida: vuelve a «todas». */
  function elegirNivel(valor: Nivel | null) {
    setNivel(valor)
    setSeleccion('todas')
    setAlumnoId(null)
  }

  function elegirAula(valor: Seleccion) {
    setSeleccion(valor)
    setAlumnoId(null)
  }

  if (cargando && aulas.length === 0) return <ExploradorAlumnosEsqueleto />

  return (
    /* `min-h-0` corta el alto mínimo acá: la página no se desplaza y el
       scroll queda dentro de cada columna. */
    <div className="flex min-h-0 w-full flex-1 flex-col gap-[18px] p-6">
      <EstadoCarga cargando={cargando} error={error} recargar={recargar} que="las aulas" />

      {/* Encabezado: identidad de la sección y buscador de la nómina */}
      <header className="flex shrink-0 flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-semibold leading-5 text-on-surface">{titulo}</h1>
          <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
            {descripcion}
          </p>
        </div>

        <div className="relative shrink-0">
          <Search
            size={15}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o correo"
            aria-label="Buscar alumno"
            className="h-[34px] w-[200px] rounded-[7px] border border-outline-variant bg-surface-container-low pl-9 pr-3.5 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
          />
        </div>

        {acciones && (
          <div className="flex shrink-0 items-center gap-2">
            {acciones({
              alumno: elegido,
              aula: aulaElegida ? { id: aulaElegida.id, nombre: aulaElegida.nombre } : null,
              alumnos: aulaElegida ? alumnos : [],
            })}
          </div>
        )}
      </header>

      {/* Cuerpo: aulas · alumnos · panel de la sección */}
      <div className="flex min-h-0 flex-1 flex-col gap-[18px] lg:flex-row">
        {/* Aulas */}
        <aside className="flex shrink-0 flex-col overflow-hidden rounded-[20px] bg-surface p-[18px] lg:w-[248px]">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <p className="px-3 pb-2 text-[11px] font-semibold text-on-surface-variant">Aulas</p>

            <ul className="space-y-0.5">
              <li>
                <ItemAula
                  label="Todas las aulas"
                  cantidad={visibles.reduce((suma, a) => suma + a.alumnos, 0)}
                  elegida={seleccion === 'todas'}
                  onClick={() => elegirAula('todas')}
                />
              </li>

              {visibles.map(aula => (
                <li key={aula.id}>
                  <ItemAula
                    label={aula.nombre}
                    cantidad={aula.alumnos}
                    elegida={seleccion === aula.id}
                    onClick={() => elegirAula(aula.id)}
                  />
                </li>
              ))}
            </ul>

            <p className="px-3 pb-2 pt-5 text-[11px] font-semibold text-on-surface-variant">
              Niveles
            </p>

            <ul className="space-y-0.5">
              <li>
                <ItemNivel
                  label="Todos"
                  elegido={nivel === null}
                  onClick={() => elegirNivel(null)}
                />
              </li>

              {NIVELES.map(item => (
                <li key={item}>
                  <ItemNivel
                    label={item}
                    punto={puntoNivel[item]}
                    cantidad={aulas.filter(a => a.nivel === item).length}
                    elegido={nivel === item}
                    onClick={() => elegirNivel(item)}
                  />
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Alumnos */}
        <section className="flex min-h-0 shrink-0 flex-col overflow-hidden rounded-[20px] bg-surface lg:w-[300px]">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-outline-variant px-[18px] py-3">
            <p className="truncate text-xs font-semibold text-on-surface">
              {aulaElegida ? aulaElegida.nombre : 'Todas las aulas'}
            </p>
            <span className="shrink-0 text-[11px] font-medium tabular-nums text-on-surface-variant">
              {filtrados.length}
            </span>
          </header>

          <ul className="min-h-0 flex-1 overflow-y-auto">
            {filtrados.map(alumno => {
              const activo = alumno.id === elegido?.id
              return (
                <li key={alumno.id}>
                  <button
                    type="button"
                    onClick={() => setAlumnoId(alumno.id)}
                    aria-pressed={activo}
                    className={`w-full border-b border-outline-variant px-[18px] py-3 text-left transition-colors ${
                      activo ? 'bg-surface-container' : 'hover:bg-surface-container-low'
                    }`}
                  >
                    <p className="truncate text-xs font-medium text-on-surface">{alumno.nombre}</p>
                    <p className="mt-1 truncate text-[11px] font-medium text-on-surface-variant">
                      {alumno.email}
                    </p>
                  </button>
                </li>
              )
            })}

            {filtrados.length === 0 && (
              <li className="px-[18px] py-6 text-center text-[11px] font-medium text-on-surface-variant">
                No hay alumnos que coincidan con la búsqueda.
              </li>
            )}
          </ul>
        </section>

        {/* Panel de la sección */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-surface">
          {children(elegido)}
        </section>
      </div>
    </div>
  )
}

/** Fila de aula: carpeta, nombre y cantidad de alumnos. */
function ItemAula({
  label,
  cantidad,
  elegida,
  onClick,
}: {
  label: string
  cantidad: number
  elegida: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={elegida}
      className={`flex h-[34px] w-full items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors ${
        elegida
          ? 'border-outline-variant bg-surface-container text-on-surface'
          : 'border-transparent text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
      }`}
    >
      <Folder size={15} strokeWidth={1.75} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      <span className="shrink-0 text-[11px] tabular-nums text-on-surface-variant">{cantidad}</span>
    </button>
  )
}

/** Fila de nivel: punto de color y cantidad de aulas. */
function ItemNivel({
  label,
  punto,
  cantidad,
  elegido,
  onClick,
}: {
  label: string
  punto?: string
  cantidad?: number
  elegido: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={elegido}
      className={`flex h-[34px] w-full items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors ${
        elegido
          ? 'border-outline-variant bg-surface-container text-on-surface'
          : 'border-transparent text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
      }`}
    >
      {/* El hueco del punto se mantiene en «Todos» para que los rótulos
          queden alineados en la columna. */}
      <span className={`h-2 w-2 shrink-0 rounded-full ${punto ?? ''}`} />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      {cantidad !== undefined && (
        <span className="shrink-0 text-[11px] tabular-nums text-on-surface-variant">
          {cantidad}
        </span>
      )}
    </button>
  )
}
