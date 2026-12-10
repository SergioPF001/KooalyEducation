import { useState } from 'react'
import { Download, Eye, EyeOff, FileText } from 'lucide-react'
import { guardarArchivo } from './archivos'
import { esPrevisualizable, VistaPreviaArchivo } from './VistaPreviaArchivo'

/** Adjunto de mensajes o entregas, con vista previa bajo demanda. El tope de
 *  ancho por defecto es el de las burbujas del chat; fuera de ellas se libera. */
export function AdjuntoPrevisualizable({
  archivo,
  ancho = 'max-w-[520px]',
}: {
  archivo: { id: string; nombre: string; peso: string }
  ancho?: string
}) {
  const [viendo, setViendo] = useState(false)
  const previsualizable = esPrevisualizable(archivo.nombre)
  return (
    <div className={`w-full min-w-0 ${ancho}`}>
      <button
        type="button"
        onClick={() => previsualizable ? setViendo(v => !v) : void guardarArchivo(archivo.id, archivo.nombre)}
        aria-expanded={previsualizable ? viendo : undefined}
        aria-label={`${previsualizable ? (viendo ? 'Ocultar vista previa de' : 'Previsualizar') : 'Descargar'} ${archivo.nombre}`}
        className="flex w-full min-w-0 items-center gap-2 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-left text-[13px] leading-5 text-on-surface outline-none hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        <FileText size={16} className="shrink-0 text-on-surface-variant" />
        <span className="min-w-0 flex-1 truncate font-medium">{archivo.nombre}</span>
        <span className="shrink-0 text-on-surface-variant">{archivo.peso}</span>
        {previsualizable ? (viendo ? <EyeOff size={16} /> : <Eye size={16} />) : <Download size={16} />}
      </button>
      {viendo && <div className="mt-2"><VistaPreviaArchivo archivo={{ ...archivo, archivoId: archivo.id }} alto="h-[min(65vh,600px)]" /></div>}
    </div>
  )
}
