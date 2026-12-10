import { UserRound, ReceiptText, Sparkles } from 'lucide-react'
import { MenuCuentaPortal } from '@kooaly/api'
import { useCuenta } from '../../datos'

const opciones = [
  { to: '/perfil', texto: 'Mi perfil', icono: UserRound },
  { to: '/facturacion', texto: 'Facturación', icono: ReceiptText },
  { to: '/plan', texto: 'Explorar planes', icono: Sparkles },
]

export default function AccountMenu({ expandido = false, movil = false }: { expandido?: boolean; movil?: boolean }) {
  const cuenta = useCuenta()
  return <MenuCuentaPortal cuenta={cuenta} opciones={opciones} expandido={expandido} movil={movil} />
}
