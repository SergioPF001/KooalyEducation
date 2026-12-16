/**
 * Lo que Google y las redes leen de cada página: título, descripción y
 * dirección canónica.
 *
 * `index.html` trae ya los de la portada, para los rastreadores que no
 * ejecutan JavaScript (WhatsApp, Facebook, LinkedIn). Acá se ajustan a la
 * ruta abierta. El dominio es el mismo en `index.html`, `robots.txt` y
 * `sitemap.xml`: si cambia, cambia en los cuatro.
 */
export const SITIO = 'https://kooalyedu.com'

type Pagina = { titulo: string; descripcion: string }

const PORTADA: Pagina = {
  titulo: 'Kooaly | Integra a tu Colegio',
  descripcion: 'Kooaly es la plataforma educativa que integra a tu colegio: portales para alumnos, docentes, familias y administración, con notas, tareas y pagos en línea.',
}

const PAGINAS: Record<string, Pagina> = {
  '/': PORTADA,
  '/portales': {
    titulo: 'Portales para alumnos, docentes y familias | Kooaly',
    descripcion: 'Conoce los portales de Kooaly: administración, docentes, alumnos y familias tienen su propio espacio para aprender, organizarse y estar conectados.',
  },
  '/carrito': {
    titulo: 'Carrito de compras | Kooaly',
    descripcion: 'Revisa tu plan de Kooaly y continúa con el pago seguro en línea.',
  },
  /* Mismos títulos que pone LegalPage; esas dos van con noindex mientras estén en revisión. */
  '/terminos-y-condiciones': {
    titulo: 'Términos y condiciones | KooalyEdu',
    descripcion: 'Términos y condiciones de uso de Kooaly, la plataforma educativa web y móvil para colegios del Perú.',
  },
  '/politica-de-privacidad': {
    titulo: 'Política de privacidad de datos | KooalyEdu',
    descripcion: 'Cómo Kooaly trata y protege los datos personales del colegio, sus alumnos, docentes y familias.',
  },
}

function meta(selector: string, valor: string) {
  document.head.querySelector<HTMLMetaElement>(selector)?.setAttribute('content', valor)
}

/**
 * Una ruta que no existe muestra la portada; su canónica es la portada, para
 * que Google no la cuente como otra página con el mismo contenido.
 */
export function aplicarSeo(ruta: string) {
  const conocida = ruta in PAGINAS
  const pagina = PAGINAS[ruta] ?? PORTADA
  const url = `${SITIO}${conocida && ruta !== '/' ? ruta : '/'}`

  document.title = pagina.titulo
  meta('meta[name="description"]', pagina.descripcion)
  meta('meta[property="og:title"]', pagina.titulo)
  meta('meta[property="og:description"]', pagina.descripcion)
  meta('meta[property="og:url"]', url)
  meta('meta[name="twitter:title"]', pagina.titulo)
  meta('meta[name="twitter:description"]', pagina.descripcion)
  document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.setAttribute('href', url)
}
