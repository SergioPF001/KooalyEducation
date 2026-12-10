/// <reference lib="dom" />

/**
 * Se inyecta en el <head> de los cuatro portales, antes del primer pintado.
 * Autocontenida: Vite serializa esta función como un script sin dependencias.
 */
export function aplicarTemaInicial(): void {
  const url = new URL(window.location.href)
  const recibido = url.searchParams.get('kooaly_tema')
  let guardado: string | null = null
  try { guardado = window.localStorage.getItem('theme') } catch { /* Navegación sin almacenamiento. */ }
  const preferencia = recibido === 'light' || recibido === 'dark' ? recibido
    : guardado === 'light' || guardado === 'dark' ? guardado : null
  const oscuro = preferencia ? preferencia === 'dark'
    : (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false)
  document.documentElement.classList.toggle('dark', oscuro)
  try { window.localStorage.setItem('theme', oscuro ? 'dark' : 'light') } catch { /* El tema sigue funcionando. */ }
  if (recibido !== null) {
    url.searchParams.delete('kooaly_tema')
    window.history.replaceState(window.history.state, '', url.href)
  }
}
