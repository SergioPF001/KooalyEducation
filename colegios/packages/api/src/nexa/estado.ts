import { useSyncExternalStore } from 'react'
import { api } from '../endpoints'
import { ErrorApi } from '../errores'
import { portalDeEstaApp } from '../portales'
import type { MensajeNexa } from '../tipos'

/* ────────────────────────────────────────────────────────────
   El estado de Nexa vive fuera de los componentes: en padres,
   profesores y el panel cada pantalla monta su propio rail, y el
   chat no puede cerrarse ni perder la respuesta que está por
   llegar cada vez que se navega.
   ──────────────────────────────────────────────────────────── */

export type VistaNexa = 'chat' | 'historial'

/** Por qué no llegó la respuesta, dicho para quien la esperaba. */
export interface FallaNexa {
  titulo: string
  detalle: string
  /** Si tiene sentido ofrecer «Reintentar» ya mismo. */
  reintentable: boolean
}

export interface EstadoNexa {
  abierto: boolean
  vista: VistaNexa
  /** Nula es una conversación nueva, que el servidor crea con la primera pregunta. */
  conversacionId: string | null
  mensajes: MensajeNexa[]
  cargandoMensajes: boolean
  pensando: boolean
  /** La pregunta en vuelo, o la que falló: se muestra y se puede reintentar. */
  pendiente: string | null
  falla: FallaNexa | null
  /**
   * Lo que se está escribiendo. Vive acá y no en el cuadro de texto: así no
   * se pierde al navegar, y una pregunta detenida vuelve a él para editarla.
   */
  borrador: string
  /** Sube con cada respuesta: el historial sabe que tiene que recargarse. */
  version: number
}

let estado: EstadoNexa = {
  abierto: false,
  vista: 'chat',
  conversacionId: null,
  mensajes: [],
  cargandoMensajes: false,
  pensando: false,
  pendiente: null,
  falla: null,
  borrador: '',
  version: 0,
}
const oyentes = new Set<() => void>()
let enVuelo: AbortController | null = null
let cargaDeMensajes: AbortController | null = null
/** Cuántos paneles hay montados: al cerrar sesión no queda ninguno. */
let paneles = 0

function poner(cambio: Partial<EstadoNexa>) {
  estado = { ...estado, ...cambio }
  marcarPagina()
  oyentes.forEach(o => o())
}

/**
 * Con el chat abierto, la raíz lleva `data-nexa="abierto"` y `nexa.css` corre
 * el contenido de la página. Solo si hay un panel a la vista: la pantalla de
 * acceso no se corre aunque se haya salido con el chat abierto.
 */
function marcarPagina() {
  if (typeof document === 'undefined') return
  const raiz = document.documentElement
  if (estado.abierto && paneles > 0) raiz.dataset.nexa = 'abierto'
  else delete raiz.dataset.nexa
}

/** Lo llama cada panel al montarse; devuelve con qué darse de baja. */
export function registrarPanelNexa(): () => void {
  paneles++
  marcarPagina()
  return () => {
    paneles--
    marcarPagina()
  }
}

export function useNexa(): EstadoNexa {
  return useSyncExternalStore(
    o => {
      oyentes.add(o)
      return () => oyentes.delete(o)
    },
    () => estado,
  )
}

/** En qué portal corre esta app: Nexa le habla a cada uno de lo suyo. */
export const portalNexa = () => portalDeEstaApp()

export const abrirNexa = () => poner({ abierto: true })
export const cerrarNexa = () => poner({ abierto: false })
export const alternarNexa = () => poner({ abierto: !estado.abierto })
export const verHistorialNexa = () => poner({ vista: 'historial' })
export const verChatNexa = () => poner({ vista: 'chat' })
export const escribirNexa = (borrador: string) => poner({ borrador })
/** El historial cambió por fuera de una pregunta: archivar, desarchivar. */
export const refrescarHistorialNexa = () => poner({ version: estado.version + 1 })

/** Una conversación en blanco. Si había una pregunta en vuelo, se corta. */
export function nuevaConversacionNexa() {
  enVuelo?.abort()
  cargaDeMensajes?.abort()
  poner({
    vista: 'chat',
    conversacionId: null,
    mensajes: [],
    cargandoMensajes: false,
    pensando: false,
    pendiente: null,
    falla: null,
  })
}

/** Vuelve a una conversación del historial y trae sus mensajes. */
export async function abrirConversacionNexa(id: string) {
  enVuelo?.abort()
  cargaDeMensajes?.abort()
  const control = new AbortController()
  cargaDeMensajes = control
  poner({
    vista: 'chat',
    conversacionId: id,
    mensajes: [],
    cargandoMensajes: true,
    pensando: false,
    pendiente: null,
    falla: null,
  })
  try {
    const mensajes = await api.mensajesNexa(id, control.signal)
    if (cargaDeMensajes === control) poner({ mensajes, cargandoMensajes: false })
  } catch (e) {
    if (control.signal.aborted) return
    poner({ cargandoMensajes: false, falla: fallaDe(e) })
  }
}

/** Le pregunta a Nexa. La pregunta queda a la vista mientras piensa. */
export async function preguntarANexa(texto: string) {
  const pregunta = texto.trim()
  const portal = portalNexa()
  if (!pregunta || estado.pensando || !portal) return

  const control = new AbortController()
  enVuelo = control
  const conversacionId = estado.conversacionId ?? undefined
  poner({ pensando: true, pendiente: pregunta, falla: null, borrador: '' })
  try {
    const r = await api.preguntarANexa(
      { portal, texto: pregunta, conversacionNexaId: conversacionId },
      control.signal
    )
    if (enVuelo !== control) return
    poner({
      conversacionId: r.conversacion.id,
      mensajes: [...estado.mensajes, ...r.mensajes],
      pensando: false,
      pendiente: null,
      version: estado.version + 1,
    })
  } catch (e) {
    if (control.signal.aborted || enVuelo !== control) return
    poner({ pensando: false, falla: fallaDe(e) })
  } finally {
    if (enVuelo === control) enVuelo = null
  }
}

/** Vuelve a mandar la pregunta que falló. */
export function reintentarNexa() {
  const pregunta = estado.pendiente
  if (!pregunta) return
  poner({ pendiente: null, falla: null })
  void preguntarANexa(pregunta)
}

/**
 * Corta la espera. La pregunta vuelve al cuadro de texto para corregirla; si
 * el servidor llega a responder igual, la respuesta queda en el historial.
 */
export function detenerNexa() {
  if (!estado.pensando) return
  const pregunta = estado.pendiente
  enVuelo?.abort()
  enVuelo = null
  poner({ pensando: false, pendiente: null, borrador: pregunta ?? estado.borrador })
}

/** Una conversación salió del historial: si era la abierta, se empieza otra. */
export function olvidarConversacionNexa(id: string) {
  if (estado.conversacionId === id) nuevaConversacionNexa()
  poner({ version: estado.version + 1 })
}

/** El motivo de cada falla, con lo que se puede hacer al respecto. */
export function fallaDe(e: unknown): FallaNexa {
  if (!(e instanceof ErrorApi)) {
    return {
      titulo: 'Algo salió mal con Nexa.',
      detalle: 'Volvé a intentar en un momento.',
      reintentable: true,
    }
  }
  const causa = e.detalles?.causa
  if (e.codigo === 'SIN_CONEXION') {
    return {
      titulo: 'No pudimos conectarnos con Nexa.',
      detalle: 'Revisá tu conexión y volvé a intentar.',
      reintentable: true,
    }
  }
  if (e.codigo === 'REGLA_VIOLADA' && causa === 'limite') {
    const minutos = Number(e.detalles?.minutos) || 1
    return {
      titulo: 'Hiciste muchas preguntas seguidas.',
      detalle: `Vas a poder seguir preguntando en ${minutos} min.`,
      reintentable: false,
    }
  }
  if (e.codigo === 'NO_ENCONTRADO') {
    return {
      titulo: 'Esta conversación ya no existe.',
      detalle: 'Empezá una nueva desde el historial.',
      reintentable: false,
    }
  }
  if (e.codigo === 'DEPENDENCIA_CAIDA') {
    switch (causa) {
      case 'sin_configurar':
        return {
          titulo: 'Nexa todavía no está disponible.',
          detalle: 'El colegio aún no la activó. Probá de nuevo más tarde.',
          reintentable: false,
        }
      case 'saturado':
        return {
          titulo: 'Nexa está con muchas consultas.',
          detalle: 'Esperá unos segundos y volvé a intentar.',
          reintentable: true,
        }
      case 'tiempo_agotado':
        return {
          titulo: 'Nexa tardó demasiado en responder.',
          detalle: 'Volvé a intentar; si la pregunta es muy larga, probá acortarla.',
          reintentable: true,
        }
      case 'rechazado':
        return {
          titulo: 'Nexa no pudo procesar tu pregunta.',
          detalle: 'Probá escribirla de otra forma o volvé a intentar en un rato.',
          reintentable: true,
        }
      default:
        return {
          titulo: 'No pudimos conectarnos con Nexa.',
          detalle: 'Volvé a intentar en un momento.',
          reintentable: true,
        }
    }
  }
  return {
    titulo: 'Algo salió mal con Nexa.',
    detalle: 'Volvé a intentar en un momento.',
    reintentable: true,
  }
}
