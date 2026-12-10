import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { Search, UserRound, X } from 'lucide-react'
import { mensajeAmable, type CuentaDirectorio } from '@kooaly/api'

/* ────────────────────────────────────────────────────────────
   Los vínculos entre apoderados y alumnos, en /cuentas.

   Se manejan desde la cuenta del ALUMNO: ahí se busca a quién
   vincular y se desvincula a quien ya no corresponde. La cuenta
   del apoderado solo muestra a quién representa, porque eso es
   la consecuencia de lo que se vinculó del otro lado.
   ──────────────────────────────────────────────────────────── */

/** Minúsculas y sin tildes, para buscar por nombre o correo. */
const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

const RESULTADOS_MAXIMOS = 8

/**
 * Busca un apoderado por nombre o correo entre los del colegio y lo elige.
 * Con muchos apoderados, una lista desplegable entera no sirve: se escribe y
 * aparecen los que coinciden. Los que ya están vinculados no se ofrecen.
 */
export function BuscadorApoderado({
  apoderados,
  cargando,
  excluir,
  valor,
  onCambio,
}: {
  apoderados: CuentaDirectorio[]
  cargando: boolean
  /** Los `perfilId` de los que ya están vinculados. */
  excluir: string[]
  /** El `perfilId` elegido; vacío sin elegir. */
  valor: string
  onCambio: (perfilId: string) => void
}) {
  const [texto, setTexto] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(0)
  const lista = useId()
  const entrada = useRef<HTMLInputElement>(null)

  const elegido = apoderados.find(a => a.perfilId === valor) ?? null

  const resultados = useMemo(() => {
    const fuera = new Set(excluir)
    const palabras = normalizar(texto).split(/\s+/).filter(Boolean)
    if (!palabras.length) return []
    return apoderados
      .filter(a => !fuera.has(a.perfilId))
      .filter(a => {
        const donde = normalizar(`${a.nombre} ${a.email}`)
        return palabras.every(p => donde.includes(p))
      })
      .slice(0, RESULTADOS_MAXIMOS)
  }, [apoderados, excluir, texto])

  const elegir = (a: CuentaDirectorio) => {
    onCambio(a.perfilId)
    setTexto('')
    setAbierto(false)
  }

  const alPulsar = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setAbierto(true)
      setActivo(i => Math.min(i + 1, Math.max(resultados.length - 1, 0)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActivo(i => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && abierto && resultados[activo]) {
      e.preventDefault()
      elegir(resultados[activo])
    } else if (e.key === 'Escape' && abierto) {
      e.preventDefault()
      setAbierto(false)
    }
  }

  /* Elegido, se muestra como ficha con su ✕ para buscar otro. */
  if (elegido) {
    return (
      <div className="flex h-11 items-center gap-2.5 rounded-[7px] border border-primary bg-surface px-4">
        <UserRound size={15} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
        <span className="min-w-0 flex-1 truncate text-xs text-on-surface">
          <span className="font-semibold">{elegido.nombre}</span>
          <span className="text-on-surface-variant"> · {elegido.email}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            onCambio('')
            requestAnimationFrame(() => entrada.current?.focus())
          }}
          aria-label="Elegir otro apoderado"
          title="Elegir otro"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X size={14} strokeWidth={2} />
        </button>
      </div>
    )
  }

  const mostrar = abierto && normalizar(texto).length > 0
  return (
    <div className="relative">
      <div className="flex h-11 items-center gap-2.5 rounded-[7px] border border-outline-variant bg-surface px-4 transition-colors focus-within:border-primary">
        <Search size={15} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
        <input
          ref={entrada}
          type="text"
          role="combobox"
          aria-expanded={mostrar}
          aria-controls={lista}
          aria-autocomplete="list"
          aria-activedescendant={mostrar && resultados[activo] ? `${lista}-${activo}` : undefined}
          value={texto}
          onChange={e => {
            setTexto(e.target.value)
            setActivo(0)
            setAbierto(true)
          }}
          onFocus={() => setAbierto(true)}
          onBlur={() => setAbierto(false)}
          onKeyDown={alPulsar}
          placeholder={cargando ? 'Cargando apoderados…' : 'Buscar por nombre o correo'}
          className="min-w-0 flex-1 bg-transparent text-xs text-on-surface outline-none placeholder:text-on-surface-variant"
        />
      </div>

      {mostrar && (
        <ul
          id={lista}
          role="listbox"
          className="absolute inset-x-0 top-[calc(100%+4px)] z-30 max-h-72 overflow-y-auto rounded-[7px] border border-outline-variant bg-surface py-1 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.25)]"
        >
          {resultados.length === 0 ? (
            <li className="px-4 py-3 text-xs text-on-surface-variant">
              {cargando ? 'Cargando…' : 'Ningún apoderado coincide con la búsqueda.'}
            </li>
          ) : (
            resultados.map((a, i) => (
              <li
                key={a.perfilId}
                id={`${lista}-${i}`}
                role="option"
                aria-selected={i === activo}
                /* mousedown y no click: el blur del campo cerraría la lista antes. */
                onMouseDown={e => {
                  e.preventDefault()
                  elegir(a)
                }}
                onMouseEnter={() => setActivo(i)}
                className={`flex cursor-pointer flex-col px-4 py-2 ${i === activo ? 'bg-surface-container' : ''}`}
              >
                <span className="truncate text-xs font-semibold text-on-surface">{a.nombre}</span>
                <span className="truncate text-[11px] text-on-surface-variant">
                  {a.email}
                  {/* El directorio pone «Sin pupilos» cuando no representa a nadie. */}
                  {a.meta && a.meta !== 'Sin pupilos' ? ` · Representa a ${a.meta}` : ' · Sin alumnos vinculados'}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}

export interface ApoderadoVinculado {
  apoderadoId: string
  usuarioId: string
  nombre: string
  parentesco: string
  esPrincipal: boolean
}

const PARENTESCO: Record<string, string> = {
  madre: 'Madre',
  padre: 'Padre',
  tutor: 'Tutor',
  otro: 'Otro',
}

/**
 * Los apoderados de un alumno, cada uno con su botón para desvincularlo.
 * Desvincular corta el acceso en el acto, así que pide confirmación ahí
 * mismo, en la fila.
 */
export function ApoderadosDelAlumno({
  apoderados,
  onDesvincular,
}: {
  apoderados: ApoderadoVinculado[]
  onDesvincular: (apoderadoId: string) => Promise<void>
}) {
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!apoderados.length) {
    return (
      <p className="flex min-h-11 items-center rounded-[7px] border border-dashed border-outline-variant px-4 text-xs text-on-surface-variant">
        Todavía no tiene apoderados vinculados.
      </p>
    )
  }

  const desvincular = async (apoderadoId: string) => {
    setOcupado(apoderadoId)
    setError(null)
    try {
      await onDesvincular(apoderadoId)
      setConfirmando(null)
    } catch (e) {
      setError(mensajeAmable(e))
    } finally {
      setOcupado(null)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <ul className="divide-y divide-outline-variant overflow-hidden rounded-[7px] border border-outline-variant bg-surface">
        {apoderados.map(a => (
          <li key={a.apoderadoId} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
            <div className="min-w-0 flex-1">
              <Link
                to={`/cuentas/${a.usuarioId}`}
                className="truncate text-xs font-semibold text-on-surface hover:underline"
              >
                {a.nombre}
              </Link>
              <p className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
                {PARENTESCO[a.parentesco] ?? a.parentesco}
                {a.esPrincipal && (
                  <span className="rounded-full bg-primary-container px-1.5 py-px text-[10px] font-semibold text-primary">
                    Principal
                  </span>
                )}
              </p>
            </div>
            {confirmando === a.apoderadoId ? (
              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-on-surface">Deja de ver al alumno en el acto.</span>
                <button
                  type="button"
                  onClick={() => void desvincular(a.apoderadoId)}
                  disabled={ocupado !== null}
                  className="rounded-[5px] font-semibold text-error outline-none hover:underline focus-visible:ring-2 focus-visible:ring-error disabled:opacity-50"
                >
                  {ocupado === a.apoderadoId ? 'Desvinculando…' : 'Desvincular'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmando(null)}
                  disabled={ocupado !== null}
                  className="rounded-[5px] font-medium text-on-surface-variant outline-none hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setConfirmando(a.apoderadoId)
                }}
                className="h-8 shrink-0 rounded-[7px] border border-outline-variant px-3 text-[11px] font-semibold text-error outline-none transition-colors hover:bg-error/5 focus-visible:ring-2 focus-visible:ring-error"
              >
                Desvincular
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="text-[11px] font-medium text-error">{error}</p>}
    </div>
  )
}

/**
 * A quién representa un apoderado. Solo se lee: el vínculo se arma —y se
 * deshace— desde la cuenta de cada alumno, que es donde se decide.
 */
export function AlumnosQueRepresenta({
  pupilos,
}: {
  pupilos: { alumnoId: string; nombre: string; parentesco: string; esPrincipal: boolean }[]
}) {
  if (!pupilos.length) {
    return (
      <p className="flex min-h-11 items-center rounded-[7px] border border-dashed border-outline-variant px-4 text-xs text-on-surface-variant">
        Todavía no representa a ningún alumno. Se vincula desde la cuenta de cada alumno.
      </p>
    )
  }
  return (
    <ul className="divide-y divide-outline-variant overflow-hidden rounded-[7px] border border-outline-variant bg-surface">
      {pupilos.map(p => (
        <li key={p.alumnoId} className="flex items-center gap-3 px-4 py-2.5">
          <span className="min-w-0 flex-1 truncate text-xs font-semibold text-on-surface">{p.nombre}</span>
          <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-on-surface-variant">
            {PARENTESCO[p.parentesco] ?? p.parentesco}
            {p.esPrincipal && (
              <span className="rounded-full bg-primary-container px-1.5 py-px text-[10px] font-semibold text-primary">
                Principal
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}
