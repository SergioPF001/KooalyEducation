import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, BookOpen, School, UserRound, Users } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import SelectMenu from '../../components/ui/SelectMenu'
import {
  Campo,
  Entrada,
  IndiceFormulario,
  Seccion,
  type SeccionForm,
} from '../../components/ui/formulario'
import { useSeccionActiva } from '../../components/ui/useSeccionActiva'
import type { Turno } from '../../data/aulas'
import { EstadoCarga, mensajeAmable, TITULO_PAGINA } from '@kooaly/api'
import { useAccionesAulas, useCursosPanel, useDocentes, useNiveles } from '../../datos'
import { BOTON_FANTASMA, BOTON_PRIMARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Alta de un aula. Sigue el mismo armado que el alta de cuenta:
   a la izquierda de cada bloque el rótulo con su explicación, al
   centro la tarjeta con los campos y a la derecha el índice que
   acompaña el desplazamiento.
   ──────────────────────────────────────────────────────────── */

const SECCIONES_FORM: SeccionForm[] = [
  {
    id: 'identidad',
    titulo: 'Identidad',
    icono: School,
    descripcion: 'Cómo se llama el aula y en qué nivel y turno funciona.',
  },
  {
    id: 'tutor',
    titulo: 'Tutor a cargo',
    icono: UserRound,
    descripcion: 'Quién acompaña al grado y responde por él ante los apoderados.',
  },
  {
    id: 'cursos',
    titulo: 'Plan de cursos',
    icono: BookOpen,
    descripcion: 'Qué se dicta en el aula. La lista cambia con el nivel elegido.',
  },
  {
    id: 'matricula',
    titulo: 'Matrícula',
    icono: Users,
    descripcion: 'Cuántos alumnos admite y cómo aparece en el catálogo.',
  },
]

const TURNOS: Turno[] = ['Mañana', 'Tarde']

/** Adapta una lista de textos al formato que espera `SelectMenu`. */
const opciones = (valores: readonly string[]) => valores.map(v => ({ valor: v, etiqueta: v }))

export default function CreateAulaPage() {
  const navigate = useNavigate()
  const seccionActiva = useSeccionActiva(SECCIONES_FORM)

  const { niveles, cargando: cargandoNiveles, error: errorNiveles, recargar } = useNiveles()
  const { docentes } = useDocentes()
  const { cursos: catalogo } = useCursosPanel()
  const { crear } = useAccionesAulas()

  /** Letra de la sección: «A», «B». El nombre completo lo arma el grado. */
  const [nombre, setNombre] = useState('')
  const [gradoId, setGradoId] = useState('')
  const [turno, setTurno] = useState<Turno>('Mañana')
  const [tutor, setTutor] = useState('')
  const [cupo, setCupo] = useState('30')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)

  const todosLosGrados = niveles.flatMap(n => n.grados.map(g => ({ ...g, nivel: n.nombre })))
  const grado = todosLosGrados.find(g => g.id === gradoId) ?? todosLosGrados[0]

  /*
   * El plan de cursos no se elige: lo define el currículo del grado. Antes era
   * un grupo de casillas, pero un aula no puede tener un plan distinto al de
   * su grado —las notas y el horario cuelgan del curso, no del aula—, así que
   * se muestra como lo que es: información.
   */
  const plan = catalogo.filter(c => c.grado === grado?.nombre).map(c => c.nombre)
  const docenteDelCurso = (curso: string) =>
    catalogo.find(c => c.nombre === curso)?.docentes ?? 'Sin asignar'

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()

    const plazas = Number(cupo)
    const faltan: Record<string, string> = {}

    if (!nombre.trim()) faltan.nombre = 'Escribí la letra de la sección'
    if (!grado) faltan.nivel = 'Elegí el grado'
    if (!Number.isFinite(plazas) || plazas < 1 || plazas > 60) faltan.cupo = 'El cupo va de 1 a 60'

    setErrores(faltan)
    if (Object.keys(faltan).length > 0) {
      document
        .getElementById(`campo-${Object.keys(faltan)[0]}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setGuardando(true)
    try {
      await crear({
        gradoId: grado!.id,
        letra: nombre.trim().toUpperCase(),
        turno: turno === 'Mañana' ? 'mañana' : 'tarde',
        cupo: plazas,
        ...(tutor ? { tutorDocenteId: tutor } : {}),
      })
      navigate('/aulas')
    } catch (problema: unknown) {
      /* El error del servidor va al campo que lo provocó: una letra repetida
         es un conflicto de identidad, no un fallo genérico que el usuario no
         sepa cómo arreglar. */
      setErrores({ nombre: mensajeAmable(problema) })
      setGuardando(false)
    }
  }

  return (
    <AppShell title="Aulas / Nueva aula">
      <form onSubmit={enviar} className="flex flex-col gap-6">
        <EstadoCarga
          cargando={cargandoNiveles}
          error={errorNiveles}
          recargar={recargar}
          que="los grados"
        />

        {/* Encabezado */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="lg:max-w-xl">
            <button
              type="button"
              onClick={() => navigate('/aulas')}
              className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary outline-none hover:underline"
            >
              <ArrowLeft size={16} strokeWidth={2} />
              Volver a Aulas
            </button>
            <h1 className={TITULO_PAGINA}>Nueva aula</h1>
            <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
              Armá el aula con su nivel, su tutor y su plan de cursos. Queda disponible en el
              catálogo y lista para matricular alumnos.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button type="button" onClick={() => navigate('/aulas')} className={BOTON_FANTASMA}>
              Cancelar
            </button>
            <button type="submit" disabled={guardando} className={BOTON_PRIMARIO}>
              Crear aula
            </button>
          </div>
        </div>

        <div className="h-px bg-outline-variant" />

        <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
          <div className="min-w-0 flex-1">
            {/* ── Identidad ── */}
            <Seccion id="identidad" titulo="Identidad" descripcion={SECCIONES_FORM[0].descripcion}>
              <Campo
                id="campo-nombre"
                etiqueta="Sección"
                pista="La letra que distingue esta aula de las otras del mismo grado."
                error={errores.nombre}
              >
                <Entrada
                  icono={School}
                  value={nombre}
                  onChange={e => setNombre(e.target.value.toUpperCase().slice(0, 2))}
                  placeholder="ej. B"
                  error={!!errores.nombre}
                />
              </Campo>

              <div className="grid gap-5 sm:grid-cols-2">
                <Campo
                  id="campo-nivel"
                  etiqueta="Grado"
                  pista="Define el plan de cursos que se dicta en el aula."
                  error={errores.nivel}
                >
                  <SelectMenu
                    etiqueta="Grado"
                    valor={grado?.id ?? ''}
                    opciones={todosLosGrados.map(g => ({
                      valor: g.id,
                      etiqueta: `${g.nombre} · ${g.nivel}`,
                    }))}
                    onCambio={setGradoId}
                  />
                </Campo>

                <Campo etiqueta="Turno">
                  <SelectMenu
                    etiqueta="Turno"
                    valor={turno}
                    opciones={opciones(TURNOS)}
                    onCambio={v => setTurno(v as Turno)}
                  />
                </Campo>
              </div>

              {/* El ciclo no se elige: el aula nace en el año lectivo activo,
                  que es el único que admite matrículas nuevas. */}
            </Seccion>

            {/* ── Tutor ── */}
            <Seccion id="tutor" titulo="Tutor a cargo" descripcion={SECCIONES_FORM[1].descripcion}>
              <Campo
                id="campo-tutor"
                etiqueta="Tutor"
                pista="Se puede cambiar después desde la configuración del aula."
                error={errores.tutor}
              >
                <SelectMenu
                  icono={UserRound}
                  etiqueta="Tutor"
                  valor={tutor}
                  opciones={docentes.map(d => ({
                    valor: d.usuarioId,
                    etiqueta: d.nombre,
                  }))}
                  onCambio={setTutor}
                />
              </Campo>
            </Seccion>

            {/* ── Cursos ── */}
            <Seccion
              id="cursos"
              titulo="Plan de cursos"
              descripcion={SECCIONES_FORM[2].descripcion}
            >
              <Campo
                id="campo-cursos"
                etiqueta={`Cursos del grado · ${plan.length}`}
                pista="Los define el currículo del grado; no se eligen por aula."
              >
                {plan.length === 0 ? (
                  <p className="rounded-[7px] border border-dashed border-outline-variant px-4 py-6 text-center text-sm text-on-surface-variant">
                    Este grado todavía no tiene cursos en el currículo.
                  </p>
                ) : (
                  <ul className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
                    {plan.map(curso => (
                      <li
                        key={curso}
                        className="flex flex-col rounded-[7px] border border-outline-variant px-3 py-2"
                      >
                        <span className="text-sm font-semibold text-on-surface">{curso}</span>
                        <span className="text-xs text-on-surface-variant">
                          {docenteDelCurso(curso)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Campo>
            </Seccion>

            {/* ── Matrícula ── */}
            <Seccion id="matricula" titulo="Matrícula" descripcion={SECCIONES_FORM[3].descripcion}>
              <div className="grid gap-5 sm:grid-cols-2">
                <Campo
                  id="campo-cupo"
                  etiqueta="Cupo"
                  pista="Tope de alumnos que admite el aula."
                  error={errores.cupo}
                >
                  <Entrada
                    icono={Users}
                    value={cupo}
                    onChange={e => setCupo(e.target.value.replace(/[^\d]/g, ''))}
                    inputMode="numeric"
                    placeholder="30"
                    error={!!errores.cupo}
                  />
                </Campo>

                {/* La etiqueta del catálogo —«últimos cupos», «sin cupos»— se
                    deduce de la ocupación real, así que no es un campo. */}
              </div>

              <p className="text-[11px] leading-4 text-on-surface-variant">
                El aula se crea sin alumnos: la nómina se arma después desde «Matricular alumnos».
              </p>
            </Seccion>
          </div>

          <IndiceFormulario secciones={SECCIONES_FORM} activa={seccionActiva} />
        </div>
      </form>
    </AppShell>
  )
}
