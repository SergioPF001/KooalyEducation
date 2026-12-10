import { MessageCircle, Search } from 'lucide-react'
import { type ChatResumen } from '@kooaly/api'
import PillOpciones from '../ui/PillOpciones'
import AvatarChat from './AvatarChat'
import { avatarDelChat } from './avatar-del-chat'
import Resaltado from './Resaltado'

/* ────────────────────────────────────────────────────────────
   La columna de chats del historial supervisado.

   Misma forma que la lista de los portales: el buscador y el
   filtro en una franja fija arriba, y debajo las conversaciones
   como filas planas, que es lo único que se desplaza.

   Lo que cambia respecto a los portales es lo que *no* está:
   acá no se abre un chat nuevo, así que no hay resultados del
   directorio ni botón de redactar. Administración lee lo que ya
   existe.
   ──────────────────────────────────────────────────────────── */

/** Las dos vistas de la lista, igual que en el portal del alumno. */
const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'grupos', label: 'Grupos' },
] as const

export type FiltroChats = (typeof FILTROS)[number]['id']

/** Fila de la lista: plana, con el gris del hover como única respuesta. */
const FILA = 'hover:bg-surface-container'
/** La fila del chat abierto. */
const FILA_ELEGIDA = 'bg-primary-container'

/** La hora del último mensaje, que es lo que se lee a la derecha de la fila. */
function hora(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export default function ListaChatsAuditados({
  chats,
  cuentaId,
  abiertoId,
  busqueda,
  filtro,
  onBuscar,
  onFiltrar,
  onElegir,
}: {
  chats: ChatResumen[]
  /** La cuenta supervisada: en los chats de a dos va la foto del otro lado. */
  cuentaId: string | undefined
  abiertoId: string | undefined
  busqueda: string
  filtro: FiltroChats
  onBuscar: (valor: string) => void
  onFiltrar: (filtro: FiltroChats) => void
  onElegir: (id: string) => void
}) {
  return (
    <>
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-outline-variant bg-surface px-3 py-2.5">
        <div className="relative">
          <Search
            size={16}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            type="search"
            value={busqueda}
            onChange={e => onBuscar(e.target.value)}
            placeholder="Buscar"
            aria-label="Buscar conversaciones de esta cuenta"
            className="h-10 w-full rounded-[8px] border border-outline-variant bg-surface pl-9 pr-3 text-sm font-normal text-on-surface outline-none transition-[color,background-color,border-color,box-shadow] placeholder:text-on-surface-variant focus:border-action focus:ring-[3px] focus:ring-brand-a20"
          />
        </div>

        <PillOpciones
          opciones={FILTROS}
          valor={filtro}
          onCambio={onFiltrar}
          etiqueta="Filtrar conversaciones"
          className="w-full"
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 py-2">
        {/* Dos vacíos distintos: «no encontré» cuando se está acotando la
            lista, y «no hay» cuando la cuenta no tiene ninguna. El segundo lo
            explica con todas sus letras el hilo de al lado, así que acá va
            corto para no decir lo mismo dos veces en la misma pantalla. */}
        {chats.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <MessageCircle
              size={30}
              strokeWidth={1.75}
              aria-hidden
              className="text-on-surface-variant/50"
            />
            <p className="text-sm font-normal leading-5 text-on-surface-variant">
              {busqueda.trim() || filtro !== 'todos'
                ? 'Ninguna conversación coincide.'
                : 'Sin conversaciones.'}
            </p>
          </div>
        )}

        <ul className="flex flex-col gap-0.5">
          {chats.map(chat => {
            const abierto = chat.id === abiertoId
            return (
              <li key={chat.id}>
                <button
                  type="button"
                  onClick={() => onElegir(chat.id)}
                  aria-current={abierto ? 'true' : undefined}
                  className={`flex w-full items-center gap-3 rounded-[10px] px-2 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                    abierto ? FILA_ELEGIDA : FILA
                  }`}
                >
                  <AvatarChat
                    nombre={chat.titulo}
                    avatar={avatarDelChat(chat, cuentaId)}
                    tam={40}
                  />

                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold leading-5 text-on-surface">
                      <Resaltado texto={chat.titulo} termino={busqueda} />
                    </span>
                    <span className="truncate text-[13px] font-normal leading-5 text-on-surface-variant">
                      <Resaltado
                        texto={chat.ultimoMensaje ?? 'Todavía no hay mensajes'}
                        termino={busqueda}
                      />
                    </span>
                  </span>

                  <span className="shrink-0 text-[11px] font-normal leading-4 text-on-surface-variant">
                    {hora(chat.ultimoMensajeEn)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}
