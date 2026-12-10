/**
 * La dirección de un archivo de `public/` del portal.
 *
 * En local cada portal vive en la raíz de su propio puerto, y `/kooaly-icon.svg`
 * basta. En la red los cuatro comparten el mismo origen detrás del proxy
 * —`/`, `/padres/`, `/profesor/`, `/admin/`—, y una ruta absoluta escrita a
 * mano iría a parar al portal de alumnos, que es el que atiende la raíz: el
 * logo de la libreta, que solo existe en el panel, salía roto.
 *
 * `BASE_URL` es la `base` de Vite de la aplicación que se está sirviendo: `/`
 * en local y el prefijo del portal en modo `network`.
 */
export function recurso(ruta: string): string {
  const base = (import.meta.env?.BASE_URL as string | undefined) ?? '/'
  return `${base.endsWith('/') ? base : `${base}/`}${ruta.replace(/^\//, '')}`
}

/**
 * El `basename` del enrutador: la misma base, sin la barra final. En local es
 * la raíz y el enrutador se comporta como siempre.
 */
export function baseDelEnrutador(): string {
  const base = (import.meta.env?.BASE_URL as string | undefined) ?? '/'
  return base.replace(/\/$/, '') || '/'
}
