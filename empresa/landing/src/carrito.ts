import { useSyncExternalStore } from 'react'
import { planEnLinea, type PlanEnLinea } from './planes'

/**
 * El carrito vive en el navegador: un plan para una institución. El checkout
 * del panel comparte dominio y lo vacía cuando el pago se confirma.
 */
const CLAVE = 'kooaly:carrito'
const CAMBIO = 'kooaly:carrito-cambio'

export function leerCarrito(): PlanEnLinea | null {
  try {
    return planEnLinea(localStorage.getItem(CLAVE))?.compra.clave ?? null
  } catch {
    return null
  }
}

export function guardarCarrito(plan: PlanEnLinea | null) {
  try {
    if (plan) localStorage.setItem(CLAVE, plan)
    else localStorage.removeItem(CLAVE)
  } catch {
    /* Sin almacenamiento el plan sigue viajando en la dirección. */
  }
  window.dispatchEvent(new Event(CAMBIO))
}

function escuchar(avisar: () => void) {
  window.addEventListener(CAMBIO, avisar)
  window.addEventListener('storage', avisar)
  return () => {
    window.removeEventListener(CAMBIO, avisar)
    window.removeEventListener('storage', avisar)
  }
}

export const useCarrito = () => useSyncExternalStore(escuchar, leerCarrito)
