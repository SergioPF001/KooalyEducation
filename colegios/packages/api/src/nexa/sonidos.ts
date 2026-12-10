import tick from './sonidos/tick.wav?url'
import tickClick from './sonidos/tick_click.wav?url'
import dragButton from './sonidos/drag_button.wav?url'
import selectOption from './sonidos/select_option.wav?url'
import newChat from './sonidos/newchat.wav?url'

/* ────────────────────────────────────────────────────────────
   Los sonidos del panel de Nexa.

   Van por Web Audio y no por <audio>: cada archivo se decodifica
   una vez y se toca sin espera, y dos pasadas rápidas sobre
   botones vecinos se superponen en vez de cortarse.
   ──────────────────────────────────────────────────────────── */

/**
 * Cuánto se suben. Los archivos vienen muy bajos (picos de -30 a -37 dBFS) y
 * casi no se oían: ×8 son +18 dB, que deja el más alto en -12.5 dBFS, lejos de
 * saturar. Es una sola ganancia para todos, así se conserva el equilibrio
 * entre ellos —el clic sigue siendo más suave que el «pasar»—.
 */
const VOLUMEN = 8

const ARCHIVOS = {
  /** Pasar el mouse sobre una opción: historial, cerrar, archivar, una conversación. */
  opcion: tick,
  /** Pulsar una opción o un botón. */
  clic: tickClick,
  /** Pasar el mouse sobre un botón de acción, como «Nueva». */
  boton: dragButton,
  /** Cambiar entre «Activas» y «Archivadas». */
  pestana: selectOption,
  /** Se abrió una conversación en blanco desde «Nueva». */
  nuevoChat: newChat,
} as const

export type SonidoNexa = keyof typeof ARCHIVOS

let contexto: AudioContext | null = null
let salida: GainNode | null = null
const cargados = new Map<SonidoNexa, Promise<AudioBuffer | null>>()

/**
 * Antes del primer gesto de la persona el navegador no deja sonar nada, y
 * crear el contexto igual solo deja un aviso en la consola: ni se intenta. En
 * la práctica siempre hubo uno, porque el panel se abre con un clic.
 */
function puedeSonar(): boolean {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return false
  return navigator.userActivation?.hasBeenActive ?? true
}

function elContexto(): AudioContext {
  contexto ??= new AudioContext()
  return contexto
}

/** Todos los sonidos pasan por la misma ganancia antes de los parlantes. */
function laSalida(c: AudioContext): GainNode {
  if (!salida) {
    salida = c.createGain()
    salida.gain.value = VOLUMEN
    salida.connect(c.destination)
  }
  return salida
}

function cargar(sonido: SonidoNexa): Promise<AudioBuffer | null> {
  let carga = cargados.get(sonido)
  if (!carga) {
    carga = fetch(ARCHIVOS[sonido])
      .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then(datos => elContexto().decodeAudioData(datos))
      .catch(() => {
        /* Sin red no hay sonido, pero tampoco se queda mudo para siempre: el
           próximo intento lo vuelve a pedir. */
        cargados.delete(sonido)
        return null
      })
    cargados.set(sonido, carga)
  }
  return carga
}

/** Los deja decodificados al abrir el panel: así el primer «pasar» ya suena a tiempo. */
export function precargarSonidosNexa(): void {
  if (!puedeSonar()) return
  for (const sonido of Object.keys(ARCHIVOS) as SonidoNexa[]) void cargar(sonido)
}

/** Toca un sonido del panel, opcionalmente un instante después. */
export function sonarNexa(sonido: SonidoNexa, retrasoSegundos = 0): void {
  if (!puedeSonar()) return
  const c = elContexto()
  if (c.state === 'suspended') void c.resume().catch(() => {})
  void cargar(sonido).then(buffer => {
    if (!buffer) return
    const fuente = c.createBufferSource()
    fuente.buffer = buffer
    fuente.connect(laSalida(c))
    fuente.start(c.currentTime + retrasoSegundos)
  })
}
