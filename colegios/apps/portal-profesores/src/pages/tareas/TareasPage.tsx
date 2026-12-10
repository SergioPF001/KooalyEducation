import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Users } from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import {
  partirVencimiento,
  porPrioridad,
  porVencer,
  textoCierre,
  type Actividad,
  type ActividadEstado,
} from '../../data/actividades'
import { ListaTareasEsqueleto } from '../../components/esqueletos/Tareas'
import { Esqueleto, EstadoCarga, EstadoVacio, useRefrescoVisible, TITULO_PAGINA } from '@kooaly/api'
import { useActividadesDocente } from '../../datos'

/**
 * Las solapas de la página, con los estados que agrupa cada una.
 *
 * Una solapa reúne varios estados y no uno solo: al docente le interesa «lo
 * que está corriendo» junto, sin tener que mirar en dos pestañas para saber
 * qué tiene abierto.
 */
const SOLAPAS: {
  id: string
  rotulo: string
  estados: ActividadEstado[]
  titulo: string
  vacio: string
}[] = [
  {
    id: 'por-calificar',
    rotulo: 'Por calificar',
    estados: ['Por calificar'],
    titulo: 'Actividades por calificar',
    vacio: 'No tenés entregas esperando corrección.',
  },
  {
    id: 'en-curso',
    rotulo: 'En curso',
    estados: ['Por vencer', 'Pendiente'],
    titulo: 'Actividades en curso',
    vacio: 'No tenés actividades abiertas ahora mismo.',
  },
  {
    id: 'programadas',
    rotulo: 'Programadas',
    estados: ['Programado', 'Borrador'],
    titulo: 'Actividades programadas',
    vacio: 'No hay actividades programadas todavía.',
  },
  {
    id: 'cerradas',
    rotulo: 'Cerradas',
    estados: ['Calificado'],
    titulo: 'Actividades cerradas',
    vacio: 'No hay actividades cerradas y corregidas.',
  },
]

/**
 * El día y el mes se tiñen según el estado: ámbar lo que cierra ya, azul lo
 * abierto, rojo lo que espera corrección y gris lo que todavía no abre.
 */
const TONO_FECHA: Record<ActividadEstado, string> = {
  'Por vencer': 'text-warning',
  Pendiente: 'text-primary',
  Programado: 'text-on-surface-variant',
  Borrador: 'text-on-surface-variant',
  'Por calificar': 'text-error',
  Calificado: 'text-success',
}

/** Corregir una actividad es abrir su página de revisión. */
const destino = (a: Actividad) =>
  a.tipo === 'Evaluación'
    ? `/clases/${a.cursoId}/evaluacion/${a.id}`
    : `/clases/${a.cursoId}/tarea/${a.id}`

export default function TareasPage() {
  const {
    actividades: actividadesSemanales,
    cargando,
    refrescando,
    error,
    recargar,
  } = useActividadesDocente()

  const [solapa, setSolapa] = useState(SOLAPAS[0])

  /** Primera carga: no hay nada en pantalla que valga la pena conservar. */
  const primeraCarga = cargando && actividadesSemanales.length === 0

  /* Una entrega nueva de un alumno relee esta lista. El gris se queda en el
     listado y en los contadores de las solapas; el encabezado no se mueve, y
     con una respuesta rápida no llega a verse. */
  const releyendo = useRefrescoVisible(refrescando)
  const enGris = primeraCarga || releyendo

  /* Lo que cierra en las próximas 48 h se levanta como tarjeta destacada y
     sale del listado, para no repetirlo. */
  const urgentes = useMemo(
    () => porPrioridad(actividadesSemanales.filter(porVencer)),
    [actividadesSemanales]
  )

  const visibles = useMemo(
    () =>
      porPrioridad(
        actividadesSemanales.filter(a => solapa.estados.includes(a.estado) && !porVencer(a))
      ),
    [actividadesSemanales, solapa]
  )

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="px-6 pt-6 sm:px-7">
            {/* En la primera carga avisa el esqueleto del listado; acá solo
                quedan las recargas y los errores. */}
            <EstadoCarga
              cargando={false}
              error={error}
              recargar={recargar}
              que="tus actividades"
            />
          </div>
          <div className="flex w-full flex-col gap-6 px-6 pb-10 pt-8 sm:px-7">
            {/* ── Encabezado ───────────────────────────────────────── */}
            <div className="flex max-w-[768px] flex-col gap-2">
              <h1 className={TITULO_PAGINA}>Actividades</h1>
              <p className="text-base font-medium leading-6 text-on-surface-variant">
                Todo lo que tenés que corregir, en un solo lugar. Revisá la fecha de cierre y entrá
                a la actividad para calificar las entregas.
              </p>
            </div>

            {/* ── Solapas ──────────────────────────────────────────── */}
            <div className="flex items-center border-b border-outline-variant pt-0.5">
              {SOLAPAS.map(s => {
                const activa = s.id === solapa.id
                const cuantas = actividadesSemanales.filter(
                  a => s.estados.includes(a.estado) && !porVencer(a)
                ).length
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSolapa(s)}
                    aria-current={activa ? 'page' : undefined}
                    className={`-mb-px flex items-center gap-2 border-b-2 px-3 pb-3 text-sm leading-5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                      activa
                        ? 'border-on-surface font-semibold text-on-surface'
                        : 'border-transparent font-medium text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {s.rotulo}
                    <span
                      className={`rounded-full bg-surface-container px-1.5 text-[11px] font-bold leading-4 ${
                        activa ? 'text-on-surface' : 'text-on-surface-variant'
                      }`}
                    >
                      {/* Contando sobre una lista que aún no llegó, las tres
                          solapas dirían «0», que no es lo mismo que «no sé
                          todavía». El hueco gris mantiene el ancho. */}
                      {enGris ? <Esqueleto className="h-2.5 w-2" /> : cuantas}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* ── Cierran pronto ───────────────────────────────────
                Cuelga de «En curso», que es donde viven las que siguen
                abiertas. No toma todo el ancho: son pocas y a página completa
                se leerían como un banner. */}
            {solapa.id === 'en-curso' && urgentes.length > 0 && (
              <section className="flex max-w-[600px] flex-col gap-4">
                <h2 className="text-2xl font-semibold leading-6 text-on-surface">Cierran pronto</h2>
                <div className="flex flex-col gap-3">
                  {urgentes.map(actividad => (
                    <TarjetaUrgente key={actividad.id} actividad={actividad} />
                  ))}
                </div>
              </section>
            )}

            {/* ── Listado ──────────────────────────────────────────── */}
            <div className="flex flex-col gap-6">
              <h2 className="text-2xl font-semibold leading-6 text-on-surface">{solapa.titulo}</h2>

              {enGris ? (
                <ListaTareasEsqueleto />
              ) : visibles.length === 0 ? (
                <EstadoVacio titulo={solapa.titulo} descripcion={solapa.vacio} accion="Volver a cargar" onAccion={recargar} />
              ) : (
                /* Una sola caja: las filas se separan con el borde superior de
                   cada una, así no hay filete suelto arriba ni abajo. */
                <div className="flex flex-col overflow-hidden rounded-md border border-outline-variant bg-surface">
                  {visibles.map((actividad, i) => (
                    <Fila key={actividad.id} actividad={actividad} primera={i === 0} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}

/**
 * Tarea que cierra en las próximas horas. La banda de la izquierda lleva la
 * fecha sobre el azul de acción, que es lo que la separa del resto de la
 * página sin necesitar una caja distinta.
 */
function TarjetaUrgente({ actividad }: { actividad: Actividad }) {
  const { titulo, curso, tipo, vence, entregados, total } = actividad
  const { dia, mes, hora } = partirVencimiento(vence)

  return (
    <article className="flex overflow-hidden rounded-xl border border-outline-variant bg-surface">
      {/* Fecha */}
      <div className="flex w-[68px] shrink-0 flex-col items-center justify-center bg-action px-2 py-4 text-on-action">
        <span className="text-2xl font-bold leading-8">{dia}</span>
        <span className="text-xs font-bold uppercase leading-4 tracking-wide">{mes}</span>
      </div>

      {/* Cuerpo */}
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <span className="flex w-max items-center rounded-full bg-surface-container px-3 py-1 text-xs font-bold leading-3 text-on-surface-variant">
          {tipo} · {textoCierre(vence)}
        </span>

        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="truncate text-base font-bold leading-6 text-on-surface">{titulo}</h3>
          <p className="truncate text-[13px] font-medium leading-5 text-on-surface-variant">
            {curso}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="flex flex-wrap items-center gap-4 text-xs font-normal leading-4 text-on-surface-variant">
            <span className="flex items-center gap-1.5">
              <Clock size={14} strokeWidth={1.5} className="shrink-0" />
              Cierra {hora}
            </span>
            <span className="flex items-center gap-1.5">
              <Users size={14} strokeWidth={1.5} className="shrink-0" />
              {entregados} de {total} entregaron
            </span>
          </span>

          <Link
            to={destino(actividad)}
            className="flex h-9 shrink-0 items-center justify-center rounded-[7px] bg-action px-5 text-[13px] font-semibold leading-5 text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary"
          >
            Calificar
          </Link>
        </div>
      </div>
    </article>
  )
}

function Fila({ actividad, primera }: { actividad: Actividad; primera: boolean }) {
  const { titulo, curso, vence, estado, entregados, total } = actividad
  const { dia, mes, hora } = partirVencimiento(vence)

  return (
    <div
      className={`flex items-center gap-4 px-4 py-3 transition-colors hover:bg-surface-container-low ${
        primera ? '' : 'border-t border-outline-variant'
      }`}
    >
      {/* Fecha */}
      <div className={`flex min-w-12 flex-col items-center px-2.5 ${TONO_FECHA[estado]}`}>
        <span className="text-lg font-semibold leading-7">{dia}</span>
        <span className="text-xs font-medium uppercase leading-4">{mes}</span>
      </div>

      {/* Título y datos del curso */}
      <div className="flex min-w-0 flex-1 flex-col gap-4 lg:flex-row lg:items-center">
        <p className="min-w-0 flex-1 truncate text-sm font-medium leading-5 text-on-surface">
          {titulo}
        </p>

        <div className="flex shrink-0 items-center gap-4">
          <span className="flex items-center gap-1.5 text-xs font-normal leading-4 text-on-surface-variant">
            <Users size={14} strokeWidth={1.5} className="shrink-0" />
            {entregados}/{total}
          </span>

          <span className="hidden max-w-40 truncate text-xs font-normal leading-4 text-on-surface-variant xl:block">
            {curso}
          </span>

          <span className="text-xs font-normal leading-4 text-on-surface-variant">{hora}</span>
        </div>
      </div>

      {/* Acción */}
      <Link
        to={destino(actividad)}
        className="flex h-8 shrink-0 items-center justify-center rounded-md border border-outline-variant bg-surface px-3 text-xs font-medium leading-4 text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
      >
        Calificar
      </Link>
    </div>
  )
}
