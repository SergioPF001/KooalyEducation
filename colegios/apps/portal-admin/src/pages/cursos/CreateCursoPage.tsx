import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, BookOpen, Clock, GraduationCap, Hash, Layers } from 'lucide-react'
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
import { EstadoCarga, mensajeAmable, TITULO_PAGINA } from '@kooaly/api'
import { useAccionesCursos, useAreas, useNiveles } from '../../datos'
import { BOTON_FANTASMA, BOTON_PRIMARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Alta de un curso del plan de estudios.

   El curso es del grado —«Álgebra de 5.º de secundaria» es uno
   solo, aunque se dicte en tres secciones—, así que aquí se pide
   lo que es del curso y nada más. El docente, el aula, los días y
   la nómina salen de la asignación y de la matrícula, y se ponen
   desde el aula: el formulario los pedía y no los guardaba nadie.
   ──────────────────────────────────────────────────────────── */

const SECCIONES_FORM: SeccionForm[] = [
  {
    id: 'identidad',
    titulo: 'Identidad',
    icono: BookOpen,
    descripcion: 'Cómo se llama el curso y a qué área del plan pertenece.',
  },
  {
    id: 'ubicacion',
    titulo: 'Ubicación',
    icono: GraduationCap,
    descripcion: 'En qué grado se dicta. De ahí sale el código del curso.',
  },
  {
    id: 'dictado',
    titulo: 'Dictado',
    icono: Clock,
    descripcion: 'Cuántas horas semanales ocupa en el plan de estudios.',
  },
]

export default function CreateCursoPage() {
  const navigate = useNavigate()
  const seccionActiva = useSeccionActiva(SECCIONES_FORM)

  const { areas, cargando: cargandoAreas, error: errorAreas, recargar } = useAreas()
  const { niveles, cargando: cargandoNiveles, error: errorNiveles } = useNiveles()
  const { crear, codigoSugerido } = useAccionesCursos()

  const [nombre, setNombre] = useState('')
  const [areaId, setAreaId] = useState('')
  const [nivelId, setNivelId] = useState('')
  const [gradoId, setGradoId] = useState('')
  const [horas, setHoras] = useState(2)
  const [codigo, setCodigo] = useState('')
  /** Lo que propuso el servidor; si el usuario escribe el código, manda el suyo. */
  const [propuesto, setPropuesto] = useState('')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [aviso, setAviso] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  /* Los catálogos llegan por red: el primer valor se elige cuando llegan, y no
     antes, para no mandar un identificador vacío. */
  useEffect(() => {
    if (!areaId && areas.length > 0) setAreaId(areas[0].id)
  }, [areas, areaId])

  useEffect(() => {
    if (nivelId || niveles.length === 0) return
    setNivelId(niveles[0].id)
    setGradoId(niveles[0].grados[0]?.id ?? '')
  }, [niveles, nivelId])

  const nivel = niveles.find(n => n.id === nivelId)
  const grados = nivel?.grados ?? []

  /**
   * El código lo propone el servidor, que es el único que sabe cuáles están
   * tomados. Se pide al dejar de escribir para no consultar por cada tecla.
   */
  useEffect(() => {
    const texto = nombre.trim()
    if (!texto || !gradoId) {
      setPropuesto('')
      return
    }

    let vigente = true
    const espera = setTimeout(() => {
      void codigoSugerido(gradoId, texto)
        .then(r => {
          if (vigente) setPropuesto(r.codigo)
        })
        /* Si falla, el campo queda vacío y el servidor lo genera al crear: no
           es motivo para frenar el alta. */
        .catch(() => {
          if (vigente) setPropuesto('')
        })
    }, 400)

    return () => {
      vigente = false
      clearTimeout(espera)
    }
  }, [nombre, gradoId, codigoSugerido])

  const elegirNivel = (valor: string) => {
    setNivelId(valor)
    const nuevo = niveles.find(n => n.id === valor)
    setGradoId(nuevo?.grados[0]?.id ?? '')
  }

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()

    const faltan: Record<string, string> = {}
    if (nombre.trim().length < 3) faltan.nombre = 'El nombre necesita al menos tres letras'
    if (!areaId) faltan.area = 'Elegí el área del curso'
    if (!gradoId) faltan.grado = 'Elegí el grado en que se dicta'

    setErrores(faltan)
    if (Object.keys(faltan).length > 0) {
      document
        .getElementById(`campo-${Object.keys(faltan)[0]}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setGuardando(true)
    setAviso(null)

    try {
      await crear({
        areaId,
        gradoId,
        nombre: nombre.trim(),
        /* Sin código escrito viaja el propuesto; sin ninguno lo arma el
           servidor con el mismo criterio. */
        ...(codigo.trim() || propuesto ? { codigo: codigo.trim() || propuesto } : {}),
        horasSemanales: horas,
      })
      navigate('/cursos')
    } catch (problema) {
      setAviso(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <AppShell title="Cursos / Nuevo curso">
      <form onSubmit={enviar} className="flex flex-col gap-6">
        {/* Encabezado */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="lg:max-w-xl">
            <button
              type="button"
              onClick={() => navigate('/cursos')}
              className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary outline-none hover:underline"
            >
              <ArrowLeft size={16} strokeWidth={2} />
              Volver a Cursos
            </button>
            <h1 className={TITULO_PAGINA}>Nuevo curso</h1>
            <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
              Abrí un curso para un grado: su área, su código y las horas que ocupa. Quién lo
              dicta, en qué aula y con qué horario se define después, al asignarlo desde el aula.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button type="button" onClick={() => navigate('/cursos')} className={BOTON_FANTASMA}>
              Cancelar
            </button>
            <button type="submit" disabled={guardando} className={BOTON_PRIMARIO}>
              {guardando ? 'Creando…' : 'Crear curso'}
            </button>
          </div>
        </div>

        <EstadoCarga
          cargando={cargandoAreas || cargandoNiveles}
          error={errorAreas ?? errorNiveles}
          recargar={recargar}
          que="el plan de estudios"
        />

        {aviso && (
          <p className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-[11px] font-medium text-error">
            {aviso}
          </p>
        )}

        <div className="h-px bg-outline-variant" />

        <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
          <div className="min-w-0 flex-1">
            {/* ── Identidad ── */}
            <Seccion id="identidad" titulo="Identidad" descripcion={SECCIONES_FORM[0].descripcion}>
              <Campo
                id="campo-nombre"
                etiqueta="Nombre del curso"
                pista="Es como aparece en el catálogo, en las notas y en el horario."
                error={errores.nombre}
              >
                <Entrada
                  icono={BookOpen}
                  value={nombre}
                  onChange={e => setNombre(e.target.value)}
                  placeholder="ej. Robótica Aplicada"
                  error={!!errores.nombre}
                />
              </Campo>

              <Campo
                id="campo-area"
                etiqueta="Área"
                pista="Agrupa al curso con los de su misma familia en los listados."
                error={errores.area}
              >
                <SelectMenu
                  icono={Layers}
                  etiqueta="Área"
                  valor={areaId}
                  opciones={areas.map(a => ({ valor: a.id, etiqueta: a.nombre }))}
                  onCambio={setAreaId}
                />
              </Campo>
            </Seccion>

            {/* ── Ubicación ── */}
            <Seccion id="ubicacion" titulo="Ubicación" descripcion={SECCIONES_FORM[1].descripcion}>
              <div className="grid gap-5 sm:grid-cols-2">
                <Campo etiqueta="Nivel">
                  <SelectMenu
                    etiqueta="Nivel"
                    valor={nivelId}
                    opciones={niveles.map(n => ({ valor: n.id, etiqueta: n.nombre }))}
                    onCambio={elegirNivel}
                  />
                </Campo>

                <Campo id="campo-grado" etiqueta="Grado" error={errores.grado}>
                  <SelectMenu
                    icono={GraduationCap}
                    etiqueta="Grado"
                    valor={gradoId}
                    opciones={grados.map(g => ({ valor: g.id, etiqueta: g.nombre }))}
                    onCambio={setGradoId}
                  />
                </Campo>
              </div>

              <Campo
                etiqueta="Código"
                pista="Lo propone el servidor con la sigla del nombre y el grado; se puede cambiar."
              >
                <Entrada
                  icono={Hash}
                  value={codigo}
                  onChange={e => setCodigo(e.target.value)}
                  placeholder={propuesto || 'Se genera al crear el curso'}
                />
              </Campo>

              <p className="text-[11px] leading-4 text-on-surface-variant">
                El curso es del grado: el mismo se dicta en todas sus secciones, y cada una tiene
                su propio docente y su propia nómina.
              </p>
            </Seccion>

            {/* ── Dictado ── */}
            <Seccion id="dictado" titulo="Dictado" descripcion={SECCIONES_FORM[2].descripcion}>
              <Campo
                etiqueta="Horas semanales"
                pista="Es lo que el curso ocupa del plan; el horario concreto se arma en el aula."
              >
                <Entrada
                  icono={Clock}
                  type="number"
                  min={1}
                  max={40}
                  value={horas}
                  onChange={e => setHoras(Number(e.target.value))}
                />
              </Campo>

              <p className="text-[11px] leading-4 text-on-surface-variant">
                El curso nace sin docente y sin alumnos. Se pone a dictar desde la configuración
                del aula, que es donde se elige quién lo lleva en cada sección.
              </p>
            </Seccion>
          </div>

          <IndiceFormulario secciones={SECCIONES_FORM} activa={seccionActiva} />
        </div>
      </form>
    </AppShell>
  )
}
