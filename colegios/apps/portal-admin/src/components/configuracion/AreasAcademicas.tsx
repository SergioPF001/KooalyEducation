import { useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Check, Layers, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
  api,
  Esqueleto,
  EstadoCarga,
  mensajeAmable,
  useRefrescoVisible,
  type AreaCurriculo,
} from '@kooaly/api'
import { Entrada, Seccion, type SeccionForm } from '../ui/formulario'
import { BOTON_ICONO_FANTASMA, BOTON_PRIMARIO } from '../ui/boton'
import { useAreas } from '../../datos'

/* ────────────────────────────────────────────────────────────
   Las áreas del plan de estudios: crear, renombrar, recolorear,
   ordenar y borrar.

   Son las mismas que ofrece el selector de «Nuevo curso» y las
   que agrupan las asignaturas en la libreta, en este orden. Cada
   escritura avisa por tiempo real, así un alta de curso abierta
   en otra pestaña ve el área nueva sin recargar.

   Un área con cursos no se borra: los cursos quedarían fuera del
   selector y sin grupo en la libreta. El botón lo dice en vez de
   dejar que el servidor lo rechace.
   ──────────────────────────────────────────────────────────── */

/** Los colores de la semilla y dos más: se distinguen entre sí a simple vista. */
const COLORES = [
  '#2D6EF0',
  '#E8710A',
  '#188038',
  '#9334E6',
  '#D93025',
  '#0E7490',
  '#C2185B',
  '#6D4C41',
]

const cuantosCursos = (n: number) =>
  n === 0 ? 'Sin cursos' : n === 1 ? '1 curso' : `${n} cursos`

export default function AreasAcademicas({ seccion }: { seccion: SeccionForm }) {
  const { datos, areas, cargando, refrescando, error, recargar } = useAreas()
  const releyendo = useRefrescoVisible(refrescando)

  /* El orden nuevo se ve al pulsar la flecha, sin esperar la vuelta; en
     cuanto llega la lista del servidor, manda la del servidor. */
  const [orden, setOrden] = useState<string[] | null>(null)
  /* Contra `datos` y no contra `areas`: mientras carga, `areas` es un `[]`
     nuevo en cada render y nunca dejaría de «cambiar». */
  const [areasVistas, setAreasVistas] = useState(datos)
  if (areasVistas !== datos) {
    setAreasVistas(datos)
    setOrden(null)
  }
  const lista = orden
    ? orden.map(id => areas.find(a => a.id === id)).filter((a): a is AreaCurriculo => !!a)
    : areas

  const [nuevo, setNuevo] = useState({ nombre: '', color: COLORES[0] })
  const [creando, setCreando] = useState(false)
  const [editando, setEditando] = useState<{ id: string; nombre: string; color: string } | null>(
    null
  )
  const [ocupada, setOcupada] = useState<string | null>(null)
  const [aBorrar, setABorrar] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)

  /** Corre una escritura, muestra su error y relee la lista. */
  const escribir = async (id: string, accion: () => Promise<unknown>) => {
    setOcupada(id)
    setFallo(null)
    try {
      await accion()
      recargar()
      return true
    } catch (problema) {
      setFallo(mensajeAmable(problema))
      return false
    } finally {
      setOcupada(null)
    }
  }

  const crear = async (e: FormEvent) => {
    e.preventDefault()
    const nombre = nuevo.nombre.replace(/\s+/g, ' ').trim()
    if (nombre.length < 2) {
      setFallo('El nombre del área necesita al menos dos letras')
      return
    }
    setCreando(true)
    const hecho = await escribir('nueva', () =>
      api.crearArea({ nombre, codigoColor: nuevo.color })
    )
    setCreando(false)
    if (hecho) {
      /* El color siguiente de la paleta, para que dos áreas seguidas no
         salgan iguales sin querer. */
      setNuevo(n => ({
        nombre: '',
        color: COLORES[(COLORES.indexOf(n.color) + 1) % COLORES.length],
      }))
    }
  }

  const guardarEdicion = async (e: FormEvent) => {
    e.preventDefault()
    if (!editando) return
    const nombre = editando.nombre.replace(/\s+/g, ' ').trim()
    if (nombre.length < 2) {
      setFallo('El nombre del área necesita al menos dos letras')
      return
    }
    const hecho = await escribir(editando.id, () =>
      api.editarArea(editando.id, { nombre, codigoColor: editando.color })
    )
    if (hecho) setEditando(null)
  }

  const mover = (indice: number, paso: -1 | 1) => {
    const ids = lista.map(a => a.id)
    const destino = indice + paso
    if (destino < 0 || destino >= ids.length) return
    ;[ids[indice], ids[destino]] = [ids[destino], ids[indice]]
    setOrden(ids)
    void escribir('orden', () => api.ordenarAreas(ids)).then(hecho => {
      if (!hecho) setOrden(null)
    })
  }

  const borrar = (area: AreaCurriculo) => {
    /* Dos pasos: el primero pide confirmación en el mismo botón. */
    if (aBorrar !== area.id) {
      setABorrar(area.id)
      return
    }
    setABorrar(null)
    void escribir(area.id, () => api.borrarArea(area.id))
  }

  return (
    <Seccion id={seccion.id} titulo={seccion.titulo} descripcion={seccion.descripcion}>
      <EstadoCarga cargando={false} error={error} recargar={recargar} que="las áreas" />

      {fallo && (
        <p role="alert" className="text-[11px] font-medium text-error">
          {fallo}
        </p>
      )}

      {cargando || releyendo ? (
        <ul aria-busy className="flex flex-col">
          {Array.from({ length: Math.max(areas.length, 4) }, (_, i) => (
            <li
              key={i}
              className="flex items-center gap-3 border-b border-outline-variant py-3 last:border-b-0"
            >
              <Esqueleto className="h-3 w-3 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Esqueleto className="h-3 w-40" />
                <Esqueleto className="h-2.5 w-16" />
              </div>
            </li>
          ))}
        </ul>
      ) : lista.length === 0 ? (
        <p className="py-4 text-center text-[11px] font-medium text-on-surface-variant">
          Todavía no hay áreas. Creá la primera abajo: los cursos se agrupan en ellas.
        </p>
      ) : (
        <ul className="flex flex-col">
          {lista.map((area, i) => {
            const enEdicion = editando?.id === area.id
            const ocupadaEsta = ocupada === area.id

            return (
              <li
                key={area.id}
                className={`flex items-center gap-3 border-b border-outline-variant py-2 last:border-b-0 ${
                  ocupadaEsta ? 'opacity-60' : ''
                }`}
              >
                {enEdicion ? (
                  <form
                    onSubmit={e => void guardarEdicion(e)}
                    className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                  >
                    <SelectorColor
                      valor={editando.color}
                      onCambio={color => setEditando({ ...editando, color })}
                    />
                    <Entrada
                      autoFocus
                      className="min-w-[180px] flex-1"
                      value={editando.nombre}
                      maxLength={80}
                      onChange={e => setEditando({ ...editando, nombre: e.target.value })}
                      onKeyDown={e => e.key === 'Escape' && setEditando(null)}
                      aria-label="Nombre del área"
                    />
                    <button
                      type="submit"
                      disabled={ocupadaEsta}
                      aria-label="Guardar el área"
                      title="Guardar"
                      className={BOTON_ICONO_FANTASMA}
                    >
                      <Check size={16} strokeWidth={2.25} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditando(null)}
                      aria-label="Cancelar la edición"
                      title="Cancelar"
                      className={BOTON_ICONO_FANTASMA}
                    >
                      <X size={16} strokeWidth={2.25} />
                    </button>
                  </form>
                ) : (
                  <>
                    <span
                      aria-hidden
                      className="h-3 w-3 shrink-0 rounded-full bg-outline"
                      style={area.codigoColor ? { background: area.codigoColor } : undefined}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-semibold text-on-surface">
                        {area.nombre}
                      </p>
                      <p className="text-[10px] font-medium text-on-surface-variant">
                        {cuantosCursos(area.cursos)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center">
                      <button
                        type="button"
                        onClick={() => mover(i, -1)}
                        disabled={i === 0 || ocupada !== null}
                        aria-label={`Subir ${area.nombre}`}
                        title="Subir"
                        className={BOTON_ICONO_FANTASMA}
                      >
                        <ArrowUp size={16} strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        onClick={() => mover(i, 1)}
                        disabled={i === lista.length - 1 || ocupada !== null}
                        aria-label={`Bajar ${area.nombre}`}
                        title="Bajar"
                        className={BOTON_ICONO_FANTASMA}
                      >
                        <ArrowDown size={16} strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFallo(null)
                          setABorrar(null)
                          setEditando({
                            id: area.id,
                            nombre: area.nombre,
                            color: area.codigoColor ?? COLORES[0],
                          })
                        }}
                        disabled={ocupada !== null}
                        aria-label={`Editar ${area.nombre}`}
                        title="Editar"
                        className={BOTON_ICONO_FANTASMA}
                      >
                        <Pencil size={15} strokeWidth={2} />
                      </button>

                      {aBorrar === area.id ? (
                        <button
                          type="button"
                          onClick={() => borrar(area)}
                          onBlur={() => setABorrar(null)}
                          autoFocus
                          className="h-9 rounded-[7px] px-2.5 text-[11px] font-semibold text-error outline-none transition-colors hover:bg-error-container focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          ¿Borrar?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => borrar(area)}
                          disabled={area.cursos > 0 || ocupada !== null}
                          aria-label={`Borrar ${area.nombre}`}
                          title={
                            area.cursos > 0
                              ? 'Tiene cursos: pasalos a otra área antes de borrarla'
                              : 'Borrar'
                          }
                          className={`${BOTON_ICONO_FANTASMA} hover:text-error`}
                        >
                          <Trash2 size={15} strokeWidth={2} />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* Alta: el color y el nombre en una línea, como una fila más. */}
      <form
        onSubmit={e => void crear(e)}
        className="flex flex-wrap items-center gap-2 border-t border-outline-variant pt-4"
      >
        <SelectorColor valor={nuevo.color} onCambio={color => setNuevo(n => ({ ...n, color }))} />
        <Entrada
          icono={Layers}
          className="min-w-[200px] flex-1"
          value={nuevo.nombre}
          maxLength={80}
          onChange={e => setNuevo(n => ({ ...n, nombre: e.target.value }))}
          placeholder="Nueva área, ej. Educación Física"
          aria-label="Nombre de la nueva área"
        />
        <button type="submit" disabled={creando} className={BOTON_PRIMARIO}>
          <Plus size={16} strokeWidth={2} />
          {creando ? 'Añadiendo…' : 'Añadir área'}
        </button>
      </form>
    </Seccion>
  )
}

/**
 * El color de un área: un punto que abre la paleta.
 *
 * La paleta es fija y corta a propósito: con un selector libre salían áreas
 * casi del mismo tono, y en el listado de cursos no se distinguían.
 */
function SelectorColor({ valor, onCambio }: { valor: string; onCambio: (c: string) => void }) {
  const [abierto, setAbierto] = useState(false)

  return (
    <div
      className="relative"
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(false)
      }}
    >
      <button
        type="button"
        onClick={() => setAbierto(a => !a)}
        aria-label="Color del área"
        aria-expanded={abierto}
        className="flex h-9 w-9 items-center justify-center rounded-[7px] outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="h-4 w-4 rounded-full" style={{ background: valor }} />
      </button>

      {abierto && (
        <div
          role="listbox"
          aria-label="Colores"
          className="absolute left-0 top-full z-20 mt-1 grid w-[148px] grid-cols-4 gap-1 rounded-xl bg-surface p-2 shadow-lg"
        >
          {COLORES.map(color => (
            <button
              key={color}
              type="button"
              role="option"
              aria-selected={color === valor}
              aria-label={color}
              onClick={() => {
                onCambio(color)
                setAbierto(false)
              }}
              className="flex h-8 w-8 items-center justify-center rounded-[7px] outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-white"
                style={{ background: color }}
              >
                {color === valor && <Check size={12} strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
