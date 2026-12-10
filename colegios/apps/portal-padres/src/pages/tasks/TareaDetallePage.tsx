import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  Download,
  FileText,
  Library,
  MessagesSquare,
  User,
} from 'lucide-react'
import Sidebar from '../../components/layout/Sidebar'
import TopNavBar from '../../components/layout/TopNavBar'
import MobileNav from '../../components/layout/MobileNav'

interface RequirementItem {
  title: string
  detail: string
}

interface TareaDetalleState {
  taskTitle: string
  courseTitle: string
  weekTitle?: string
  mentorName: string
  backPath?: string
  studentName?: string
  category?: string
  description?: string | string[]
  requirements?: RequirementItem[]
  dueDate?: string
  grade?: string | null
  feedback?: string | null
  submittedFile?: { name: string; size: string }
  submissionDay?: string
  submissionDate?: string
  submissionTime?: string
}

const DEFAULT_REQUIREMENTS: RequirementItem[] = [
  {
    title: 'Completar todos los puntos indicados',
    detail: 'Se mostró el procedimiento completo para cada ejercicio.',
  },
  {
    title: 'Agregar representación gráfica o visual',
    detail: 'Con escala correcta y elementos claramente etiquetados.',
  },
  {
    title: 'Subir entrega en formato PDF',
    detail: 'Entrega registrada dentro del plazo indicado.',
  },
]

export default function TareaDetallePage() {
  const navigate = useNavigate()
  const { state } = useLocation() as { state: TareaDetalleState | null }

  /*
   * Esta ficha se abre desde el expediente, que le pasa la tarea por el estado
   * de la ruta. Entrando por la dirección directa no hay nada que enseñar.
   *
   * Se devuelve `<Navigate>` en vez de llamar a `navigate()` aquí: navegar
   * durante el render es un efecto, React no lo garantiza, y lo que se veía
   * era una pantalla en blanco con la URL sin cambiar.
   */
  if (!state) return <Navigate to="/notas" replace />

  const {
    taskTitle,
    courseTitle,
    weekTitle,
    mentorName,
    backPath,
    studentName,
    category,
    description,
    requirements: stateRequirements,
    dueDate,
    grade,
    feedback,
    submittedFile,
    submissionDay,
    submissionDate,
    submissionTime,
  } = state

  const resolvedBackPath = backPath ?? '/notas'
  const requirements = stateRequirements ?? DEFAULT_REQUIREMENTS

  const descParagraphs: string[] = description
    ? Array.isArray(description)
      ? description
      : [description]
    : [
        'Consultá la entrega calificada, la nota obtenida y la retroalimentación del profesor para esta actividad.',
      ]

  const resolvedDueDate = dueDate ?? '—'
  const mentorInitials = mentorName
    .split(' ')
    .filter(Boolean)
    .map(w => w[0])
    .join('')
    .slice(0, 2)

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="mx-auto w-full max-w-[1280px] px-6 pb-10 pt-8 sm:px-7">
            {/* ── Rastro de la ruta ────────────────────────────────── */}
            <div className="mb-6 flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-on-surface-variant">
              <button
                type="button"
                onClick={() => navigate(resolvedBackPath)}
                className="flex items-center gap-1.5 rounded-sm outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowLeft size={15} strokeWidth={2} className="shrink-0" />
                Volver a Notas
              </button>
              <ChevronRight size={13} strokeWidth={2} className="shrink-0" />
              <span>{courseTitle}</span>
              {weekTitle && (
                <>
                  <ChevronRight size={13} strokeWidth={2} className="shrink-0" />
                  <span>{weekTitle}</span>
                </>
              )}
              <ChevronRight size={13} strokeWidth={2} className="shrink-0" />
              <span className="text-on-surface">{taskTitle}</span>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* ── Columna izquierda ───────────────────────────────── */}
              <div className="flex flex-col gap-5 lg:col-span-8">
                {/* Encabezado de la tarea */}
                <section className="rounded-xl border border-outline-variant bg-surface p-6">
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <span className="inline-flex rounded-full bg-surface-container px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant">
                      {category ? `${category} calificada` : 'Tarea calificada'}
                    </span>
                    {studentName && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant">
                        <User size={12} strokeWidth={2} className="shrink-0" />
                        {studentName}
                      </span>
                    )}
                  </div>

                  <h1 className="text-2xl font-bold leading-8 tracking-tight text-on-surface md:text-3xl">
                    {taskTitle}
                  </h1>

                  <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-outline-variant pt-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-sm font-bold text-on-primary-container">
                        {mentorInitials}
                      </span>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                          Profesor
                        </p>
                        <p className="text-sm font-bold text-on-surface">{mentorName}</p>
                      </div>
                    </div>

                    <div className="ml-auto flex items-center gap-3">
                      <CalendarDays
                        size={18}
                        strokeWidth={2}
                        className="shrink-0 text-on-surface-variant"
                      />
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                          Fecha de entrega
                        </p>
                        <p className="text-sm font-bold text-on-surface">{resolvedDueDate}</p>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Descripción, entrega y requisitos */}
                <section className="rounded-xl border border-outline-variant bg-surface p-6">
                  <h2 className="mb-3 flex items-center gap-2 text-base font-bold leading-6 text-on-surface">
                    <FileText
                      size={18}
                      strokeWidth={2}
                      className="shrink-0 text-on-surface-variant"
                    />
                    Descripción de la tarea
                  </h2>
                  <div className="flex flex-col gap-3 text-sm font-medium leading-6 text-on-surface-variant">
                    {descParagraphs.map(p => (
                      <p key={p}>{p}</p>
                    ))}
                  </div>

                  {/* Datos de la entrega */}
                  {submissionDate && (
                    <div className="mt-6 grid grid-cols-3 gap-3">
                      {submissionDay && (
                        <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4">
                          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                            Día
                          </p>
                          <p className="text-sm font-bold text-on-surface">{submissionDay}</p>
                        </div>
                      )}
                      <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                          Entregado
                        </p>
                        <p className="text-sm font-bold text-on-surface">{submissionDate}</p>
                      </div>
                      {submissionTime && (
                        <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4">
                          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                            Hora
                          </p>
                          <p className="text-sm font-bold text-on-surface">{submissionTime}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Retroalimentación */}
                  {feedback && (
                    <div className="mt-6 flex items-start gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
                      <MessagesSquare
                        size={18}
                        strokeWidth={2}
                        className="mt-0.5 shrink-0 text-on-surface-variant"
                      />
                      <div>
                        <h3 className="text-sm font-bold text-on-surface">
                          Retroalimentación del profesor
                        </h3>
                        <p className="mt-1 text-sm font-medium leading-6 text-on-surface-variant">
                          {feedback}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Requisitos */}
                  {requirements.length > 0 && (
                    <>
                      <h3 className="mb-3 mt-6 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                        Requisitos
                      </h3>
                      <ul className="flex flex-col gap-3">
                        {requirements.map(req => (
                          <li key={req.title} className="flex items-start gap-3">
                            <Check
                              size={16}
                              strokeWidth={2.5}
                              className="mt-0.5 shrink-0 text-success"
                            />
                            <div>
                              <p className="text-sm font-semibold text-on-surface">{req.title}</p>
                              <p className="mt-0.5 text-xs font-medium text-on-surface-variant">
                                {req.detail}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>

                {/* Recurso de apoyo */}
                <section className="flex items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface p-5 transition-colors hover:bg-surface-container-low">
                  <div className="flex min-w-0 items-center gap-3">
                    <Library
                      size={18}
                      strokeWidth={2}
                      className="shrink-0 text-on-surface-variant"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-on-surface">
                        Recursos de apoyo
                      </p>
                      <p className="mt-0.5 truncate text-xs font-medium text-on-surface-variant">
                        Material de referencia para esta tarea · PDF
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="flex h-9 shrink-0 items-center justify-center gap-2 rounded-[7px] border border-outline-variant px-4 text-[13px] font-medium text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Download size={15} strokeWidth={2} className="shrink-0" />
                    Descargar
                  </button>
                </section>
              </div>

              {/* ── Columna derecha ─────────────────────────────────── */}
              <div className="flex flex-col gap-5 lg:col-span-4">
                {/* Estado de la entrega */}
                <section className="rounded-xl border border-outline-variant bg-surface p-5 text-center">
                  <CircleCheck size={28} strokeWidth={1.75} className="mx-auto text-success" />
                  <p className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    Estado de la entrega
                  </p>
                  <h2 className="mt-1 text-lg font-bold leading-6 text-on-surface">Entregada</h2>
                  {grade ? (
                    <p className="mt-2 text-sm font-semibold text-on-surface-variant">
                      Calificación: <span className="text-xl font-bold text-success">{grade}</span>
                    </p>
                  ) : (
                    <p className="mt-2 text-xs font-medium text-on-surface-variant">
                      Pendiente de calificación por el docente.
                    </p>
                  )}
                </section>

                {/* Archivo entregado */}
                {submittedFile && (
                  <section className="rounded-xl border border-outline-variant bg-surface p-5">
                    <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold leading-5 text-on-surface">
                      <FileText
                        size={18}
                        strokeWidth={2}
                        className="shrink-0 text-on-surface-variant"
                      />
                      Archivo entregado
                    </h2>
                    <div className="flex items-center gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-3">
                      <FileText
                        size={18}
                        strokeWidth={2}
                        className="shrink-0 text-on-surface-variant"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-on-surface">
                          {submittedFile.name}
                        </p>
                        <p className="text-xs font-medium text-on-surface-variant">
                          PDF · {submittedFile.size}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Descargar ${submittedFile.name}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-primary focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <Download size={16} strokeWidth={2} />
                      </button>
                    </div>
                  </section>
                )}

                {/* Vuelta al listado */}
                <section className="rounded-xl border border-outline-variant bg-surface p-5">
                  <h2 className="text-[15px] font-bold leading-5 text-on-surface">
                    Entrega calificada
                  </h2>
                  <p className="mt-1.5 text-xs font-medium leading-5 text-on-surface-variant">
                    Podés revisar la nota y la retroalimentación del profesor sobre esta actividad.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(resolvedBackPath)}
                    className="mt-3 flex items-center gap-1.5 rounded-sm text-xs font-semibold text-primary outline-none transition-colors hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Volver a Notas
                    <ArrowRight size={14} strokeWidth={2} className="shrink-0" />
                  </button>
                </section>
              </div>
            </div>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  )
}
