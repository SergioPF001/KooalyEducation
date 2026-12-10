import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'

/**
 * Esqueleto de la lista de chats.
 *
 * Gemelo de la fila de `ListaChats`: el retrato de 40px, el nombre con el
 * adelanto del último mensaje debajo, y a la derecha la hora con el globo de
 * no leídos.
 *
 * Lo monta `ListaChats`, justo donde irían las conversaciones: debajo de la
 * franja fija con el buscador y las píldoras de filtro, que se quedan en su
 * sitio porque son controles y no esperan a nadie. Si el esqueleto los
 * sustituyera, al cargar la lista entraría empujándolos hacia abajo.
 */
export function ListaChatsEsqueleto({ filas = 7 }: { filas?: number }) {
  return (
    <ZonaEsqueleto que="tus conversaciones" className="flex flex-col gap-0.5">
      {Array.from({ length: filas }, (_, i) => (
        <div
          key={i}
          /* Plana y con la misma caja que la fila de verdad: al llegar los
             chats no se mueve nada. */
          className="flex w-full items-center gap-3 rounded-[10px] px-2 py-2.5"
        >
          <Esqueleto className="h-10 w-10 rounded-full" />

          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Esqueleto className="h-3.5 w-[55%]" />
            <Esqueleto className="h-3 w-[80%]" />
          </span>

          <span className="flex shrink-0 flex-col items-end gap-1">
            <Esqueleto className="h-2.5 w-9" />
          </span>
        </div>
      ))}
    </ZonaEsqueleto>
  )
}

/**
 * Esqueleto del hilo de mensajes.
 *
 * Las burbujas alternan de lado —una propia, dos ajenas— porque una columna
 * de bloques todos alineados a la izquierda no se lee como una conversación.
 * Los anchos también cambian: los mensajes no miden todos lo mismo.
 */
const BURBUJAS: { mia: boolean; ancho: string; alto: string }[] = [
  { mia: false, ancho: 'w-[52%]', alto: 'h-12' },
  { mia: true, ancho: 'w-[38%]', alto: 'h-9' },
  { mia: false, ancho: 'w-[64%]', alto: 'h-16' },
  { mia: false, ancho: 'w-[30%]', alto: 'h-9' },
  { mia: true, ancho: 'w-[46%]', alto: 'h-12' },
]

export function HiloMensajesEsqueleto() {
  return (
    <ZonaEsqueleto que="los mensajes" className="flex flex-col gap-3 px-4 py-4">
      {BURBUJAS.map((b, i) => (
        <div key={i} className={`flex ${b.mia ? 'justify-end' : 'justify-start'}`}>
          <Esqueleto className={`${b.ancho} ${b.alto} rounded-[8px]`} />
        </div>
      ))}
    </ZonaEsqueleto>
  )
}
