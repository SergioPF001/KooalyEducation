import { useMemo, useState } from 'react'
import { Folder, UserRound, School, ChevronUp } from 'lucide-react'
import CarruselCursos from './CarruselCursos'
import { NIVELES, compararAulas } from '../../data/aulas'
import { AulaWorkspaceEsqueleto } from '../esqueletos/Explorador'
import { EstadoCarga } from '@kooaly/api'
import { useAulasPanel, type AulaPanel } from '../../datos'
import { useAlumnosDeAula, type AlumnoAdmin as Alumno } from '../../datos'

/* ────────────────────────────────────────────────────────────
   Espacio de trabajo por aula: a la izquierda el listado de
   aulas, a la derecha los cursos que dicta y la nómina de
   alumnos. La selección de la izquierda manda sobre las dos
   piezas de la derecha.
   ──────────────────────────────────────────────────────────── */

type Campo = 'nombre' | 'apoderado' | 'matriculado' | 'acceso'

const columnas: { campo?: Campo; label: string; clase: string }[] = [
  { campo: 'nombre', label: 'Alumno', clase: '' },
  { campo: 'apoderado', label: 'Apoderado', clase: '' },
  { label: 'Aula', clase: 'hidden md:table-cell' },
  { campo: 'matriculado', label: 'Matriculado', clase: 'hidden lg:table-cell' },
  { campo: 'acceso', label: 'Último acceso', clase: 'hidden sm:table-cell' },
]

/** Bandas de los avatares: decoración de marca, un tono por fila. */
const degradados = [
  'from-[#025084] to-[#0079B5]',
  'from-[#0079B5] to-[#00B8B0]',
  'from-[#00B8B0] to-[#31C978]',
  'from-[#31C978] to-[#6BD83D]',
]

/**
 * Aulas del rail, agrupadas por nivel.
 *
 * Es una función y no una constante porque la lista llega por red: a nivel de
 * módulo estaría siempre vacía, y `porNivel[0]` reventaría al montar.
 */
function agruparPorNivel(aulas: AulaPanel[]) {
  return NIVELES.map(nivel => ({
    nivel,
    aulas: aulas.filter(a => a.nivel === nivel).sort(compararAulas),
  })).filter(grupo => grupo.aulas.length > 0)
}

export default function AulaWorkspace() {
  const { aulas, cargando, error, recargar } = useAulasPanel()
  const porNivel = useMemo(() => agruparPorNivel(aulas), [aulas])
  const primera = porNivel[0]?.aulas[0]

  /* Lo que se guarda es la elección del usuario, que al montar todavía no
     existe; el aula activa se deriva en el render. Con `useState(primera.id)`
     la lista aún estaba vacía y el componente reventaba al montar. */
  const [elegida, setElegida] = useState<string | null>(null)
  const [orden, setOrden] = useState<{ campo: Campo; asc: boolean }>({
    campo: 'nombre',
    asc: true,
  })

  const aula = aulas.find(a => a.id === elegida) ?? primera

  const { alumnos: nomina } = useAlumnosDeAula(aula?.id)

  const alumnos = useMemo(() => {
    const signo = orden.asc ? 1 : -1
    return [...nomina].sort((a, b) => signo * comparar(a, b, orden.campo))
  }, [nomina, orden])

  /** Misma columna: invierte el sentido. Columna nueva: arranca ascendente. */
  const ordenarPor = (campo: Campo) =>
    setOrden(prev => (prev.campo === campo ? { campo, asc: !prev.asc } : { campo, asc: true }))

  /* Sin aulas no hay rail que recorrer ni nómina que enseñar: el bloque
     entero queda en blanco, y es el más alto del tablero. */
  if (cargando && aulas.length === 0) return <AulaWorkspaceEsqueleto />

  return (
    /* Fragmento y no un contenedor nuevo: envolver en un `div` cambiaría el
       flujo de la columna y, con él, el alto de las tarjetas. */
    <>
      <EstadoCarga cargando={cargando} error={error} recargar={recargar} que="las aulas" />

      <div className="flex flex-col gap-[18px] lg:flex-row">
        {/* ── Aulas ── */}
        <aside className="w-full shrink-0 rounded-[18px] bg-surface-container-low p-3 lg:w-[190px]">
          <div className="flex items-center justify-between gap-2 px-2 pb-2">
            <p className="text-[11px] font-semibold text-on-surface-variant">Aulas</p>
            <Folder size={15} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
          </div>

          {/* Un bloque por nivel: Inicial, Primaria y Secundaria, en ese orden */}
          <div className="flex gap-3 overflow-x-auto pb-1 lg:block lg:space-y-3 lg:overflow-visible lg:pb-0">
            {porNivel.map(grupo => (
              <div key={grupo.nivel} className="shrink-0 lg:shrink">
                <p className="hidden px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant lg:block">
                  {grupo.nivel}
                </p>

                <ul className="flex gap-1 lg:block lg:space-y-0.5">
                  {grupo.aulas.map(a => {
                    const activa = a.id === aula?.id
                    return (
                      <li key={a.id} className="shrink-0 lg:shrink">
                        <button
                          type="button"
                          onClick={() => setElegida(a.id)}
                          aria-pressed={activa}
                          className={`flex h-[34px] w-full items-center gap-2 whitespace-nowrap rounded-full border px-3 text-xs font-medium transition-colors ${
                            activa
                              ? 'border-outline-variant bg-surface text-on-surface shadow-[0_1px_3px_rgba(0,0,0,0.03)]'
                              : 'border-transparent text-on-surface-variant hover:bg-surface-container'
                          }`}
                        >
                          <Folder
                            size={15}
                            strokeWidth={1.75}
                            className={`shrink-0 ${activa ? 'fill-current text-on-surface' : 'text-on-surface-variant'}`}
                          />
                          <span className="truncate">{a.nombre}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        </aside>

        {/* ── Cursos del aula + nómina ── */}
        <div className="min-w-0 flex-1 space-y-[14px]">
          {/* Cursos del aula, en una línea que da la vuelta */}
          {/* Sin aula todavía no hay cursos que recorrer; el carrusel espera
            un aula y montarlo sin ella lo hace estallar. */}
          {aula && <CarruselCursos aula={aula} />}

          {/* Nómina del aula seleccionada */}
          <div className="overflow-hidden rounded-xl bg-surface">
            <div className="max-h-[360px] overflow-y-auto">
              <table className="w-full border-separate border-spacing-0">
                <thead className="sticky top-0 z-10 bg-surface">
                  <tr>
                    {columnas.map(col => (
                      <th
                        key={col.label}
                        scope="col"
                        aria-sort={
                          col.campo && orden.campo === col.campo
                            ? orden.asc
                              ? 'ascending'
                              : 'descending'
                            : undefined
                        }
                        className={`h-[42px] border-b border-outline-variant px-4 text-left text-[11px] font-semibold text-on-surface-variant ${col.clase}`}
                      >
                        {col.campo ? (
                          <button
                            type="button"
                            onClick={() => ordenarPor(col.campo!)}
                            className="flex items-center gap-1 whitespace-nowrap transition-colors hover:text-on-surface"
                          >
                            {col.label}
                            <ChevronUp
                              size={13}
                              strokeWidth={2}
                              className={`shrink-0 transition-[transform,opacity] duration-[180ms] ${
                                orden.campo === col.campo
                                  ? `opacity-100 ${orden.asc ? '' : 'rotate-180'}`
                                  : 'opacity-35'
                              }`}
                            />
                          </button>
                        ) : (
                          <span className="whitespace-nowrap">{col.label}</span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {alumnos.map((alumno, i) => (
                    <tr
                      key={alumno.id}
                      className="transition-colors hover:bg-surface-container-low"
                    >
                      <Celda>
                        <span className="flex min-w-0 items-center gap-2">
                          <UserRound
                            size={15}
                            strokeWidth={1.75}
                            className="shrink-0 text-on-surface-variant"
                          />
                          <span className="truncate">{alumno.nombre}</span>
                        </span>
                      </Celda>

                      <Celda>
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[9px] font-bold text-white ${
                              degradados[i % degradados.length]
                            }`}
                          >
                            {iniciales(alumno.apoderado)}
                          </span>
                          <span className="truncate">{alumno.apoderado}</span>
                        </span>
                      </Celda>

                      <Celda clase="hidden md:table-cell">
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          <School
                            size={15}
                            strokeWidth={1.75}
                            className="shrink-0 text-on-surface-variant"
                          />
                          {aula?.nombre ?? '—'}
                        </span>
                      </Celda>

                      <Celda clase="hidden whitespace-nowrap tabular-nums lg:table-cell">
                        {alumno.matriculado}
                      </Celda>

                      <Celda clase="hidden whitespace-nowrap sm:table-cell">
                        {alumno.ultimoAcceso}
                      </Celda>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

/** Celda de la tabla: alto de fila 40px y separador inferior tenue. */
function Celda({ children, clase = '' }: { children: React.ReactNode; clase?: string }) {
  return (
    <td
      className={`h-10 border-b border-outline-variant/60 px-4 text-xs font-medium text-on-surface ${clase}`}
    >
      {children}
    </td>
  )
}

function comparar(a: Alumno, b: Alumno, campo: Campo) {
  switch (campo) {
    case 'nombre':
      return a.nombre.localeCompare(b.nombre, 'es')
    case 'apoderado':
      return a.apoderado.localeCompare(b.apoderado, 'es')
    case 'matriculado':
      return a.matriculadoOrden - b.matriculadoOrden
    case 'acceso':
      return a.ultimoAccesoOrden - b.ultimoAccesoOrden
  }
}

function iniciales(nombre: string) {
  return nombre
    .split(' ')
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase()
}
