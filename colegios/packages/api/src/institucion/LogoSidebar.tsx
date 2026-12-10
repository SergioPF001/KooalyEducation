import { NavLink } from 'react-router-dom'
import { useInstitucion } from './contexto'
import { useTemaOscuro } from './useTemaOscuro'

const ICONO_NEGRO = new URL('../../assets/kooaly-sidebar-icono-negro.png', import.meta.url).href
const ICONO_BLANCO = new URL('../../assets/kooaly-sidebar-icono-blanco.png', import.meta.url).href

/** El mismo logo institucional en la barra contraída de todos los portales. */
export function LogoSidebar({ alAbrirMenu }: { alAbrirMenu?: () => void } = {}) {
  const institucion = useInstitucion()
  const oscuro = useTemaOscuro()
  const logo = (oscuro ? institucion.logoOscuro : null) ?? institucion.logo
  const bajando = oscuro && institucion.datos?.logoOscuroArchivoId
    ? institucion.bajandoLogoOscuro : institucion.bajandoLogo
  const imagen = institucion.cargando || bajando ? null : (
    <img
      src={logo ?? (oscuro ? ICONO_BLANCO : ICONO_NEGRO)}
      alt={logo ? (institucion.datos?.nombre ?? '') : 'Kooaly'}
      width={36}
      height={36}
      className={`h-9 w-9 max-h-full max-w-full shrink-0 object-contain ${oscuro && logo && !institucion.logoOscuro ? 'brightness-0 invert' : ''}`}
    />
  )
  /* 44px de cuadro: es lo que entra en la columna contraída (47px útiles)
     dejando aire alrededor del cuadro blanco del hover. */
  if (alAbrirMenu) return (
    <button type="button" onClick={alAbrirMenu} aria-label="Expandir menú" title="Expandir menú" className="portal-sidebar-brand flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-primary">
      {imagen}
    </button>
  )
  return (
    <NavLink
      to="/home"
      aria-label={`${institucion.datos?.nombre ?? 'Kooaly'} — Inicio`}
      className="portal-sidebar-brand flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px]"
    >
      {imagen}
    </NavLink>
  )
}
