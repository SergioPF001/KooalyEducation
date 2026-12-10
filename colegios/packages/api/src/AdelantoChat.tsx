import { Image as IconoImagen, Paperclip } from 'lucide-react'
import type { AdjuntoUltimo, ChatResumen } from './tipos'

/* ────────────────────────────────────────────────────────────
   El adelanto de un chat en la lista: quién escribió el último
   mensaje —«Tú» o su nombre de pila— y, si adjuntó algo, una
   píldora gris en vez del nombre del archivo. Lo comparten los
   portales; la app móvil tiene su propia copia.
   ──────────────────────────────────────────────────────────── */

/** «Tú» si lo escribió quien mira; si no, el nombre de pila de quien lo envió. */
export function autorDelUltimo(
  chat: Pick<ChatResumen, 'ultimoAutorId' | 'participantes'>,
  miId: string | null | undefined,
): string | null {
  if (!chat.ultimoAutorId) return null
  if (chat.ultimoAutorId === miId) return 'Tú'
  const autor = chat.participantes.find(p => p.usuarioId === chat.ultimoAutorId)
  return autor?.nombre.trim().split(/\s+/)[0] || null
}

/** «Imagen adjunta», «3 imágenes», «Archivo adjunto», «2 archivos». */
export function rotuloAdjunto(adjunto: AdjuntoUltimo): string {
  if (adjunto.tipo === 'imagen') return adjunto.cantidad === 1 ? 'Imagen adjunta' : `${adjunto.cantidad} imágenes`
  return adjunto.cantidad === 1 ? 'Archivo adjunto' : `${adjunto.cantidad} archivos`
}

/** La píldora gris del adjunto, para ir en línea con el texto del adelanto. */
export function PildoraAdjunto({ adjunto }: { adjunto: AdjuntoUltimo }) {
  const Icono = adjunto.tipo === 'imagen' ? IconoImagen : Paperclip
  return (
    <span className="mr-1 inline-flex items-center gap-1 rounded-full bg-surface-container px-2 align-[-1px] text-[11px] font-medium leading-[18px] text-on-surface-variant">
      <Icono size={12} strokeWidth={2} aria-hidden className="shrink-0" />
      {rotuloAdjunto(adjunto)}
    </span>
  )
}
