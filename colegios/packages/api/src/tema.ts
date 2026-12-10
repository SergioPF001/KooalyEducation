export type TemaNavegador = 'light' | 'dark'

/** La preferencia del navegador no depende de la sesión ni se borra al salir. */
export function guardarTema(tema: TemaNavegador): void {
  document.documentElement.classList.toggle('dark', tema === 'dark')
  try { window.localStorage.setItem('theme', tema) } catch { /* Almacenamiento bloqueado. */ }
}

/** localStorage está aislado por origen: la preferencia acompaña las redirecciones. */
export function urlConTema(destino: string): string {
  const url = new URL(destino, window.location.href)
  if (url.origin !== window.location.origin) {
    url.searchParams.set('kooaly_tema', document.documentElement.classList.contains('dark') ? 'dark' : 'light')
  }
  return url.href
}

/** Mantiene las pestañas del mismo portal al día cuando otra cambia el tema. */
export function sincronizarTemaEntrePestanas(): () => void {
  const recibir = (evento: StorageEvent) => {
    if (evento.key === 'theme' && (evento.newValue === 'light' || evento.newValue === 'dark')) {
      document.documentElement.classList.toggle('dark', evento.newValue === 'dark')
    }
  }
  window.addEventListener('storage', recibir)
  return () => window.removeEventListener('storage', recibir)
}
