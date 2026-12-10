import { useMemo, useState } from 'react'
import { ChevronUp, Trash2 } from 'lucide-react'
import AlumnoCard from '../alumnos/AlumnoCard'
import { type Alumno } from '../../data/alumnos'
import { mensajeAmable } from '@kooaly/api'
import { SelectorVista, type Vista } from '../ui/explorador'
import AvatarPersona from '../ui/AvatarPersona'
import { BOTON_PELIGRO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Nómina de un grupo —el aula o el curso—: las mismas tarjetas,
   la misma tabla y las mismas acciones de selección en las dos
   páginas. Quién arma la lista y cómo se rotula el resumen lo
   decide quien la usa.
   ──────────────────────────────────────────────────────────── */

type Campo = 'nombre' | 'apoderado' | 'matriculado'

const columnas: { campo: Campo; label: string; clase: string }[] = [
  { campo: 'nombre', label: 'Alumno', clase: '' },
  { campo: 'apoderado', label: 'Apoderado', clase: '' },
  { campo: 'matriculado', label: 'Matriculado', clase: 'hidden sm:table-cell' },
]

export default function NominaAlumnos({
  alumnos: nomina,
  busqueda,
  resumen,
  quitarTexto,
  avisoQuitar,
  onQuitar,
  abierto,
  onAbrir,
}: {
  /** Matriculados del grupo, antes de filtrar y de quitar. */
  alumnos: Alumno[]
  busqueda: string
  /** Rótulo del encabezado: cuántos se ven de cuántos quedan matriculados. */
  resumen: (visibles: number, matriculados: number) => string
  quitarTexto: string
  /** Qué implica quitar, para la confirmación: se lee antes de hacerlo. */
  avisoQuitar: string
  /** Los saca del grupo en el servidor; la nómina se relee al terminar. */
  onQuitar: (ids: string[]) => Promise<void>
  /** Id del alumno cuyo perfil se está viendo al costado. */
  abierto?: string | null
  /** Con esto, tocar la tarjeta o la fila abre al alumno en vez de marcarlo. */
  onAbrir?: (alumno: Alumno) => void
}) {
  const [orden, setOrden] = useState<{ campo: Campo; asc: boolean }>({
    campo: 'nombre',
    asc: true,
  })
  const [vista, setVista] = useState<Vista>('grid')
  const [sel, setSel] = useState<Set<string>>(() => new Set())
  const [favoritos, setFavoritos] = useState<Set<string>>(() => new Set())
  const [quitando, setQuitando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)

  const matriculados = nomina

  const alumnos = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    const filtrados = matriculados.filter(
      a => q === '' || `${a.nombre} ${a.apoderado}`.toLowerCase().includes(q)
    )
    const signo = orden.asc ? 1 : -1
    return [...filtrados].sort((a, b) => signo * comparar(a, b, orden.campo))
  }, [matriculados, busqueda, orden])

  const ordenarPor = (campo: Campo) =>
    setOrden(prev => (prev.campo === campo ? { campo, asc: !prev.asc } : { campo, asc: true }))

  const alternar = (set: Set<string>, id: string) => {
    const next = new Set(set)
    if (!next.delete(id)) next.add(id)
    return next
  }

  /**
   * Saca alumnos del grupo en el servidor. Antes solo los escondía de la
   * pantalla y al recargar volvían: ahora se confirma, se guarda y la nómina
   * se relee con lo que de verdad quedó.
   */
  const quitar = async (ids: string[]) => {
    if (ids.length === 0 || quitando) return
    const unico = ids.length === 1 ? nomina.find(a => a.id === ids[0]) : undefined
    const quien = unico ? unico.nombre : `estos ${ids.length} alumnos`
    if (!window.confirm(`¿${quitarTexto} a ${quien}?\n\n${avisoQuitar}`)) return

    setQuitando(true)
    setFallo(null)
    try {
      await onQuitar(ids)
      setSel(prev => {
        const next = new Set(prev)
        ids.forEach(id => next.delete(id))
        return next
      })
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setQuitando(false)
    }
  }

  const seleccionados = [...sel].filter(id => matriculados.some(a => a.id === id))

  return (
    <>
      {/* Resumen de la sección y selector de vista */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 pb-3 pt-[18px]">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h2 className="text-[13px] font-semibold text-on-surface">Alumnos</h2>

          {seleccionados.length > 0 ? (
            <>
              <span className="text-[11px] font-medium text-on-surface-variant">
                {seleccionados.length} seleccionado
                {seleccionados.length > 1 ? 's' : ''}
              </span>
              <button
                type="button"
                onClick={() => void quitar(seleccionados)}
                disabled={quitando}
                className={BOTON_PELIGRO}
              >
                <Trash2 size={13} strokeWidth={1.75} />
                {quitando ? 'Quitando…' : quitarTexto}
              </button>
            </>
          ) : (
            <span className="text-[11px] font-medium text-on-surface-variant">
              {resumen(alumnos.length, matriculados.length)}
            </span>
          )}
        </div>

        <SelectorVista vista={vista} onCambio={setVista} />
      </div>

      {fallo && (
        <p role="alert" className="shrink-0 pb-2 text-[11px] font-medium leading-4 text-error">
          {fallo}
        </p>
      )}

      {/* Nómina en tarjetas */}
      {vista === 'grid' ? (
        alumnos.length > 0 ? (
          // El padding interno deja aire para el realce de la primera fila
          <div className="-mx-1.5 grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-1.5 pb-2 pt-1.5 [grid-template-columns:repeat(auto-fill,minmax(138px,1fr))]">
            {alumnos.map(alumno => (
              <AlumnoCard
                key={alumno.id}
                alumno={alumno}
                abierta={alumno.id === abierto}
                onClick={onAbrir ? () => onAbrir(alumno) : undefined}
                elegido={sel.has(alumno.id)}
                favorito={favoritos.has(alumno.id)}
                onElegir={() => setSel(prev => alternar(prev, alumno.id))}
                onFavorito={() => setFavoritos(prev => alternar(prev, alumno.id))}
                onQuitar={() => void quitar([alumno.id])}
                quitarTexto={quitarTexto}
              />
            ))}
          </div>
        ) : (
          <p className="flex flex-1 items-center justify-center px-4 py-10 text-center text-xs font-medium text-on-surface-variant">
            Ningún alumno coincide con la búsqueda.
          </p>
        )
      ) : (
        /* Nómina en tabla */
        <div className="min-h-0 flex-1 overflow-hidden rounded-[14px] border border-outline-variant">
          <div className="h-full overflow-y-auto">
            <table className="w-full border-separate border-spacing-0">
              <thead className="sticky top-0 z-10 bg-surface">
                <tr>
                  <th scope="col" className="w-10 border-b border-outline-variant px-4">
                    <span className="sr-only">Seleccionar</span>
                  </th>
                  {columnas.map(col => (
                    <th
                      key={col.campo}
                      scope="col"
                      aria-sort={
                        orden.campo === col.campo
                          ? orden.asc
                            ? 'ascending'
                            : 'descending'
                          : undefined
                      }
                      className={`h-[42px] border-b border-outline-variant px-4 text-left text-[11px] font-semibold text-on-surface-variant ${col.clase}`}
                    >
                      <button
                        type="button"
                        onClick={() => ordenarPor(col.campo)}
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
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {alumnos.map(alumno => {
                  const elegido = sel.has(alumno.id)
                  return (
                    <tr
                      key={alumno.id}
                      onClick={() =>
                        onAbrir ? onAbrir(alumno) : setSel(prev => alternar(prev, alumno.id))
                      }
                      className={`cursor-pointer transition-colors ${
                        alumno.id === abierto
                          ? 'bg-surface-container'
                          : elegido
                            ? 'bg-primary-container'
                            : 'hover:bg-surface-container-low'
                      }`}
                    >
                      <Celda clase="w-10">
                        <input
                          type="checkbox"
                          checked={elegido}
                          onChange={() => setSel(prev => alternar(prev, alumno.id))}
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

                      <Celda clase="hidden whitespace-nowrap tabular-nums sm:table-cell">
                        {alumno.matriculado}
                      </Celda>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {alumnos.length === 0 && (
              <p className="px-4 py-10 text-center text-xs font-medium text-on-surface-variant">
                Ningún alumno coincide con la búsqueda.
              </p>
            )}
          </div>
        </div>
      )}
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
  }
}
