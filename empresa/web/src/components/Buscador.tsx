import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, ClipboardList, CreditCard, Ticket, LoaderCircle, Search } from 'lucide-react'
import { api } from '../lib/api'
import { useSesion } from '../lib/sesion'
import { ESTADO_SOLICITUD, ESTADO_SUSCRIPCION, ESTADO_TICKET } from '../lib/formato'
import type { ResumenSolicitud, ResumenSuscripcion, ResumenTicket } from '../lib/tipos'
import { unir } from './ui'

interface Resultado {
  clave: string
  grupo: string
  titulo: string
  detalle: string
  a: string
  icono: typeof Search
}

interface Cliente {
  id: string
  nombre: string
  email: string
  instituciones: string | null
}

const normal = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Búsqueda de la barra superior. Lee lo que el usuario puede ver (sus
 * solicitudes, suscripciones y tickets; el equipo, además, los clientes) la
 * primera vez que se enfoca, y filtra en el navegador mientras se escribe.
 */
export default function Buscador({ compacto = false }: { compacto?: boolean }) {
  const { equipo } = useSesion()
  const navegar = useNavigate()
  const [texto, setTexto] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(0)
  const [indice, setIndice] = useState<Resultado[] | null>(null)
  const cargando = useRef(false)
  const caja = useRef<HTMLDivElement>(null)
  const entrada = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!compacto) return
    const atajo = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        entrada.current?.focus()
      }
    }
    document.addEventListener('keydown', atajo)
    return () => document.removeEventListener('keydown', atajo)
  }, [compacto])

  function cargar() {
    if (indice || cargando.current) return
    cargando.current = true
    const base = equipo ? '/equipo' : ''
    void Promise.all([
      api<ResumenSolicitud[]>(equipo ? '/solicitudes?estado=todas' : '/solicitudes').catch(() => []),
      api<ResumenSuscripcion[]>('/suscripciones').catch(() => []),
      api<ResumenTicket[]>('/tickets').catch(() => []),
      equipo ? api<Cliente[]>('/equipo/clientes').catch(() => []) : Promise.resolve([] as Cliente[]),
    ]).then(([solicitudes, suscripciones, tickets, clientes]) => {
      setIndice([
        ...suscripciones.map((s) => ({
          clave: `sus${s.id}`,
          grupo: 'Suscripciones',
          titulo: s.nombre_institucion,
          detalle: `${ESTADO_SUSCRIPCION[s.estado].texto}${equipo ? ` · ${s.cliente_nombre}` : ''}`,
          a: `${base}/suscripciones/${s.id}`,
          icono: CreditCard,
        })),
        ...solicitudes
          .filter((s) => !s.suscripcion_id || equipo)
          .map((s) => ({
            clave: `sol${s.id}`,
            grupo: 'Solicitudes',
            titulo: s.nombre_institucion ?? 'Solicitud sin nombre',
            detalle: `${ESTADO_SOLICITUD[s.estado].texto}${equipo ? ` · ${s.cliente_nombre} · ${s.cliente_email}` : ''}`,
            a: `${base}/solicitudes/${s.id}`,
            icono: ClipboardList,
          })),
        ...clientes.map((c) => ({
          clave: `cli${c.id}`,
          grupo: 'Clientes',
          titulo: c.nombre,
          detalle: [c.email, c.instituciones].filter(Boolean).join(' · '),
          a: `/equipo/clientes?q=${encodeURIComponent(c.email)}`,
          icono: Building2,
        })),
        ...tickets.map((t) => ({
          clave: `tic${t.id}`,
          grupo: 'Soporte',
          titulo: `#${t.numero} ${t.asunto}`,
          detalle: `${ESTADO_TICKET[t.estado].texto}${equipo ? ` · ${t.cliente_nombre}` : ''}`,
          a: `/soporte/${t.id}`,
          icono: Ticket,
        })),
      ])
    })
  }

  const resultados = useMemo(() => {
    const q = normal(texto.trim())
    if (!q || !indice) return []
    const vistos: Record<string, number> = {}
    return indice.filter((r) => {
      if (!normal(`${r.titulo} ${r.detalle}`).includes(q)) return false
      vistos[r.grupo] = (vistos[r.grupo] ?? 0) + 1
      return vistos[r.grupo] <= 5
    })
  }, [texto, indice])

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false)
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [abierto])

  function ir(r: Resultado) {
    navegar(r.a)
    setTexto('')
    setAbierto(false)
  }

  function teclas(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      setAbierto(false)
      e.currentTarget.blur()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActivo((a) => Math.min(a + 1, resultados.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActivo((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && resultados[activo]) {
      e.preventDefault()
      ir(resultados[activo])
    }
  }

  const mostrar = abierto && texto.trim().length > 0
  return (
    <div ref={caja} className="relative w-full max-w-[460px]">
      <Search size={compacto ? 15 : 17} strokeWidth={2} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-on-surface-variant" />
      <input
        ref={entrada}
        type="search"
        value={texto}
        onChange={(e) => {
          // También al escribir: el foco puede llegar sin evento (autocompletar, otra pestaña).
          cargar()
          setTexto(e.target.value)
          setActivo(0)
          setAbierto(true)
        }}
        onFocus={() => {
          cargar()
          setAbierto(true)
        }}
        onKeyDown={teclas}
        placeholder={compacto ? 'Buscar en el panel' : equipo ? 'Busca instituciones, clientes o tickets' : 'Busca en Kooaly'}
        aria-label="Buscar"
        role="combobox"
        aria-expanded={mostrar}
        aria-controls="resultados-busqueda"
        className={unir('h-10 w-full rounded-[8px] border border-outline-variant bg-surface pl-10 text-sm text-on-surface placeholder:text-text-muted transition-colors hover:border-border-hover focus:border-outline focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden', compacto ? 'pr-[70px]' : 'pr-3')}
      />
      {compacto && <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1 text-[11px] text-on-surface-variant"><kbd className="rounded-[4px] bg-surface-container px-1 py-0.5">Ctrl</kbd><kbd className="rounded-[4px] bg-surface-container px-1 py-0.5">K</kbd></span>}
      {mostrar && (
        <div id="resultados-busqueda" role="listbox" className="aparecer absolute top-12 right-0 left-0 z-30 max-h-[420px] overflow-y-auto rounded-[8px] border border-outline-variant bg-surface p-1.5 shadow-lg">
          {!indice ? (
            <p className="flex items-center gap-2 px-3 py-3 text-sm text-on-surface-variant">
              <LoaderCircle size={16} className="animate-spin" /> Buscando…
            </p>
          ) : resultados.length === 0 ? (
            <p className="px-3 py-3 text-sm text-on-surface-variant">Sin resultados para «{texto.trim()}».</p>
          ) : (
            resultados.map((r, i) => (
              <div key={r.clave}>
                {(i === 0 || resultados[i - 1].grupo !== r.grupo) && (
                  <p className="px-3 pt-2.5 pb-1 text-[11px] font-semibold tracking-wide text-text-muted uppercase">{r.grupo}</p>
                )}
                <button
                  type="button"
                  role="option"
                  aria-selected={i === activo}
                  onMouseEnter={() => setActivo(i)}
                  onClick={() => ir(r)}
                  className={unir('flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-left', i === activo && 'bg-surface-container')}
                >
                  <r.icono size={17} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-on-surface">{r.titulo}</span>
                    <span className="block truncate text-xs text-on-surface-variant">{r.detalle}</span>
                  </span>
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
