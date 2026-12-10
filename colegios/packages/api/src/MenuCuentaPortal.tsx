import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { ChevronsUpDown, LogOut, UserRound, type LucideIcon } from 'lucide-react'
import { useUrlAvatar } from './archivos'
import { useSesion } from './sesion'
import './portal-layout.css'

export interface OpcionCuentaPortal {
  to: string
  texto: string
  icono: LucideIcon
}

interface Props {
  cuenta: { nombreCompleto: string; email: string; avatar?: string | null }
  opciones: readonly OpcionCuentaPortal[]
  expandido?: boolean
  movil?: boolean
}

/** Cuenta al pie del menú. El panel sale del rail para evitar su recorte. */
export function MenuCuentaPortal({ cuenta, opciones, expandido = false, movil = false }: Props) {
  const avatar = useUrlAvatar(cuenta.avatar)
  const { salir } = useSesion()
  const [abierto, setAbierto] = useState(false)
  const [posicion, setPosicion] = useState({ left: 8, top: 8 })
  const boton = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const enfocarUltimo = useRef(false)
  const menuId = useId()

  useLayoutEffect(() => {
    if (!abierto) return
    const trigger = boton.current
    const menu = panel.current
    if (!trigger || !menu) return

    const colocar = () => {
      const rect = trigger.getBoundingClientRect()
      if (!rect.width || !rect.height) {
        setAbierto(false)
        return
      }
      const rail = trigger.closest('.portal-sidebar')?.getBoundingClientRect()
      const ancho = menu.offsetWidth
      const alto = menu.offsetHeight
      // En escritorio queda 8 px dentro del borde exterior de los paneles.
      const margen = rail ? 16 : 8
      const left = Math.max(margen, Math.min(rail ? rail.right + margen : rect.right - ancho, window.innerWidth - ancho - margen))
      const top = Math.max(margen, Math.min(rail ? rect.bottom - alto : rect.top - alto - 8, window.innerHeight - alto - margen))
      setPosicion(actual => actual.left === left && actual.top === top ? actual : { left, top })
    }
    colocar()
    const items = menu.querySelectorAll<HTMLElement>('[role="menuitem"]')
    items[enfocarUltimo.current ? items.length - 1 : 0]?.focus()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(colocar)
    observer?.observe(menu)
    observer?.observe(trigger)
    const rail = trigger.closest('.portal-sidebar')
    if (rail) observer?.observe(rail)
    window.addEventListener('resize', colocar)
    window.addEventListener('scroll', colocar, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', colocar)
      window.removeEventListener('scroll', colocar, true)
    }
  }, [abierto])

  useEffect(() => {
    if (!abierto) return
    const fuera = (event: PointerEvent) => {
      const target = event.target as Node
      if (!boton.current?.contains(target) && !panel.current?.contains(target)) setAbierto(false)
    }
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setAbierto(false)
      boton.current?.focus()
    }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', escape)
    }
  }, [abierto])

  const navegarMenu = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab') {
      setAbierto(false)
      boton.current?.focus()
      return
    }
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    const actual = items.indexOf(document.activeElement as HTMLElement)
    const siguiente = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : event.key === 'ArrowDown' ? (actual + 1) % items.length
        : event.key === 'ArrowUp' ? (actual - 1 + items.length) % items.length : null
    if (siguiente === null) return
    event.preventDefault()
    items[siguiente]?.focus()
  }

  return (
    <div className={`portal-account${movil ? ' portal-account--mobile' : ''}`}>
      <button
        ref={boton}
        type="button"
        aria-label="Tu cuenta"
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? menuId : undefined}
        title={expandido || movil ? undefined : 'Tu cuenta'}
        className="portal-account-trigger"
        onClick={() => { enfocarUltimo.current = false; setAbierto(actual => !actual) }}
        onKeyDown={event => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          enfocarUltimo.current = event.key === 'ArrowUp'
          setAbierto(true)
        }}
      >
        <span className={`portal-account-avatar${avatar ? '' : ' portal-account-avatar--fallback'}`} aria-hidden="true">
          {avatar ? <img src={avatar} alt="" /> : <UserRound size={22} strokeWidth={1.7} />}
        </span>
        {(expandido || movil) && <span className="portal-account-label">{movil ? 'Cuenta' : 'Tu cuenta'}</span>}
        {expandido && !movil && <ChevronsUpDown className="portal-account-chevron" size={14} strokeWidth={1.6} />}
      </button>
      {abierto && createPortal(
        <div
          ref={panel}
          id={menuId}
          role="menu"
          aria-label="Cuenta"
          className="portal-floating-menu portal-account-menu"
          style={posicion}
          onKeyDown={navegarMenu}
        >
          <div className="portal-account-identity">
            <p>{cuenta.nombreCompleto}</p>
            <span>{cuenta.email}</span>
          </div>
          <div className="portal-account-options">
            <p className="portal-account-caption">Cuenta</p>
            {opciones.map(({ to, texto, icono: Icono }) => (
              <Link key={to} to={to} role="menuitem" className="portal-account-option" onClick={() => setAbierto(false)}>
                <Icono size={18} strokeWidth={1.6} aria-hidden="true" />
                <span>{texto}</span>
              </Link>
            ))}
          </div>
          <div className="portal-account-signout">
            <button type="button" role="menuitem" className="portal-account-option portal-account-option--danger" onClick={() => { setAbierto(false); void salir() }}>
              <LogOut size={18} strokeWidth={1.6} aria-hidden="true" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>, document.body,
      )}
    </div>
  )
}
