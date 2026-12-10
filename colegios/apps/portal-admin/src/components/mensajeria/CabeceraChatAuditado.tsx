import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import type { ChatResumen } from '@kooaly/api'
import AvatarChat from './AvatarChat'
import { avatarDelChat } from './avatar-del-chat'

/**
 * Cabecera del hilo supervisado.
 *
 * Va dentro de la tarjeta de la derecha y por fuera de la zona que se
 * desplaza, así que se queda fija mientras se recorren los mensajes: siempre
 * se ve qué conversación se está leyendo.
 *
 * Una sola acción, y no las dos de los portales: buscar dentro del chat. El
 * menú de allá —silenciar, eliminar— no tiene sentido acá, porque esta vista
 * no participa en la conversación y no puede cambiar nada de ella.
 */
export default function CabeceraChatAuditado({
  chat,
  cuentaId,
  busqueda,
  onBuscar,
}: {
  chat: ChatResumen
  /** La cuenta supervisada: en los chats de a dos va la foto del otro lado. */
  cuentaId: string | undefined
  /** Texto con el que se filtran los mensajes del hilo. */
  busqueda: string
  onBuscar: (valor: string) => void
}) {
  const [buscando, setBuscando] = useState(false)
  const campoRef = useRef<HTMLInputElement>(null)

  // Al abrir la búsqueda el foco va al campo, para escribir sin otro clic.
  useEffect(() => {
    if (buscando) campoRef.current?.focus()
  }, [buscando])

  const cerrarBusqueda = () => {
    setBuscando(false)
    onBuscar('')
  }

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-outline-variant bg-surface px-4 sm:px-5">
      {buscando ? (
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            ref={campoRef}
            value={busqueda}
            onChange={e => onBuscar(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') cerrarBusqueda()
            }}
            placeholder="Buscar en esta conversación…"
            aria-label="Buscar mensajes del chat"
            className="h-9 w-full rounded-full border border-outline-variant bg-surface-container pl-10 pr-4 text-[13px] font-normal text-on-surface outline-none transition-[color,background-color,border-color,box-shadow] placeholder:text-on-surface-variant focus:border-action focus:ring-[3px] focus:ring-brand-a20"
          />
        </div>
      ) : (
        <>
          <AvatarChat nombre={chat.titulo} avatar={avatarDelChat(chat, cuentaId)} tam={32} />

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-bold leading-5 text-on-surface">
              {chat.titulo}
            </h2>
            <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
              {chat.participantes.length} participantes · historial supervisado
            </p>
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => (buscando ? cerrarBusqueda() : setBuscando(true))}
        title={buscando ? 'Cerrar la búsqueda' : 'Buscar mensajes'}
        aria-label={buscando ? 'Cerrar la búsqueda' : 'Buscar mensajes'}
        aria-pressed={buscando}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        {buscando ? <X size={18} strokeWidth={1.75} /> : <Search size={18} strokeWidth={1.75} />}
      </button>
    </header>
  )
}
