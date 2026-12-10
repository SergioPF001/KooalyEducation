import { useCallback, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Clock } from 'lucide-react'
import TopNavBar from '../../components/layout/TopNavBar'
import { ListaTareasEsqueleto } from '../../components/esqueletos/Tareas'
import { Esqueleto, EstadoCarga, EstadoVacio, useAhora, useRefrescoVisible } from '@kooaly/api'
import {
  esDestacada,
  esReciente,
  partirVencimiento,
  porPrioridad,
  textoCierre,
  type Actividad,
  type ActividadEstado,
} from '../../data/actividades'
import { useActividades, useHorario } from '../../datos'
import { TITULO_PAGINA } from '@kooaly/api'

/**
 * Las solapas de la página, con los estados que agrupa cada una.
 *
 * Una solapa reúne varios estados y no uno solo: «Pendientes» son las que hay
 * que hacer, estén por vencer o no, y separarlas en dos pestañas obligaría al
 * alumno a mirar en dos sitios para saber qué le falta.
 */
const SOLAPAS: {
  id: string
  rotulo: string
  estados: ActividadEstado[]
  titulo: string
  vacio: string
}[] = [
  {
    id: 'pendientes',
    rotulo: 'Pendientes',
    estados: ['Por vencer', 'Pendiente'],
    titulo: 'Tareas pendientes',
    vacio: 'No tenés tareas pendientes por ahora.',
  },
  {
    id: 'programadas',
    rotulo: 'Programadas',
    estados: ['Programado'],
    titulo: 'Tareas programadas',
    vacio: 'No hay tareas programadas todavía.',
  },
  {
    id: 'entregadas',
    rotulo: 'Entregadas',
    estados: ['Entregado', 'Calificado'],
    titulo: 'Tareas entregadas',
    vacio: 'Todavía no entregaste ninguna.',
  },
  {
    id: 'vencidas',
    rotulo: 'Vencidas',
    estados: ['Sin entregar'],
    titulo: 'Tareas vencidas',
    vacio: 'No dejaste ninguna tarea sin entregar.',
  },
]

/**
 * El día y el mes se tiñen según el estado: rojo lo vencido, ámbar lo que
 * cierra ya, verde lo entregado y gris lo que todavía no abrió.
 */
const TONO_FECHA: Record<ActividadEstado, string> = {
  'Por vencer': 'text-warning',
  Pendiente: 'text-primary',
  Programado: 'text-on-surface-variant',
  'Sin entregar': 'text-error',
  Entregado: 'text-success',
  Calificado: 'text-success',
}

/**
 * Lleva a la página del curso ya parada en esta tarea: el `item` es el ítem
 * del plan, y el temario lo abre seleccionado.
 */
const destino = (a: Actividad) => a.ruta

/** Cuántas tarjetas destacadas como mucho; lo demás va a la lista. */
const MAXIMO_DESTACADAS = 4

/** La columna de la fecha de una tarjeta: ámbar si cierra pronto, azul si es nueva. */
const TONO_COLUMNA = {
  urgente: 'bg-warning-container text-warning',
  nueva: 'bg-primary-container text-primary',
} as const

export default function TareasPage() {
  const {
    actividades: actividadesSemanales,
    cargando,
    refrescando,
    error,
    recargar,
  } = useActividades()
  const { cursos } = useHorario()
  const ahora = useAhora()

  /* Se arma con la lista ya cargada en lugar de leer un módulo: los cursos
     llegan por red y no existen en el primer render. */
  const docenteDe = useCallback(
    (asignacionId: string) =>
      cursos.find(c => c.id === asignacionId)?.profesor ?? 'Docente a cargo',
    [cursos]
  )

  const [solapa, setSolapa] = useState(SOLAPAS[0])

  /** Primera carga: no hay nada en pantalla que valga la pena conservar. */
  const primeraCarga = cargando && actividadesSemanales.length === 0

  /* Que el docente publique o corrija algo relee esta lista. El gris se queda
     en el listado y en los contadores de las solapas —el encabezado y las
     propias solapas no se mueven—, y ni se ve si la respuesta es rápida. */
  const releyendo = useRefrescoVisible(refrescando)
  const enGris = primeraCarga || releyendo

  /* Dentro de cada grupo manda la urgencia y, a igualdad, la fecha de cierre:
     es el mismo orden que usa el panel del inicio. */
  const visibles = useMemo(
    () =>
      porPrioridad(actividadesSemanales.filter(a => solapa.estados.includes(a.estado))),
    [actividadesSemanales, solapa]
  )

  /* En «Pendientes», lo que cierra pronto o acaba de abrir sale arriba en
     tarjetas; el resto queda en la lista. Las demás solapas son solo lista:
     ahí no hay nada que apurar. */
  const destacadas = useMemo(
    () =>
      solapa.id === 'pendientes'
        ? visibles.filter(a => esDestacada(a, ahora)).slice(0, MAXIMO_DESTACADAS)
        : [],
    [visibles, solapa, ahora]
  )
  const enLista = useMemo(
    () => visibles.filter(a => !destacadas.includes(a)),
    [visibles, destacadas]
  )

  return (
    <div className="flex h-screen overflow-hidden bg-background text-on-background">

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="flex w-full flex-col gap-6 px-6 pb-10 pt-8 sm:px-7">
            {/* ── Encabezado ───────────────────────────────────────── */}
            <div className="flex max-w-[768px] flex-col gap-2">
              <h1 className={TITULO_PAGINA}>Mis tareas</h1>
              <p className="text-base font-medium leading-6 text-on-surface-variant">
                Todo lo que tenés que entregar, en un solo lugar. Revisá la fecha de cierre y entrá
                a la tarea para trabajar en ella.
              </p>
            </div>

            {/* La espera la cuenta el gris del listado; acá solo el fallo. */}
            {error && (
              <EstadoCarga
                cargando={false}
                error={error}
                recargar={recargar}
                que="tus tareas"
              />
            )}

            {/* ── Solapas ──────────────────────────────────────────── */}
            <div className="flex items-center border-b border-outline-variant pt-0.5">
              {SOLAPAS.map(s => {
                const activa = s.id === solapa.id
                const cuantas = actividadesSemanales.filter(a =>
                  s.estados.includes(a.estado)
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
                      className={`rounded-full px-1.5 text-[11px] font-bold leading-4 ${
                        activa
                          ? 'bg-surface-container text-on-surface'
                          : 'bg-surface-container text-on-surface-variant'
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

            {/* ── Destacadas: lo que cierra pronto o acaba de abrir ── */}
            {!enGris && destacadas.length > 0 && (
              <section className="flex flex-col gap-4">
                <h2 className="text-2xl font-semibold leading-6 text-on-surface">Destacadas</h2>
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {destacadas.map(actividad => (
                    <TarjetaDestacada
                      key={actividad.id}
                      actividad={actividad}
                      docente={docenteDe(actividad.asignacionId)}
                      ahora={ahora}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* ── Listado ──────────────────────────────────────────── */}
            {(enGris || enLista.length > 0 || destacadas.length === 0) && (
              <div className="flex flex-col gap-6">
                <h2 className="text-2xl font-semibold leading-6 text-on-surface">
                  {destacadas.length > 0 ? 'Más tareas pendientes' : solapa.titulo}
                </h2>

                {enGris ? (
                  <ListaTareasEsqueleto />
                ) : visibles.length === 0 ? (
                  <EstadoVacio
                    titulo={solapa.titulo}
                    descripcion={solapa.vacio}
                    accion="Volver a cargar"
                    onAccion={recargar}
                  />
                ) : (
                  /* Una sola caja con su borde: las filas se separan con el
                     borde superior de cada una, así no hay filete suelto
                     arriba ni abajo. */
                  <div className="flex flex-col overflow-hidden rounded-[14px] border border-outline-variant bg-surface">
                    {enLista.map((actividad, i) => (
                      <Fila
                        key={actividad.id}
                        actividad={actividad}
                        docente={docenteDe(actividad.asignacionId)}
                        primera={i === 0}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

    </div>
  )
}

function Fila({
  actividad,
  docente,
  primera,
}: {
  actividad: Actividad
  /* Ya resuelto arriba: la fila no debería saber de dónde salen los cursos. */
  docente: string
  primera: boolean
}) {
  const { titulo, curso, vence, estado, tipo } = actividad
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
          <span className="flex items-center gap-1.5">
            {/* Sin foto del docente: se arma un disco con sus iniciales. */}
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-container text-[10px] font-bold text-primary">
              {iniciales(docente)}
            </span>
            <span className="max-w-32 truncate text-xs font-normal leading-4 text-on-surface-variant">
              {docente}
            </span>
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
        {tipo === 'Evaluación' ? 'Ir a la evaluación' : 'Ir a la tarea'}
      </Link>
    </div>
  )
}

/**
 * Una tarea que pide atención ya: cierra pronto o acaba de abrir.
 *
 * La fecha de cierre va en una columna teñida —ámbar si apura, azul si es
 * nueva— y al lado lo necesario para decidir: cuánto falta, de qué curso es,
 * quién la dicta, a qué hora cierra y el acceso directo.
 */
function TarjetaDestacada({
  actividad,
  docente,
  ahora,
}: {
  actividad: Actividad
  docente: string
  ahora: Date
}) {
  const { titulo, curso, vence, estado, tipo } = actividad
  const { dia, mes, hora } = partirVencimiento(vence)
  const urgente = estado === 'Por vencer'
  const nueva = esReciente(actividad, ahora)

  return (
    <article className="flex min-h-[176px] overflow-hidden rounded-[14px] border border-outline-variant bg-surface">
      <div
        className={`flex w-16 shrink-0 flex-col items-center justify-center ${
          TONO_COLUMNA[urgente ? 'urgente' : 'nueva']
        }`}
      >
        <span className="text-2xl font-bold leading-7">{dia}</span>
        <span className="text-xs font-semibold uppercase leading-4">{mes}</span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-xs font-semibold leading-5 text-on-surface-variant">
            {textoCierre(vence, ahora)}
          </span>
          {nueva && (
            <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-xs font-semibold leading-5 text-primary">
              Nueva
            </span>
          )}
        </div>

        <h3 className="line-clamp-2 text-base font-bold leading-6 text-on-surface">{titulo}</h3>

        <span className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-container text-[10px] font-bold text-primary">
            {iniciales(docente)}
          </span>
          <span className="truncate text-[13px] font-medium leading-5 text-on-surface">
            {docente}
            <span className="font-normal text-on-surface-variant"> · {curso}</span>
          </span>
        </span>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="flex items-center gap-1.5 text-xs font-normal leading-4 text-on-surface-variant">
            <Clock size={14} strokeWidth={2} className="shrink-0" />
            Cierra {hora} · {tipo}
          </span>
          <Link
            to={destino(actividad)}
            className="flex h-8 shrink-0 items-center justify-center rounded-md border border-outline-variant bg-surface px-3 text-xs font-medium leading-4 text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
          >
            {tipo === 'Evaluación' ? 'Ir a la evaluación' : 'Ir a la tarea'}
          </Link>
        </div>
      </div>
    </article>
  )
}

/** Dos iniciales del nombre, salteando el «Prof.» que lo encabeza. */
function iniciales(nombre: string) {
  return nombre
    .replace(/^Prof\.\s*/, '')
    .split(' ')
    .slice(0, 2)
    .map(p => p[0])
    .join('')
    .toUpperCase()
}
