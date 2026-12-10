import { useInstitucion } from './contexto'
import { useTemaOscuro } from './useTemaOscuro'

export const MARCA_SIDEBAR_PREDETERMINADA = new URL('../../assets/kooaly-sidebar-horizontal-negro.png', import.meta.url).href
const MARCA_BLANCA = new URL('../../assets/kooaly-sidebar-horizontal-blanco.png', import.meta.url).href

export function urlMarcaSidebar(svg: string | null | undefined): string {
  return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : MARCA_SIDEBAR_PREDETERMINADA
}

/** La marca horizontal usa la misma configuración y los mismos avisos en todos los portales. */
export function MarcaSidebar({ className = '' }: { className?: string }) {
  const { datos, cargando } = useInstitucion()
  const oscuro = useTemaOscuro()
  if (cargando) return <span className={className} />
  const svg = datos?.marcaSidebarSvg
  return <img src={svg ? urlMarcaSidebar(svg) : oscuro ? MARCA_BLANCA : MARCA_SIDEBAR_PREDETERMINADA} alt={svg ? (datos?.nombre ?? '') : 'Kooaly Educación'} className={className} style={svg ? { filter: oscuro ? 'brightness(0) invert(1)' : 'brightness(0)' } : undefined} />
}
