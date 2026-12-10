import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, LockKeyhole } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import { Esqueleto, EstadoCarga, type ChatResumen, type Mensaje } from '@kooaly/api'
import AvatarPersona from '../../components/ui/AvatarPersona'
import BurbujaAuditada from '../../components/mensajeria/BurbujaAuditada'
import CabeceraChatAuditado from '../../components/mensajeria/CabeceraChatAuditado'
import ListaChatsAuditados, {
  type FiltroChats,
} from '../../components/mensajeria/ListaChatsAuditados'
import { useChatsAuditadosDeCuenta, useDetalleCuenta, useMensajesAuditados } from '../../datos'

/* ────────────────────────────────────────────────────────────
   Supervisión institucional: lectura del historial de una
   cuenta, sin participar en el chat.

   La pantalla es la misma que ven el alumno y el docente en su
   portal —lista a la izquierda, hilo a la derecha, mensajes a
   dos lados— y eso es deliberado: quien supervisa tiene que
   leer la conversación tal como la leyeron ellos. Lo que se
   quita es todo lo que sería participar: redactar, silenciar,
   borrar y abrir un chat nuevo.
   ──────────────────────────────────────────────────────────── */

export default function ChatCuentaPage() {
  const { id } = useParams()
  const detalle = useDetalleCuenta(id)
  const auditoria = useChatsAuditadosDeCuenta(id)

  const [seleccionado, setSeleccionado] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<FiltroChats>('todos')
  const [busquedaHilo, setBusquedaHilo] = useState('')

  const chats = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    return auditoria.chats.filter(
      c =>
        (filtro === 'todos' || c.tipo === 'grupo') &&
        (!texto || `${c.titulo} ${c.ultimoMensaje ?? ''}`.toLowerCase().includes(texto))
    )
  }, [auditoria.chats, busqueda, filtro])

  const abierto = chats.find(c => c.id === seleccionado) ?? chats[0] ?? null
  const mensajes = useMensajesAuditados(abierto?.id)

  if (detalle.cargando && !detalle.cuenta) return <PantallaEsqueleto />
  if (!detalle.cuenta && detalle.error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6">
        <EstadoCarga
          cargando={false}
          error={detalle.error}
          recargar={detalle.recargar}
          que="la cuenta"
        />
      </div>
    )
  }
  if (!detalle.cuenta) return <Navigate to="/mensajeria" replace />

  const nombre = `${detalle.cuenta.nombres} ${detalle.cuenta.apellidos}`.trim()

  return (
    <AppShell title={`Mensajería / ${nombre}`} bare>
      <div className="flex min-h-0 w-full flex-1 flex-col gap-[18px] p-6">
        {/* ── Quién se está supervisando ─────────────────────── */}
        <header className="flex shrink-0 flex-wrap items-center gap-3">
          <Link
            to="/mensajeria"
            aria-label="Volver a mensajería"
            className="text-on-surface-variant hover:text-on-surface"
          >
            <ArrowLeft size={18} strokeWidth={1.75} />
          </Link>

          <AvatarPersona nombre={nombre} avatarUrl={detalle.cuenta.avatarUrl} tam={36} />

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[15px] font-semibold text-on-surface">{nombre}</h1>
            <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
              {detalle.cuenta.email}
            </p>
          </div>

          <span className="flex h-[30px] items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low px-3 text-[10px] font-semibold text-on-surface-variant">
            <LockKeyhole size={12} /> Solo lectura
          </span>
        </header>

        <p className="shrink-0 rounded-[10px] border border-outline-variant bg-surface-container-low px-3 py-2 text-[11px] font-medium text-on-surface-variant">
          Historial para supervisión institucional. Esta vista no agrega a administración al chat,
          no altera lecturas y no permite responder.
        </p>

        {/* La primera carga la cuentan las conversaciones en gris. */}
        {auditoria.error && (
          <EstadoCarga
            cargando={false}
            error={auditoria.error}
            recargar={auditoria.recargar}
            que="las conversaciones"
          />
        )}

        {/* Como el chat de los portales: una sola superficie, la lista a la
            izquierda y el hilo a la derecha, separados por un filete gris. */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[12px] border border-outline-variant bg-surface lg:flex-row">
          {/* ── Columna izquierda: las conversaciones ─────────── */}
          <aside className="flex min-h-0 shrink-0 flex-col overflow-hidden border-b border-outline-variant lg:w-[320px] lg:border-b-0 lg:border-r">
            {auditoria.cargando && auditoria.chats.length === 0 ? (
              <ListaChatsEsqueleto />
            ) : (
              <ListaChatsAuditados
                chats={chats}
                cuentaId={id}
                abiertoId={abierto?.id}
                busqueda={busqueda}
                filtro={filtro}
                onBuscar={setBusqueda}
                onFiltrar={setFiltro}
                onElegir={chatId => {
                  setSeleccionado(chatId)
                  setBusquedaHilo('')
                }}
              />
            )}
          </aside>

          {/* ── Columna derecha: el hilo ──────────────────────── */}
          <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {abierto ? (
              <Historial
                key={abierto.id}
                chat={abierto}
                cuentaId={id}
                mensajes={mensajes.mensajes}
                cargando={mensajes.cargando}
                busqueda={busquedaHilo}
                onBuscar={setBusquedaHilo}
              />
            ) : (
              <p className="m-auto text-xs font-medium text-on-surface-variant">
                Esta cuenta todavía no tiene conversaciones.
              </p>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  )
}

/**
 * El hilo abierto: su cabecera fija y, debajo, los mensajes.
 *
 * `cuentaId` es lo que decide de qué lado cae cada burbuja: lo que escribió
 * la cuenta supervisada va a la derecha, como si se leyera desde su asiento.
 */
function Historial({
  chat,
  cuentaId,
  mensajes,
  cargando,
  busqueda,
  onBuscar,
}: {
  chat: ChatResumen
  cuentaId: string | undefined
  mensajes: Mensaje[]
  cargando: boolean
  busqueda: string
  onBuscar: (valor: string) => void
}) {
  const final = useRef<HTMLDivElement>(null)
  const nombres = new Map(chat.participantes.map(p => [p.usuarioId, p.nombre]))
  const fotos = new Map(chat.participantes.map(p => [p.usuarioId, p.avatarUrl]))

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return mensajes
    return mensajes.filter(m => m.cuerpo.toLowerCase().includes(texto))
  }, [mensajes, busqueda])

  /* Solo se baja al final cuando no se está filtrando: con una búsqueda
     activa, saltar al último resultado tapa los de arriba. */
  useEffect(() => {
    if (!busqueda.trim()) final.current?.scrollIntoView({ block: 'end' })
  }, [chat.id, mensajes.length, busqueda])

  return (
    <>
      <CabeceraChatAuditado
        chat={chat}
        cuentaId={cuentaId}
        busqueda={busqueda}
        onBuscar={onBuscar}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-5 py-4 sm:px-6">
        {cargando && mensajes.length === 0 ? (
          <HiloEsqueleto />
        ) : visibles.length === 0 ? (
          <p className="py-16 text-center text-xs font-medium text-on-surface-variant">
            {busqueda.trim()
              ? 'Ningún mensaje coincide con la búsqueda.'
              : 'No hay mensajes en este hilo.'}
          </p>
        ) : (
          visibles.map((mensaje, i) => {
            /* El separador de fecha va cuando cambia el día, como en el
               portal; con una búsqueda activa se omite, porque los
               resultados saltan de un día a otro. */
            const dia = new Date(mensaje.enviadoEn).toDateString()
            const anterior = visibles[i - 1]
            const divisor =
              !busqueda.trim() &&
              (!anterior || new Date(anterior.enviadoEn).toDateString() !== dia)
            return (
              <div key={mensaje.id} className="flex flex-col gap-4">
                {divisor && <SeparadorFecha rotulo={etiquetaDia(new Date(mensaje.enviadoEn))} />}
                <BurbujaAuditada
                  mensaje={mensaje}
                  autor={nombres.get(mensaje.autorId) ?? 'Cuenta'}
                  avatar={fotos.get(mensaje.autorId)}
                  suyo={mensaje.autorId === cuentaId}
                  resaltar={busqueda}
                />
              </div>
            )
          })
        )}
        <div ref={final} />
      </div>
    </>
  )
}

/** «Hoy», «Ayer» o el día y el mes: el mismo rótulo que usa el portal. */
function etiquetaDia(fecha: Date): string {
  const hoy = new Date()
  const ayer = new Date(hoy)
  ayer.setDate(hoy.getDate() - 1)

  if (fecha.toDateString() === hoy.toDateString()) return 'Hoy'
  if (fecha.toDateString() === ayer.toDateString()) return 'Ayer'
  return fecha.toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'long',
    /* El año solo si no es el actual: un hilo supervisado puede ser viejo. */
    ...(fecha.getFullYear() === hoy.getFullYear() ? {} : { year: 'numeric' }),
  })
}

function SeparadorFecha({ rotulo }: { rotulo: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-outline-variant" />
      <span className="shrink-0 text-xs font-medium leading-4 text-on-surface-variant">
        {rotulo}
      </span>
      <span className="h-px flex-1 bg-outline-variant" />
    </div>
  )
}

/* ── Esqueletos ────────────────────────────────────────────── */

/** Gemelo de la fila de `ListaChatsAuditados`, con su franja fija arriba. */
function ListaChatsEsqueleto({ filas = 6 }: { filas?: number }) {
  return (
    <>
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-outline-variant bg-surface px-3 py-2.5">
        <Esqueleto className="h-10 w-full rounded-[8px]" />
        <Esqueleto className="h-[34px] w-full rounded-full" />
      </div>

      <div role="status" aria-busy className="flex flex-col gap-0.5 px-2 py-2">
        <span className="sr-only">Cargando las conversaciones…</span>
        {Array.from({ length: filas }, (_, i) => (
          <div key={i} className="flex w-full items-center gap-3 rounded-[10px] px-2 py-2.5">
            <Esqueleto className="h-10 w-10 rounded-full" />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Esqueleto className="h-3.5 w-[55%]" />
              <Esqueleto className="h-3 w-[80%]" />
            </span>
            <Esqueleto className="h-2.5 w-9" />
          </div>
        ))}
      </div>
    </>
  )
}

/**
 * Las burbujas alternan de lado y de ancho: una columna de bloques iguales
 * alineados a la izquierda no se lee como una conversación.
 */
const BURBUJAS = [
  { suya: false, ancho: 'w-[52%]', alto: 'h-12' },
  { suya: true, ancho: 'w-[38%]', alto: 'h-9' },
  { suya: false, ancho: 'w-[64%]', alto: 'h-16' },
  { suya: true, ancho: 'w-[46%]', alto: 'h-12' },
  { suya: false, ancho: 'w-[30%]', alto: 'h-9' },
]

function HiloEsqueleto() {
  return (
    <div role="status" aria-busy className="flex flex-col gap-3">
      <span className="sr-only">Cargando los mensajes…</span>
      {BURBUJAS.map((b, i) => (
        <div key={i} className={`flex ${b.suya ? 'justify-end' : 'justify-start'}`}>
          <Esqueleto className={`${b.ancho} ${b.alto} rounded-[8px]`} />
        </div>
      ))}
    </div>
  )
}

function PantallaEsqueleto() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background">
      <HiloEsqueleto />
    </div>
  )
}
