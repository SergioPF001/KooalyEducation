import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Clock3 } from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'
import {
  partirVencimiento,
  porPrioridad,
  type Actividad,
  type ActividadEstado,
} from '../../data/actividades'
import { Esqueleto, EstadoCarga, useRefrescoVisible } from '@kooaly/api'
import { useActividadesDocente } from '../../datos'
import './actividades.css'

/* ────────────────────────────────────────────────────────────
   Actividades del docente, con el diseño de la vista «Tabla» de
   Tareas del portal de alumnos —que a su vez toma el lenguaje del
   horario—: un solo título a la izquierda, una línea gris, la
   leyenda de colores y cuatro columnas, una por estado. Cabeceras
   grises, tarjetas en pasteles poco intensos y un punto de color
   por estado.
   ──────────────────────────────────────────────────────────── */

type ColumnaId = 'por-calificar' | 'en-curso' | 'programadas' | 'cerradas'

/**
 * Las columnas, con los estados que agrupa cada una. Una columna reúne varios
 * estados y no uno solo: al docente le interesa «lo que está corriendo» junto,
 * sin tener que mirar en dos lugares para saber qué tiene abierto. Van en el
 * orden en que el docente las atiende: primero lo que espera su nota.
 */
const COLUMNAS: {
  id: ColumnaId
  nombre: string
  estados: ActividadEstado[]
  vacio: string
}[] = [
  {
    id: 'por-calificar',
    nombre: 'Por calificar',
    estados: ['Por calificar'],
    vacio: 'No tenés entregas esperando corrección.',
  },
  {
    id: 'en-curso',
    nombre: 'En curso',
    estados: ['Por vencer', 'Pendiente'],
    vacio: 'No tenés actividades abiertas ahora mismo.',
  },
  {
    id: 'programadas',
    nombre: 'Programadas',
    estados: ['Programado', 'Borrador'],
    vacio: 'No hay actividades programadas todavía.',
  },
  {
    id: 'cerradas',
    nombre: 'Cerradas',
    estados: ['Calificado'],
    vacio: 'No hay actividades cerradas y corregidas.',
  },
]

const formatoDia = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' })

/** Corregir una actividad es abrir su página de revisión. */
const destino = (a: Actividad) =>
  a.tipo === 'Evaluación'
    ? `/clases/${a.cursoId}/evaluacion/${a.id}`
    : `/clases/${a.cursoId}/tarea/${a.id}`

function fechaValida(iso: string) {
  const fecha = new Date(iso)
  return !iso || Number.isNaN(fecha.getTime()) ? null : fecha
}

export default function TareasPage() {
  const { actividades, cargando, refrescando, error, recargar } = useActividadesDocente()

  /* Una entrega nueva de un alumno relee esta lista. El gris se queda en las
     columnas; el encabezado no se mueve, y con una respuesta rápida no llega a
     verse. */
  const releyendo = useRefrescoVisible(refrescando)
  const enGris = (cargando && actividades.length === 0) || releyendo

  const columnas = useMemo(
    () =>
      COLUMNAS.map(columna => {
        const suyas = porPrioridad(actividades.filter(a => columna.estados.includes(a.estado)))
        /* Lo cerrado se lee de lo más reciente a lo más viejo. */
        return { ...columna, actividades: columna.id === 'cerradas' ? suyas.reverse() : suyas }
      }),
    [actividades]
  )

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          {error && (
            <div className="px-6 pt-6">
              <EstadoCarga cargando={false} error={error} recargar={recargar} que="tus actividades" />
            </div>
          )}

          <section className="actividades-pagina" aria-label="Actividades" aria-busy={enGris}>
            <div className="actividades-encabezado">
              <h1>Actividades</h1>
              <p>Todo lo que tenés que corregir, en un solo lugar. Entrá a cada actividad para calificar sus entregas.</p>
              <div className="actividades-leyenda" aria-label="Estados de las actividades">
                {COLUMNAS.map(columna => (
                  <span key={columna.id} className={`actividades-columna--${columna.id}`}>
                    <i aria-hidden />
                    {columna.nombre}
                  </span>
                ))}
              </div>
            </div>

            <div className="actividades-tablero">
              {columnas.map(columna => (
                <section
                  key={columna.id}
                  className={`actividades-columna actividades-columna--${columna.id}`}
                  aria-labelledby={`actividades-${columna.id}`}
                >
                  <h2 id={`actividades-${columna.id}`}>
                    <span><i aria-hidden />{columna.nombre}</span>
                    {!enGris && <small>{columna.actividades.length}</small>}
                  </h2>
                  <div className="actividades-columna-lista">
                    {enGris ? (
                      <>
                        <Esqueleto className="actividades-esqueleto" />
                        <Esqueleto className="actividades-esqueleto" />
                      </>
                    ) : columna.actividades.length ? (
                      columna.actividades.map(actividad => (
                        <FichaActividad key={actividad.id} actividad={actividad} columna={columna.id} />
                      ))
                    ) : (
                      <p className="actividades-columna-vacia">{columna.vacio}</p>
                    )}
                  </div>
                </section>
              ))}
            </div>
          </section>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}

/** La fecha que importa en cada columna: cuándo cierra o cuándo cerró. */
function textoFecha(actividad: Actividad, columna: ColumnaId) {
  const vence = fechaValida(actividad.vence)
  if (!vence) return 'Sin fecha de cierre'
  const dia = formatoDia.format(vence)
  if (columna === 'por-calificar' || columna === 'cerradas') return `Cerró el ${dia}`
  return `Cierra el ${dia} · ${partirVencimiento(actividad.vence).hora}`
}

/**
 * Las etiquetas de la tarjeta: delante, lo que pide atención —que cierra
 * pronto, que sigue en borrador o cuántas entregas esperan nota—; después, las
 * entregas que llegaron y el tipo.
 */
function etiquetasDe(actividad: Actividad) {
  const etiquetas: { texto: string; destacada?: boolean }[] = []
  if (actividad.estado === 'Por vencer') etiquetas.push({ texto: 'Por vencer', destacada: true })
  if (actividad.estado === 'Borrador') etiquetas.push({ texto: 'Borrador', destacada: true })
  if (actividad.estado === 'Por calificar') {
    const sinNota = Math.max(0, actividad.entregados - actividad.calificados)
    etiquetas.push({ texto: `${sinNota} sin nota`, destacada: true })
  }
  etiquetas.push({ texto: `${actividad.entregados}/${actividad.total} entregas` })
  etiquetas.push({ texto: actividad.tipo })
  return etiquetas
}

/** Una actividad como una clase del horario: título, cuándo, de qué curso y sus etiquetas. */
function FichaActividad({ actividad, columna }: { actividad: Actividad; columna: ColumnaId }) {
  return (
    <Link to={destino(actividad)} className="actividades-ficha">
      <strong title={actividad.titulo}>{actividad.titulo}</strong>
      <span className="actividades-ficha-hora">
        <Clock3 size={13} aria-hidden />
        {textoFecha(actividad, columna)}
      </span>
      <span className="actividades-ficha-curso">{actividad.curso}</span>
      <span className="actividades-ficha-etiquetas">
        {etiquetasDe(actividad).map(etiqueta => (
          <span key={etiqueta.texto} className={etiqueta.destacada ? 'is-destacada' : undefined}>
            {etiqueta.texto}
          </span>
        ))}
      </span>
    </Link>
  )
}
