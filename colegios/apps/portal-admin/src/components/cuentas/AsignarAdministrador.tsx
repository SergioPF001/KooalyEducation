import { forwardRef, useEffect, useMemo, useState } from 'react'
import { Check, Search, X } from 'lucide-react'
import {
  MODULOS_ADMIN,
  mensajeAmable,
  type AccesoAdministrativo,
  type CandidatoAdministracion,
  type ModuloAdmin,
} from '@kooaly/api'
import { panelAnimado } from '../ui/modal'
import { degradados, iniciales } from '../ui/explorador-utils'
import { BOTON_FANTASMA, BOTON_PELIGRO, BOTON_PRIMARIO } from '../ui/boton'

/* ────────────────────────────────────────────────────────────
   Asignar administrador, como sección de la pestaña
   «Administración» y no como ventana: se abre encima de la lista
   y la lista sigue a la vista, así se ve a quién ya se le dio qué
   mientras se marca lo nuevo.

   A la izquierda se elige una cuenta que ya existe —un docente,
   un apoderado—; a la derecha, los módulos del panel agrupados
   como en su menú. Lo que se guarda es el estado final de las
   casillas: desmarcar un módulo es quitarlo, y dejarlas todas en
   blanco es quitarle el acceso al panel. La cuenta lo nota en el
   acto: su menú cambia sin que tenga que volver a entrar.
   ──────────────────────────────────────────────────────────── */

/** Los grupos del menú del panel, en su orden. */
const GRUPOS = [...new Set(MODULOS_ADMIN.map(m => m.grupo))]

const PAPEL: Record<string, string> = {
  docente: 'Docente',
  apoderado: 'Padre o apoderado',
}

type Elegida = { usuarioId: string; nombre: string; email: string; papel: string }

const AsignarAdministrador = forwardRef<
  HTMLElement,
  {
    candidatos: CandidatoAdministracion[]
    /** Con una cuenta que ya tiene acceso, la sección edita sus módulos. */
    inicial?: AccesoAdministrativo
    onGuardar: (usuarioId: string, modulos: ModuloAdmin[]) => Promise<unknown>
    onCerrar: () => void
  }
>(function AsignarAdministrador({ candidatos, inicial, onGuardar, onCerrar }, ref) {
  /* Entra deslizándose, igual que las ventanas del portal: arranca oculta y
     aparece en el fotograma siguiente. */
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(id)
  }, [])

  const [elegida, setElegida] = useState<Elegida | null>(inicial ?? null)
  const [marcados, setMarcados] = useState<Set<ModuloAdmin>>(() => new Set(inicial?.modulos ?? []))
  /** Lo que ya tenía la cuenta al abrir: sin cambios no hay nada que guardar. */
  const [original, setOriginal] = useState<Set<ModuloAdmin>>(() => new Set(inicial?.modulos ?? []))
  const [busqueda, setBusqueda] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const editando = Boolean(inicial)

  const sugerencias = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    const lista = texto
      ? candidatos.filter(c => `${c.nombre} ${c.email}`.toLowerCase().includes(texto))
      : candidatos
    return lista.slice(0, 6)
  }, [candidatos, busqueda])

  const hayCambios = marcados.size !== original.size || [...marcados].some(m => !original.has(m))
  const todos = marcados.size === MODULOS_ADMIN.length

  function elegir(c: CandidatoAdministracion) {
    setElegida(c)
    /* Si ya tenía módulos, arranca con esos marcados: elegir a alguien que ya
       administra Pagos no debería sugerir quitárselo. */
    setMarcados(new Set(c.modulos))
    setOriginal(new Set(c.modulos))
    setBusqueda('')
    setError('')
  }

  function alternar(clave: ModuloAdmin) {
    setMarcados(previos => {
      const siguiente = new Set(previos)
      if (!siguiente.delete(clave)) siguiente.add(clave)
      return siguiente
    })
    setError('')
  }

  async function guardar(modulos: ModuloAdmin[]) {
    if (!elegida) return setError('Elegí la cuenta que va a administrar.')
    if (!editando && modulos.length === 0) {
      return setError('Marcá al menos un módulo para darle acceso al panel.')
    }

    setGuardando(true)
    try {
      /* En el orden del menú, para que la respuesta y la lista coincidan. */
      await onGuardar(
        elegida.usuarioId,
        MODULOS_ADMIN.map(m => m.clave).filter(c => modulos.includes(c))
      )
      onCerrar()
    } catch (problema) {
      setError(mensajeAmable(problema))
      setGuardando(false)
    }
  }

  return (
    <section
      ref={ref}
      aria-label={editando ? `Permisos de ${inicial?.nombre}` : 'Asignar administrador'}
      className={`scroll-mt-6 rounded-[14px] bg-surface shadow-[0_2px_10px_rgba(15,23,42,0.04)] ${panelAnimado(
        visible
      )}`}
    >
      <header className="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-on-surface">
            {editando ? `Permisos de ${inicial?.nombre}` : 'Asignar administrador'}
          </h2>
          <p className="mt-1 text-[11px] font-medium leading-4 text-on-surface-variant">
            La cuenta ve en su menú una sección «Administración» con solo los módulos que marques.
          </p>
        </div>
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar la sección"
          className="text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <X size={18} strokeWidth={1.75} />
        </button>
      </header>

      <div className="grid gap-6 px-5 pb-5 lg:grid-cols-[minmax(260px,340px)_1fr]">
        {/* ── La cuenta ── */}
        <div className="min-w-0">
          <p className="pb-2 text-[11px] font-semibold text-on-surface-variant">Cuenta</p>

          {elegida ? (
            <div className="flex items-center gap-3 rounded-[12px] bg-surface-container-low px-3 py-2.5">
              <Avatar nombre={elegida.nombre} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-on-surface">{elegida.nombre}</p>
                <p className="truncate text-[11px] text-on-surface-variant">
                  {PAPEL[elegida.papel] ?? elegida.papel} · {elegida.email}
                </p>
              </div>
              {!editando && (
                <button
                  type="button"
                  onClick={() => {
                    setElegida(null)
                    setMarcados(new Set())
                    setOriginal(new Set())
                  }}
                  className="shrink-0 text-[11px] font-semibold text-primary hover:underline"
                >
                  Cambiar
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex h-11 items-center rounded-[7px] border border-outline-variant bg-surface px-4 transition-colors focus-within:border-primary">
                <Search
                  size={15}
                  strokeWidth={1.75}
                  className="mr-2.5 shrink-0 text-on-surface-variant"
                />
                <input
                  autoFocus
                  value={busqueda}
                  onChange={e => {
                    setBusqueda(e.target.value)
                    setError('')
                  }}
                  placeholder="Buscar docente o apoderado"
                  aria-label="Buscar cuenta"
                  className="h-full w-full bg-transparent text-xs font-medium text-on-surface outline-none placeholder:text-on-surface-variant"
                />
              </div>

              <ul className="mt-1.5 space-y-0.5">
                {sugerencias.map(c => (
                  <li key={c.usuarioId}>
                    <button
                      type="button"
                      onClick={() => elegir(c)}
                      className="flex w-full items-center gap-3 rounded-[10px] px-2 py-2 text-left transition-colors hover:bg-surface-container-low"
                    >
                      <Avatar nombre={c.nombre} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-on-surface">
                          {c.nombre}
                        </span>
                        <span className="block truncate text-[11px] text-on-surface-variant">
                          {PAPEL[c.papel] ?? c.papel} · {c.email}
                        </span>
                      </span>
                      {c.modulos.length > 0 && (
                        <span className="shrink-0 text-[10px] font-semibold text-on-surface-variant">
                          {c.modulos.length} módulo{c.modulos.length === 1 ? '' : 's'}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
                {sugerencias.length === 0 && (
                  <li className="px-2 py-4 text-center text-[11px] font-medium text-on-surface-variant">
                    {candidatos.length === 0
                      ? 'No hay docentes ni apoderados activos a los que darles acceso.'
                      : 'Ninguna cuenta coincide con la búsqueda.'}
                  </li>
                )}
              </ul>
            </>
          )}
        </div>

        {/* ── Los módulos ── */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3 pb-2">
            <p className="text-[11px] font-semibold text-on-surface-variant">
              Módulos del panel{' '}
              <span className="font-medium text-on-surface-variant/80">
                · {marcados.size} de {MODULOS_ADMIN.length}
              </span>
            </p>
            <button
              type="button"
              disabled={!elegida}
              onClick={() =>
                setMarcados(todos ? new Set() : new Set(MODULOS_ADMIN.map(m => m.clave)))
              }
              className="text-[11px] font-semibold text-primary hover:underline disabled:pointer-events-none disabled:opacity-40"
            >
              {todos ? 'Quitar todos' : 'Marcar todos'}
            </button>
          </div>

          {/* Sin cuenta elegida las casillas se ven pero no se tocan: dicen qué
              se va a poder dar, sin prometer que ya se puede. */}
          <div
            className={`grid gap-x-6 gap-y-4 sm:grid-cols-2 ${
              elegida ? '' : 'pointer-events-none opacity-45'
            }`}
          >
            {GRUPOS.map(grupo => (
              <fieldset key={grupo} className="min-w-0">
                <legend className="pb-1 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  {grupo}
                </legend>
                <div className="space-y-0.5">
                  {MODULOS_ADMIN.filter(m => m.grupo === grupo).map(m => {
                    const activo = marcados.has(m.clave)
                    return (
                      <label
                        key={m.clave}
                        className={`flex cursor-pointer items-center gap-3 rounded-[10px] px-2 py-2 transition-colors ${
                          activo ? 'bg-surface-container-low' : 'hover:bg-surface-container-low'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={activo}
                          disabled={!elegida}
                          onChange={() => alternar(m.clave)}
                          className="h-4 w-4 shrink-0 cursor-pointer rounded-[5px] accent-primary"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-on-surface">
                            {m.nombre}
                          </span>
                          <span className="block truncate text-[11px] text-on-surface-variant">
                            {m.descripcion}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        </div>
      </div>

      <footer className="flex flex-wrap items-center gap-3 border-t border-outline-variant px-5 py-4">
        {/* El hueco de la izquierda es para el error; sin él, empuja los
            botones a la derecha. */}
        <p className="mr-auto min-w-0 flex-1 text-[11px] font-medium leading-4 text-error">
          {error}
        </p>

        {editando && (
          <button
            type="button"
            disabled={guardando}
            onClick={() => void guardar([])}
            className={BOTON_PELIGRO}
          >
            Quitar acceso
          </button>
        )}
        <button type="button" onClick={onCerrar} className={BOTON_FANTASMA}>
          Cancelar
        </button>
        <button
          type="button"
          disabled={guardando || !elegida || (editando && !hayCambios)}
          onClick={() => void guardar([...marcados])}
          className={`${BOTON_PRIMARIO} disabled:opacity-50`}
        >
          <Check size={15} strokeWidth={2.25} />
          {guardando ? 'Guardando…' : editando ? 'Guardar permisos' : 'Asignar'}
        </button>
      </footer>
    </section>
  )
})

export default AsignarAdministrador

function Avatar({ nombre }: { nombre: string }) {
  return (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-bold text-white ${
        degradados[nombre.length % degradados.length]
      }`}
    >
      {iniciales(nombre)}
    </span>
  )
}
