import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  X,
  Users,
  CalendarDays,
  Clock,
  GraduationCap,
  Book,
  BookOpen,
  User,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react'
import { fondoAnimado, panelAnimado, useModal } from '../ui/modal'
import type { AulaPanel as Aula } from '../../datos'
import { BOTON_SECUNDARIO } from '../../components/ui/boton'

/** Cursos visibles antes de "Ver más". */
const CURSOS_VISIBLES = 4

/**
 * Modal de detalle de un aula. Todo el modal se desplaza con una sola barra:
 * ninguna parte queda fija. Se monta solo al abrirse y gestiona su animación.
 */
export default function AulaModal({ aula, onClose }: { aula: Aula; onClose: () => void }) {
  const navigate = useNavigate()
  const [expandido, setExpandido] = useState(false)
  const { shown, cerrar } = useModal(onClose, { bloquearScroll: true })

  const descripcion = `Aula de nivel ${aula.nivel.toLowerCase()} en turno ${aula.turno.toLowerCase()}, a cargo de ${aula.tutor}. Actualmente con ${aula.alumnos} de ${aula.cupo} alumnos matriculados.`
  const anio = aula.ciclo.replace(/^Ciclo\s*/i, '')
  const pct = Math.round((aula.alumnos / aula.cupo) * 100)
  const cursosVisibles = expandido ? aula.cursos : aula.cursos.slice(0, CURSOS_VISIBLES)
  const cursosRestantes = aula.cursos.length - CURSOS_VISIBLES

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6">
      {/* Fondo */}
      <div onClick={cerrar} className={`fixed inset-0 bg-black/50 ${fondoAnimado(shown)}`} />

      {/* Tarjeta — se desplaza completa, sin partes fijas */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={aula.nombre}
        className={`relative max-h-[85vh] w-full max-w-[960px] overflow-y-auto rounded-[8px] border border-outline-variant bg-surface p-6 sombra-modal ${panelAnimado(
          shown
        )}`}
      >
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="absolute right-5 top-5 z-10 text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <X size={20} strokeWidth={1.75} />
        </button>

        {/* Encabezado */}
        <h2 className="pr-10 text-[30px] font-semibold leading-9 text-on-surface">{aula.nombre}</h2>
        <p className="mt-3 text-base font-normal leading-6 text-on-surface-variant">
          {descripcion}
        </p>

        {/* Datos: icono + título en negro, respuesta en gris */}
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2.5">
          <Meta icon={Users} label="Alumnos" value={`${aula.alumnos}`} />
          <Meta icon={CalendarDays} label="Ciclo" value={anio} />
          <Meta icon={Clock} label="Turno" value={aula.turno} />
          <Meta icon={GraduationCap} label="Docente" value={aula.tutor} />
        </div>

        {/* Acción */}
        <div className="mt-5">
          <button
            type="button"
            onClick={() => {
              navigate('/aulas/nueva')
              cerrar()
            }}
            className="flex items-center gap-2 rounded-[7px] bg-primary px-5 py-2 text-sm font-bold text-on-primary transition-opacity hover:opacity-90 active:scale-95"
          >
            Gestionar aula
            <ArrowRight size={16} strokeWidth={2.25} />
          </button>
        </div>

        {/* Cursos que lleva — filas con botón, estilo tabla */}
        <section className="mt-6 rounded-[8px] border border-outline-variant p-5">
          <h3 className="text-base font-bold text-on-surface">Cursos que lleva</h3>
          <div className="mt-4 space-y-3">
            {cursosVisibles.map(curso => (
              <div
                key={curso}
                className="flex items-center justify-between gap-3 rounded-md border border-outline-variant p-3"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-semibold text-on-surface">
                    <Book
                      size={14}
                      strokeWidth={1.75}
                      className="shrink-0 text-on-surface-variant"
                    />
                    <span className="truncate">{curso}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-xs font-normal leading-4 text-on-surface-variant">
                    <User
                      size={14}
                      strokeWidth={1.75}
                      className="shrink-0 text-on-surface-variant"
                    />
                    <span className="truncate">
                      {aula.docentes.find(d => d.curso === curso)?.docente ?? 'Por asignar'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  className="flex shrink-0 items-center gap-1.5 rounded-[7px] bg-primary px-3 py-2 text-xs font-bold text-on-primary transition-opacity hover:opacity-90 active:scale-95"
                >
                  <BookOpen size={14} strokeWidth={2} />
                  Ver curso
                </button>
              </div>
            ))}
          </div>

          {cursosRestantes > 0 && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setExpandido(v => !v)}
                className={BOTON_SECUNDARIO}
              >
                {expandido ? 'Ver menos' : `Ver más (${cursosRestantes})`}
              </button>
            </div>
          )}
        </section>

        {/* Ocupación */}
        <section className="mt-5 rounded-[8px] border border-outline-variant p-5">
          <h3 className="text-base font-bold text-on-surface">Ocupación del aula</h3>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span className="text-on-surface-variant">
              {aula.alumnos} de {aula.cupo} cupos ocupados
            </span>
            <span className="font-semibold text-on-surface">{pct}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-container">
            <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
          </div>
        </section>
      </div>
    </div>,
    document.body
  )
}

/** Dato del aula: icono + título en negro, respuesta en gris (14/20, peso 400). */
function Meta({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <span className="flex items-center gap-2 text-sm font-normal leading-5">
      <Icon size={16} strokeWidth={1.75} className="shrink-0 text-on-surface" />
      <span className="text-on-surface">{label}:</span>
      <span className="text-on-surface-variant">{value}</span>
    </span>
  )
}
