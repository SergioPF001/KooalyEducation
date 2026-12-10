import { UserRound, ClipboardCheck } from 'lucide-react'
import { MenuCuentaPortal } from '@kooaly/api'
import { useCuenta } from '../../datos'

const opciones = [
  { to: '/perfil', texto: 'Mi perfil', icono: UserRound },
  { to: '/calificaciones', texto: 'Calificaciones', icono: ClipboardCheck },
]

export default function AccountMenu({ expandido = false, movil = false }: { expandido?: boolean; movil?: boolean }) {
  const cuenta = useCuenta()
  return <MenuCuentaPortal cuenta={cuenta} opciones={opciones} expandido={expandido} movil={movil} />
}
