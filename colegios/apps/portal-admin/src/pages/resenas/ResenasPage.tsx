import { useMemo, useState } from 'react'
import { MessageSquareQuote, Star, ThumbsUp, TrendingUp, Users } from 'lucide-react'
import {
  api,
  CRITERIOS_RESENA,
  EstadoCarga,
  Esqueleto,
  mensajeAmable,
  tonoSatisfaccion,
  useConsulta,
  type EstadoEncuesta,
  type ModoEncuesta,
  type ResenaAnonima,
  type ResumenResenasDocente,
  TITULO_PAGINA,
} from '@kooaly/api'
import AppShell from '../../components/layout/AppShell'
import PillOpciones from '../../components/ui/PillOpciones'
import BotonExportar from '../../components/exportar/BotonExportar'
import { informeResenas } from '../../components/exportar/informes'
import AvatarPersona from '../../components/ui/AvatarPersona'

/* ────────────────────────────────────────────────────────────
   Reseñas: lo que opinan los alumnos de sus docentes.

   Arriba, la encuesta —cuándo se abre y quién la fuerza— y las
   cifras del colegio. Abajo, cada docente con su porcentaje de
   satisfacción y, al elegirlo, sus promedios por aspecto y lo que
   escribieron sus alumnos. Las reseñas son anónimas: se ve el
   curso y el aula, nunca el nombre del alumno.
   ──────────────────────────────────────────────────────────── */

const MODOS: { id: ModoEncuesta; label: string }[] = [
  { id: 'auto', label: 'Automática' },
  { id: 'abierta', label: 'Abierta' },
  { id: 'cerrada', label: 'Cerrada' },
]

const TONO = {
  bueno: { texto: 'text-tertiary', barra: 'bg-tertiary' },
  regular: { texto: 'text-warning', barra: 'bg-warning' },
  bajo: { texto: 'text-error', barra: 'bg-error' },
  'sin-datos': { texto: 'text-on-surface-variant', barra: 'bg-outline' },
} as const

const fecha = (iso: string | null) =>
  iso
    ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('es-PE', {
        day: 'numeric',
        month: 'long',
      })
    : '—'

function textoEncuesta(estado: EstadoEncuesta): string {
  if (estado.modo === 'abierta') return 'Abierta a mano: los alumnos ya pueden reseñar a sus docentes.'
  if (estado.modo === 'cerrada') return 'Cerrada a mano: los alumnos no ven la encuesta.'
  if (!estado.periodo) return 'Se abrirá al cierre del último periodo, cuando el año tenga periodos configurados.'
  return estado.abierta
    ? `Abierta hasta el ${fecha(estado.cierraEn)}, al cierre del ${estado.periodo}.`
    : `Se abre sola el ${fecha(estado.abreEn)}, dos semanas antes del cierre del ${estado.periodo}, y queda abierta hasta el ${fecha(estado.cierraEn)}.`
}

export default function ResenasPage() {
  const estado = useConsulta(senal => api.estadoEncuesta(senal), [], { temas: ['resenas'] })
  const resumen = useConsulta(senal => api.resumenResenas(senal), [], {
    temas: ['resenas', 'programacion', 'matricula', 'personas'],
  })
  const docentes = useMemo(() => resumen.datos ?? [], [resumen.datos])
  const [elegidoId, setElegidoId] = useState<string | null>(null)
  const [cambiando, setCambiando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)

  const elegido = docentes.find(d => d.docenteId === elegidoId) ?? docentes.find(d => d.resenas > 0) ?? docentes[0] ?? null

  /* Cifras del colegio: la satisfacción pesa cada reseña igual, no cada docente. */
  const totalResenas = docentes.reduce((s, d) => s + d.resenas, 0)
  const conResenas = docentes.filter(d => d.satisfaccion !== null)
  const satisfaccionGeneral =
    totalResenas > 0
      ? Math.round((conResenas.reduce((s, d) => s + (d.satisfaccion ?? 0) * d.resenas, 0) / totalResenas) * 10) / 10
      : null
  const posibles = docentes.reduce((s, d) => s + d.alumnos, 0)

  async function cambiarModo(modo: ModoEncuesta) {
    setCambiando(true)
    setFallo(null)
    try {
      await api.cambiarModoEncuesta(modo)
      estado.recargar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setCambiando(false)
    }
  }

  return (
    <AppShell title="Control Académico / Reseñas">
      <div className="flex flex-col gap-6">
        {/* ── Encabezado ── */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="lg:max-w-xl">
            <h1 className={TITULO_PAGINA}>Reseñas</h1>
            <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
              Lo que opinan los alumnos de sus docentes al cerrar el año. Las reseñas son anónimas:
              se ve el curso y el aula, nunca quién la escribió.
            </p>
          </div>
          <BotonExportar informe={docentes.length > 0 ? () => informeConComentarios(docentes) : null} />
        </div>

        {/* ── La encuesta ── */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-surface p-5 shadow-sm">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-on-surface">Encuesta a los docentes</h2>
              {estado.datos && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    estado.datos.abierta ? 'bg-tertiary/12 text-tertiary' : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  {estado.datos.abierta ? 'Abierta' : 'Cerrada'}
                </span>
              )}
            </div>
            <p className="mt-1 text-[12px] leading-5 text-on-surface-variant">
              {estado.datos ? textoEncuesta(estado.datos) : 'Consultando la encuesta…'}
            </p>
            {fallo && (
              <p role="alert" className="mt-1 text-[11px] font-medium text-error">
                {fallo}
              </p>
            )}
          </div>
          {estado.datos && (
            <div className={cambiando ? 'pointer-events-none opacity-60' : ''}>
              <PillOpciones
                etiqueta="Cuándo se abre la encuesta"
                opciones={MODOS}
                valor={estado.datos.modo}
                onCambio={modo => void cambiarModo(modo)}
              />
            </div>
          )}
        </section>

        <EstadoCarga
          cargando={resumen.cargando && docentes.length > 0}
          error={resumen.error ?? estado.error}
          recargar={resumen.recargar}
          que="las reseñas"
        />

        {/* ── Cifras ── */}
        <section className="grid gap-[18px] sm:grid-cols-2 xl:grid-cols-4">
          <Cifra icono={ThumbsUp} etiqueta="Satisfacción general" valor={satisfaccionGeneral === null ? '—' : `${satisfaccionGeneral}%`} nota="Promedio de todas las reseñas" />
          <Cifra icono={MessageSquareQuote} etiqueta="Reseñas recibidas" valor={String(totalResenas)} nota={`${conResenas.length} de ${docentes.length} docentes reseñados`} />
          <Cifra icono={Users} etiqueta="Participación" valor={posibles > 0 ? `${Math.round((totalResenas / posibles) * 100)}%` : '—'} nota="Reseñas sobre alumnos que podían dejarla" />
          <Cifra
            icono={TrendingUp}
            etiqueta="Mejor valorado"
            valor={conResenas[0]?.satisfaccion != null ? `${conResenas[0].satisfaccion}%` : '—'}
            nota={conResenas[0]?.docente ?? 'Todavía sin reseñas'}
          />
        </section>

        {/* ── Docentes y detalle ── */}
        {resumen.cargando && docentes.length === 0 ? (
          <Esqueleto className="h-[420px] w-full rounded-2xl" />
        ) : docentes.length === 0 ? (
          <p className="rounded-2xl bg-surface p-10 text-center text-[13px] font-medium text-on-surface-variant">
            Este año todavía no hay docentes con cursos asignados.
          </p>
        ) : (
          <div className="grid gap-[18px] lg:grid-cols-[minmax(0,380px)_1fr]">
            <ul className="flex flex-col gap-2 rounded-2xl bg-surface p-3 shadow-sm">
              {docentes.map(d => {
                const tono = TONO[tonoSatisfaccion(d.satisfaccion)]
                const activo = d.docenteId === elegido?.docenteId
                return (
                  <li key={d.docenteId}>
                    <button
                      type="button"
                      onClick={() => setElegidoId(d.docenteId)}
                      aria-pressed={activo}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                        activo ? 'bg-surface-container' : 'hover:bg-surface-container-low'
                      }`}
                    >
                      <AvatarPersona nombre={d.docente} avatarUrl={d.avatarUrl} tam={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-on-surface">{d.docente}</span>
                        <span className="block truncate text-[11px] font-medium text-on-surface-variant">
                          {d.cursos.join(', ') || d.especialidad || 'Sin cursos este año'}
                        </span>
                        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-container-high">
                          <span className={`block h-full rounded-full ${tono.barra}`} style={{ width: `${d.satisfaccion ?? 0}%` }} />
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className={`block text-[15px] font-bold tabular-nums ${tono.texto}`}>
                          {d.satisfaccion === null ? '—' : `${d.satisfaccion}%`}
                        </span>
                        <span className="block text-[11px] font-medium text-on-surface-variant">
                          {d.resenas} {d.resenas === 1 ? 'reseña' : 'reseñas'}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            {elegido && <DetalleDocente key={elegido.docenteId} docente={elegido} />}
          </div>
        )}
      </div>
    </AppShell>
  )
}

/** El informe para exportar: el resumen y, por docente, sus comentarios. */
async function informeConComentarios(docentes: ResumenResenasDocente[]) {
  const detalle = await Promise.all(
    docentes.filter(d => d.resenas > 0).map(async d => ({ docente: d.docente, resenas: await api.resenasDeDocente(d.docenteId) }))
  )
  return informeResenas(docentes, detalle)
}

function Cifra({
  icono: Icono,
  etiqueta,
  valor,
  nota,
}: {
  icono: typeof Star
  etiqueta: string
  valor: string
  nota: string
}) {
  return (
    <article className="flex flex-col gap-2 rounded-[14px] bg-surface p-[18px] shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold text-on-surface-variant">{etiqueta}</p>
        <Icono size={16} strokeWidth={2} className="text-on-surface-variant" />
      </div>
      <p className="text-[24px] font-bold leading-7 tabular-nums text-on-surface">{valor}</p>
      <p className="truncate text-[11px] font-medium text-on-surface-variant">{nota}</p>
    </article>
  )
}

function DetalleDocente({ docente }: { docente: ResumenResenasDocente }) {
  const resenas = useConsulta(
    senal => (docente.resenas > 0 ? api.resenasDeDocente(docente.docenteId, senal) : Promise.resolve([] as ResenaAnonima[])),
    [docente.docenteId, docente.resenas],
    { temas: ['resenas'] }
  )
  const tono = TONO[tonoSatisfaccion(docente.satisfaccion)]
  const lista = resenas.datos ?? []

  return (
    <section className="flex min-w-0 flex-col gap-5 rounded-2xl bg-surface p-5 shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="truncate text-[18px] font-bold text-on-surface">{docente.docente}</h2>
          <p className="mt-0.5 text-[12px] font-medium text-on-surface-variant">
            {docente.cursos.join(' · ') || docente.especialidad || 'Sin cursos este año'}
          </p>
        </div>
        <div className="text-right">
          <p className={`text-[32px] font-bold leading-8 tabular-nums ${tono.texto}`}>
            {docente.satisfaccion === null ? '—' : `${docente.satisfaccion}%`}
          </p>
          <p className="mt-1 text-[11px] font-medium text-on-surface-variant">
            satisfacción · {docente.resenas} de {docente.alumnos} alumnos
          </p>
        </div>
      </header>

      {/* Promedio de cada aspecto, del 1 al 10 */}
      <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {CRITERIOS_RESENA.map(c => {
          const valor = docente.promedios[c.clave]
          const t = TONO[tonoSatisfaccion(valor === null ? null : valor * 10)]
          return (
            <div key={c.clave}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[12px] font-medium text-on-surface">{c.titulo}</span>
                <span className={`text-[12px] font-bold tabular-nums ${t.texto}`}>{valor === null ? '—' : `${valor.toFixed(1)} / 10`}</span>
              </div>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-container-high">
                <span className={`block h-full rounded-full ${t.barra}`} style={{ width: `${(valor ?? 0) * 10}%` }} />
              </span>
            </div>
          )
        })}
      </div>

      {/* Lo que escribieron */}
      <div className="flex flex-col gap-3 border-t border-outline-variant pt-4">
        <h3 className="text-[13px] font-bold text-on-surface">Comentarios de los alumnos</h3>
        <EstadoCarga cargando={false} error={resenas.error} recargar={resenas.recargar} que="las reseñas" />
        {resenas.cargando && lista.length === 0 && docente.resenas > 0 ? (
          <Esqueleto className="h-24 w-full rounded-xl" />
        ) : lista.length === 0 ? (
          <p className="py-6 text-center text-[12px] font-medium text-on-surface-variant">
            Todavía ningún alumno reseñó a este docente.
          </p>
        ) : (
          lista.map(r => <TarjetaResena key={r.id} resena={r} />)
        )}
      </div>
    </section>
  )
}

function TarjetaResena({ resena }: { resena: ResenaAnonima }) {
  const t = TONO[tonoSatisfaccion(resena.promedio * 10)]
  const bloques = [
    { titulo: 'Lo que más valora', texto: resena.fortalezas },
    { titulo: 'Lo que podría mejorar', texto: resena.mejoras },
    { titulo: 'Comentario', texto: resena.comentario },
  ].filter(b => b.texto)

  return (
    <article className="rounded-xl border border-outline-variant p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] font-semibold text-on-surface">
          {resena.curso} <span className="font-medium text-on-surface-variant">· {resena.aula}</span>
        </p>
        <p className="flex items-center gap-1.5 text-[12px]">
          <Star size={13} strokeWidth={2} className={t.texto} />
          <span className={`font-bold tabular-nums ${t.texto}`}>{resena.promedio.toFixed(1)}</span>
          <span className="font-medium text-on-surface-variant">
            · {new Date(resena.fecha).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}
          </span>
        </p>
      </div>
      {bloques.length > 0 ? (
        <div className="mt-2 flex flex-col gap-2">
          {bloques.map(b => (
            <div key={b.titulo}>
              <p className="text-[11px] font-semibold text-on-surface-variant">{b.titulo}</p>
              <p className="whitespace-pre-line text-[13px] leading-5 text-on-surface">{b.texto}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-[12px] italic text-on-surface-variant">Solo dejó las calificaciones.</p>
      )}
    </article>
  )
}
