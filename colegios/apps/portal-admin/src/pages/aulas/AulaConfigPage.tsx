import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import {
  Users,
  CalendarDays,
  Notebook,
  ClockArrowUp,
  ClipboardList,
  Settings,
  Search,
  Plus,
  ArrowLeft,
  type LucideIcon,
} from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import NominaAlumnos from '../../components/academico/NominaAlumnos'
import TablaAsistencia from '../../components/academico/TablaAsistencia'
import HorarioAula from '../../components/aulas/HorarioAula'
import NotasAula from '../../components/aulas/NotasAula'
import NotasAlumnoAula from '../../components/aulas/NotasAlumnoAula'
import ActividadesAula from '../../components/aulas/ActividadesAula'
import AjustesAula from '../../components/aulas/AjustesAula'
import { api, EstadoCarga } from '@kooaly/api'
import { useAccionesAulas, useAlumnosDeAula, useAulasPanel } from '../../datos'
import { BOTON_PRIMARIO } from '../../components/ui/boton'
import type { EstadoGuardadoNotas } from '../../components/aulas/NotasAula'

/* ────────────────────────────────────────────────────────────
   Configuración del aula: las secciones a la izquierda y el
   contenido de la elegida a la derecha, dentro de un mismo
   contenedor.
   ──────────────────────────────────────────────────────────── */

type Seccion = 'alumnos' | 'horario' | 'notas' | 'asistencia' | 'actividades' | 'ajustes'

const secciones: { key: Seccion; label: string; icono: LucideIcon }[] = [
  { key: 'alumnos', label: 'Alumnos', icono: Users },
  { key: 'horario', label: 'Horario', icono: CalendarDays },
  { key: 'notas', label: 'Notas', icono: Notebook },
  { key: 'asistencia', label: 'Asistencia', icono: ClockArrowUp },
  { key: 'actividades', label: 'Actividades', icono: ClipboardList },
  { key: 'ajustes', label: 'Configuración', icono: Settings },
]

export default function AulaConfigPage() {
  const { id } = useParams()

  const [seccion, setSeccion] = useState<Seccion>('alumnos')
  const [busqueda, setBusqueda] = useState('')
  /** Panel flotante para sumar un bloque al horario. */
  const [nuevoBloque, setNuevoBloque] = useState(false)
  /** Lo que `NotasAula` reporta para pintar «Guardar» acá, junto al buscador. */
  const [estadoNotas, setEstadoNotas] = useState<EstadoGuardadoNotas | null>(null)
  /** Ajustes guardados desde la sección Configuración. */
  const { aulas, cargando, error, recargar } = useAulasPanel()
  const { editar, asignarCurso, retirarCurso, matricular } = useAccionesAulas()
  /** Alumno cuyo perfil se está viendo al costado de la nómina. */
  const [alumnoAbierto, setAlumnoAbierto] = useState<string | null>(null)

  const aula = aulas.find(a => a.id === id)
  /** Nómina del aula; se rearma solo cuando cambia el aula. */
  const { alumnos: matriculados, recargar: recargarNomina } = useAlumnosDeAula(aula?.id)

  // El aula puede no existir si se llegó por URL a mano o tras eliminarla.
  /* Mientras carga no se redirige: mandar al catálogo a quien abrió un
     enlace válido, solo porque la red aún no respondió, es un error visible. */
  if (cargando && !aula) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6">
        <EstadoCarga cargando error={null} que="el aula" />
      </div>
    )
  }

  if (!aula && error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6">
        <EstadoCarga cargando={false} error={error} recargar={recargar} que="el aula" />
      </div>
    )
  }

  if (!aula) return <Navigate to="/aulas" replace />

  const activa = secciones.find(s => s.key === seccion) ?? secciones[0]
  /* El alumno abierto se resuelve contra la nómina: si se lo quita del aula
     o cambia el aula, el panel se cierra solo. */
  const abierto = matriculados.find(a => a.id === alumnoAbierto) ?? null

  return (
    <AppShell title={`Aulas / ${aula.nombre}`} bare>
      {/* El horario conserva su altura natural para usar el desplazamiento
          principal de la página; las demás vistas mantienen sus paneles internos. */}
      <div
        className={`flex w-full flex-col gap-[18px] p-6 ${
          seccion === 'horario' ? '' : 'min-h-0 flex-1'
        }`}
      >
        {/* Encabezado: vuelta atrás, identidad del aula y acciones */}
        <header className="flex shrink-0 flex-wrap items-center gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              to="/aulas"
              aria-label="Volver a Aulas"
              className="shrink-0 text-on-surface-variant transition-colors hover:text-on-surface"
            >
              <ArrowLeft size={18} strokeWidth={1.75} />
            </Link>

            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-semibold leading-5 text-on-surface">
                {aula.nombre}
              </h1>
              <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
                {aula.turno} · {aula.ciclo} · Tutor: {aula.tutor}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {/* Solo asoma cuando hay una nota tecleada y sin enviar. Va antes
                del buscador porque es la acción que de verdad importa en ese
                momento: guardar antes de irse a buscar a otro alumno. */}
            {seccion === 'notas' && estadoNotas && estadoNotas.totalPendientes > 0 && (
              <div className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  onClick={estadoNotas.guardar}
                  disabled={estadoNotas.guardando}
                  className={BOTON_PRIMARIO}
                >
                  {estadoNotas.guardando ? 'Guardando…' : 'Guardar'}
                </button>
                {estadoNotas.errorGuardado && (
                  <p className="max-w-[220px] text-right text-[11px] font-medium text-error">
                    {estadoNotas.errorGuardado}
                  </p>
                )}
              </div>
            )}

            {/* El buscador solo aparece donde hay algo que filtrar */}
            {seccion !== 'horario' && seccion !== 'ajustes' && (
              <div className="relative">
                <Search
                  size={15}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
                />
                <input
                  value={busqueda}
                  onChange={e => setBusqueda(e.target.value)}
                  placeholder="Buscar"
                  aria-label={seccion === 'actividades' ? 'Buscar actividad' : 'Buscar alumno'}
                  className="h-[34px] w-[180px] rounded-[7px] border border-outline-variant bg-surface-container-low pl-9 pr-3.5 text-xs text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
                />
              </div>
            )}

            {/* Cada acción vive solo en la sección que la usa; el resto
                  se queda con el buscador */}
            {seccion === 'alumnos' && (
              <Link to={`/aulas/${aula.id}/matricular`} className={BOTON_PRIMARIO}>
                <Plus size={14} strokeWidth={2} />
                Matricular alumno
              </Link>
            )}

            {seccion === 'horario' && (
              <button
                type="button"
                onClick={() => setNuevoBloque(true)}
                aria-expanded={nuevoBloque}
                className={BOTON_PRIMARIO}
              >
                <Plus size={14} strokeWidth={2} />
                Añadir curso
              </button>
            )}
          </div>
        </header>

        {/* Cuerpo: dos paneles independientes, secciones y contenido */}
        <div
          className={`flex flex-col gap-[18px] lg:flex-row ${
            seccion === 'horario' ? 'lg:items-start' : 'min-h-0 flex-1'
          }`}
        >
          <aside
            className={`shrink-0 rounded-[20px] bg-surface p-[18px] lg:w-[222px] ${
              seccion === 'horario' ? 'lg:self-start' : 'self-stretch overflow-y-auto'
            }`}
          >
            <p className="px-3 pb-2 text-[11px] font-semibold text-on-surface-variant">Gestión</p>

            <ul className="flex gap-1 overflow-x-auto pb-1 lg:block lg:space-y-0.5 lg:overflow-visible lg:pb-0">
              {secciones.map(({ key, label, icono: Icono }) => {
                const elegida = key === seccion
                return (
                  <li key={key} className="shrink-0 lg:shrink">
                    <button
                      type="button"
                      onClick={() => {
                        setSeccion(key)
                        setNuevoBloque(false)
                        // NotasAula se desmonta al salir de la sección; sin
                        // esto el botón «Guardar» quedaría un instante de más
                        // con el estado de la pestaña que se acaba de dejar.
                        setEstadoNotas(null)
                        // Lo buscado en una sección no filtra a la siguiente.
                        setBusqueda('')
                      }}
                      aria-pressed={elegida}
                      className={`flex h-[34px] w-full items-center gap-2 whitespace-nowrap rounded-full border px-3 text-xs font-medium transition-colors ${
                        elegida
                          ? 'border-outline-variant bg-surface-container text-on-surface'
                          : 'border-transparent text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                      }`}
                    >
                      <Icono size={15} strokeWidth={1.75} className="shrink-0" />
                      {label}
                    </button>
                  </li>
                )
              })}
            </ul>
          </aside>

          <section
            /* El marco —contorno y esquinas— es el mismo en todas las
               secciones, y el mismo que el del panel de la izquierda: las dos
               columnas son dos paneles hermanos y tienen que leerse así.

               Lo único que cambia con la sección es quién se desplaza. El
               horario crece con la página y por eso no recorta; las demás
               recortan por dentro y hacen scroll en su propia caja. */
            className={`flex min-w-0 flex-1 flex-col rounded-[20px] bg-surface ${
              seccion === 'horario' ? '' : 'min-h-0 overflow-hidden'
            }`}
          >
            <div
              className={`flex flex-col px-[18px] pb-[18px] ${
                seccion === 'horario' ? '' : 'min-h-0 flex-1 overflow-auto'
              }`}
            >
              {seccion === 'alumnos' ? (
                /* La nómina se angosta cuando hay un perfil abierto al lado */
                <div className="flex min-h-0 flex-1 flex-col gap-[18px] lg:flex-row">
                  <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <NominaAlumnos
                      alumnos={matriculados}
                      busqueda={busqueda}
                      resumen={(visibles, total) =>
                        `${visibles} de ${total} · ${aula.cupo - total} cupos libres`
                      }
                      quitarTexto="Quitar del aula"
                      avisoQuitar="Su matrícula queda retirada y deja de estar en el aula y en sus cursos. Sus notas y pagos se conservan, y se anulan las pensiones que aún no vencen."
                      onQuitar={async ids => {
                        /* Uno por uno: si uno falla, los anteriores ya
                           salieron y la nómina releída lo muestra así. */
                        try {
                          for (const id of ids) {
                            const alumno = matriculados.find(a => a.id === id)
                            if (alumno) await api.retirarMatricula(alumno.matriculaId)
                          }
                        } finally {
                          recargarNomina()
                          recargar()
                        }
                      }}
                      abierto={alumnoAbierto}
                      onAbrir={alumno =>
                        setAlumnoAbierto(previo => (previo === alumno.id ? null : alumno.id))
                      }
                    />
                  </div>

                  {abierto && (
                    <div className="flex min-h-0 shrink-0 flex-col pb-2 pt-[18px]">
                      <NotasAlumnoAula
                        aula={aula}
                        alumno={abierto}
                        onCerrar={() => setAlumnoAbierto(null)}
                      />
                    </div>
                  )}
                </div>
              ) : seccion === 'horario' ? (
                <HorarioAula
                  aula={aula}
                  formularioAbierto={nuevoBloque}
                  onCerrarFormulario={() => setNuevoBloque(false)}
                />
              ) : seccion === 'notas' ? (
                <NotasAula aula={aula} busqueda={busqueda} onEstadoGuardado={setEstadoNotas} />
              ) : seccion === 'asistencia' ? (
                <TablaAsistencia aulaId={aula?.id} busqueda={busqueda} />
              ) : seccion === 'actividades' ? (
                <ActividadesAula aula={aula} busqueda={busqueda} />
              ) : seccion === 'ajustes' ? (
                <AjustesAula
                  aula={aula}
                  /* Cada escritura devuelve su promesa: la ficha espera la
                     respuesta del servidor y enseña su error si la rechaza
                     —un aula repetida, un cupo lleno—, en vez de relerse como
                     si nada. Al terminar se relee lo que quedó. */
                  onGuardar={cambios => editar(aula.id, cambios).then(recargar)}
                  onAsignarCurso={datos =>
                    asignarCurso({ ...datos, aulaId: aula.id }).then(recargar)
                  }
                  onRetirarCurso={asignacionId => retirarCurso(asignacionId).then(recargar)}
                  onMatricular={alumnoId => matricular(alumnoId, aula.id).then(recargar)}
                />
              ) : (
                <EnDesarrollo icono={activa.icono} titulo={activa.label} />
              )}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  )
}

/** Marcador de las secciones que todavía no tienen contenido. */
function EnDesarrollo({ icono: Icono, titulo }: { icono: LucideIcon; titulo: string }) {
  return (
    <div className="mt-[18px] flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-[14px] border border-dashed border-outline-variant px-6 py-16 text-center">
      <Icono size={22} strokeWidth={1.5} className="text-on-surface-variant" />
      <p className="text-[13px] font-semibold text-on-surface">{titulo}</p>
      <p className="max-w-sm text-xs font-medium text-on-surface-variant">
        Esta sección todavía está en desarrollo.
      </p>
    </div>
  )
}
