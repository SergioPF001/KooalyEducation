import { useSyncExternalStore } from 'react'

function observarTema(avisar: () => void) {
  const observador = new MutationObserver(avisar)
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observador.disconnect()
}

const esOscuro = () => document.documentElement.classList.contains('dark')
const temaServidor = () => false

export function useTemaOscuro() {
  return useSyncExternalStore(observarTema, esOscuro, temaServidor)
}
