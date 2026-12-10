import { Download, FileText } from 'lucide-react'
import {
  formatoDe,
  formatoPeso,
  guardarArchivo,
  ImagenesDelMensaje,
  TARJETA,
  TARJETA_PULSABLE,
  type Archivo,
  type Mensaje,
} from '@kooaly/api'
import AvatarChat from './AvatarChat'
import Resaltado from './Resaltado'

/**
 * Un mensaje del historial supervisado.
 *
 * Misma forma que la burbuja de los portales, y por el mismo motivo: un hilo
 * en el que todo cae del mismo lado se lee como un registro, no como una
 * conversación, y en supervisión lo que hay que entender es justamente quién
 * le dijo qué a quién.
 *
 * ── Qué va a la derecha ─────────────────────────────────────
 *
 * En el portal del alumno la derecha es «yo». Acá no hay un «yo»:
 * administración lee, no participa. Así que la derecha es **la cuenta cuyo
 * expediente se está mirando** —la que da nombre a la página—, y la izquierda
 * todos los demás. Leído así, el hilo se recorre desde el punto de vista de
 * la persona que se está supervisando, que es lo que se vino a hacer.
 *
 * Por eso la burbuja de la derecha tampoco dice «Tú»: dice su nombre, porque
 * quien lee no es quien escribió.
 */
export default function BurbujaAuditada({
  mensaje,
  autor,
  avatar,
  /** El mensaje es de la cuenta supervisada: va a la derecha. */
  suyo,
  resaltar,
}: {
  mensaje: Mensaje
  autor: string
  /** Foto de quien escribió; sin ella, sus iniciales. */
  avatar?: string | null
  suyo: boolean
  /** Lo que se está buscando en el hilo, para marcarlo en el texto. */
  resaltar?: string
}) {
  const hora = new Date(mensaje.enviadoEn).toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const imagenes = mensaje.adjuntos?.filter(a => formatoDe(a.nombre) === 'imagen') ?? []
  const documentos = mensaje.adjuntos?.filter(a => formatoDe(a.nombre) !== 'imagen') ?? []

  return (
    <div className={`flex w-full gap-3 ${suyo ? 'flex-row-reverse' : ''}`}>
      <AvatarChat nombre={autor} avatar={avatar} tam={36} />

      <div
        className={`flex min-w-0 max-w-[520px] flex-col gap-1.5 ${
          suyo ? 'items-end' : 'items-start'
        }`}
      >
        {/* Quién y cuándo */}
        <div className={`flex items-center gap-2 ${suyo ? 'flex-row-reverse' : ''}`}>
          <span className="text-sm font-bold leading-5 text-on-surface">{autor}</span>
          <span className="text-xs font-normal leading-4 text-on-surface-variant">{hora}</span>
        </div>

        {mensaje.cuerpo && (
          <p
            className={`whitespace-pre-line px-3.5 py-2.5 text-sm leading-[22px] ${
              suyo
                ? 'rounded-[8px] rounded-br-sm bg-action text-on-action'
                : `rounded-[8px] rounded-bl-sm ${TARJETA} text-on-surface`
            }`}
          >
            <Resaltado texto={mensaje.cuerpo} termino={resaltar} />
          </p>
        )}

        {/* Las imágenes en miniatura, que se abren en grande; el resto, su
            ficha con descarga. */}
        <ImagenesDelMensaje
          imagenes={imagenes.map(a => ({ id: a.id, nombre: a.nombre }))}
          className={TARJETA}
        />
        {documentos.map(adjunto => (
          <FichaAdjunto key={adjunto.id} adjunto={adjunto} />
        ))}
      </div>
    </div>
  )
}

/**
 * El adjunto de un mensaje que no es imagen: nombre y peso, y se descarga.
 *
 * Administración puede leer los archivos de mensajería —el almacén se los
 * sirve a quien supervisa el módulo—, así que supervisar incluye abrir lo que
 * se mandó, no solo saber que se mandó algo.
 */
function FichaAdjunto({ adjunto }: { adjunto: Archivo }) {
  return (
    <button
      type="button"
      onClick={() => void guardarArchivo(adjunto.id, adjunto.nombre)}
      title={`Descargar ${adjunto.nombre}`}
      className={`flex max-w-full items-center gap-2 rounded-xl px-3 py-2 text-[13px] leading-5 text-on-surface outline-none focus-visible:ring-2 focus-visible:ring-primary ${TARJETA_PULSABLE}`}
    >
      <FileText size={16} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
      <span className="truncate font-medium">{adjunto.nombre}</span>
      <span className="shrink-0 text-on-surface-variant">{formatoPeso(adjunto.bytes)}</span>
      <Download size={14} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
    </button>
  )
}
