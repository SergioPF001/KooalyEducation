import { useState } from 'react'
import { SelectorFecha } from '@kooaly/api'
import { X, BookOpen, Clock, Plus, Check, type LucideIcon } from 'lucide-react'
import SelectMenu from '../ui/SelectMenu'
import { panelAnimado, useModal } from '../ui/modal'
import {
  FIN_JORNADA,
  INICIO_JORNADA,
  coloresBloque,
  diasHorario,
  etiquetaHora,
  type Bloque,
  type ColorBloque,
  type TipoBloque,
} from '../../data/horario'
import { BOTON_PRIMARIO } from '../../components/ui/boton'

const nombresColor: Record<ColorBloque, string> = {
  blue: 'Azul',
  green: 'Verde',
  purple: 'Violeta',
  orange: 'Naranja',
  red: 'Rojo',
  cyan: 'Cian',
  yellow: 'Amarillo',
}

const tipos: { key: TipoBloque; label: string }[] = [
  { key: 'clase', label: 'Curso' },
  { key: 'receso', label: 'Receso' },
  { key: 'almuerzo', label: 'Almuerzo' },
]

/** Abreviaturas de los días, para los botones de selección. */
const abreviaturaDia = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie']

const aMinutos = (valor: string) => {
  const [hora, minuto] = valor.split(':').map(Number)
  return hora * 60 + minuto
}

const aValor = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`

type Props = {
  /** Cursos del aula, para el desplegable. */
  /* Las asignaciones del aula: un bloque de clase es de una de ellas, y de
     ahí sale también quién la dicta. */
  cursos: { id: string; curso: string; docente: string }[]
  /** Bloques ya ubicados; se usan para detectar cruces de horario. */
  bloques: Bloque[]
  /** Bloque que se está editando; sin él, el panel da de alta uno nuevo. */
  bloque?: Bloque | null
  onAgregar: (nuevos: Omit<Bloque, 'id'>[]) => void
  onEditar: (id: string, datos: Omit<Bloque, 'id'>) => void
  onCerrar: () => void
}

/**
 * Panel flotante del horario: da de alta un curso en los días elegidos —o un
 * receso/almuerzo que cruza la semana— y edita un bloque existente. Entra y
 * sale con una animación corta desde la esquina inferior derecha.
 */
export default function NuevoBloqueForm({
  cursos,
  bloques,
  bloque,
  onAgregar,
  onEditar,
  onCerrar,
}: Props) {
  const edicion = Boolean(bloque)
  const { shown, cerrar } = useModal(onCerrar)
  const [tipo, setTipo] = useState<TipoBloque>(bloque?.tipo ?? 'clase')
  const [curso, setCurso] = useState(
    bloque?.asignacionId ?? (cursos[0]?.id ?? '')
  )
  const [color, setColor] = useState<ColorBloque>(bloque?.color ?? 'blue')
  const [modalidad, setModalidad] = useState<'presencial' | 'virtual'>(
    bloque?.modalidad ?? 'presencial'
  )
  const [dias, setDias] = useState<number[]>(bloque?.dia != null ? [bloque.dia] : [0])
  const [inicio, setInicio] = useState(bloque ? aValor(bloque.inicio) : '15:20')
  const [fin, setFin] = useState(bloque ? aValor(bloque.fin) : '16:10')
  const [error, setError] = useState('')

  // Al editar, el bloque vive en un solo día: elegir otro lo mueve.
  const alternarDia = (dia: number) =>
    setDias(prev =>
      edicion ? [dia] : prev.includes(dia) ? prev.filter(d => d !== dia) : [...prev, dia]
    )

  const guardar = () => {
    const desde = aMinutos(inicio)
    const hasta = aMinutos(fin)

    if (tipo === 'clase' && !curso) return setError('Elegí el curso.')
    if (tipo === 'clase' && dias.length === 0) return setError('Elegí al menos un día.')
    if (hasta <= desde) return setError('La hora de fin debe ser posterior a la de inicio.')
    if (desde < INICIO_JORNADA || hasta > FIN_JORNADA) {
      return setError(
        `La jornada va de ${etiquetaHora(INICIO_JORNADA)} a ${etiquetaHora(FIN_JORNADA)}.`
      )
    }

    // Un bloque por día elegido; recesos y almuerzos cruzan la semana entera.
    const destino: (number | null)[] = tipo === 'clase' ? dias : [null]

    const cruce = destino.some(dia =>
      bloques.some(
        b =>
          b.id !== bloque?.id &&
          (b.dia === null || dia === null || b.dia === dia) &&
          desde < b.fin &&
          hasta > b.inicio
      )
    )
    if (cruce) return setError('Ese horario se cruza con otro bloque.')

    const elegida = cursos.find(c => c.id === curso)

    const datos = (dia: number | null): Omit<Bloque, 'id'> => ({
      titulo:
        tipo === 'clase'
          ? (elegida?.curso ?? '')
          : tipo === 'receso'
            ? 'Receso'
            : 'Almuerzo',
      // El docente sigue a la asignación: si se cambia de curso, cambia con él.
      docente: tipo === 'clase' ? elegida?.docente : undefined,
      asignacionId: tipo === 'clase' ? curso : null,
      dia,
      inicio: desde,
      fin: hasta,
      color: tipo === 'clase' ? color : undefined,
      tipo,
      modalidad: tipo === 'clase' ? modalidad : undefined,
    })

    if (bloque) onEditar(bloque.id, datos(destino[0]))
    else onAgregar(destino.map(datos))

    cerrar()
  }

  return (
    <div
      role="dialog"
      aria-label="Nuevo bloque de horario"
      className={`fixed bottom-24 right-4 z-50 w-[336px] max-w-[calc(100vw-2rem)] rounded-[20px] border border-outline-variant bg-surface p-5 sombra-modal md:bottom-6 md:right-6 ${panelAnimado(
        shown,
        'esquina'
      )}`}
    >
      <header className="flex items-center justify-between gap-3 pb-4">
        <h2 className="text-[15px] font-semibold text-on-surface">
          {edicion ? 'Editar bloque' : 'Nuevo bloque'}
        </h2>
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <X size={18} strokeWidth={1.75} />
        </button>
      </header>

      <div className="space-y-2.5">
        {/* Tipo de bloque */}
        <div className="flex items-center gap-0.5 rounded-full bg-surface-container p-0.5">
          {tipos.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTipo(key)
                setError('')
              }}
              aria-pressed={tipo === key}
              className={`h-8 flex-1 rounded-full text-xs font-medium transition-colors ${
                tipo === key
                  ? 'bg-surface text-on-surface shadow-[0_1px_3px_rgba(0,0,0,0.06)]'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tipo === 'clase' ? (
          <>
            {/* Curso */}
            <SelectMenu
              icono={BookOpen}
              etiqueta="Curso"
              valor={curso}
              onCambio={setCurso}
              opciones={cursos.map(c => ({ valor: c.id, etiqueta: c.curso }))}
            />

            <SelectMenu
              etiqueta="Modalidad"
              valor={modalidad}
              onCambio={valor => setModalidad(valor as 'presencial' | 'virtual')}
              opciones={[
                { valor: 'presencial', etiqueta: 'Presencial' },
                { valor: 'virtual', etiqueta: 'Virtual' },
              ]}
            />

            {/* Color del bloque */}
            <SelectMenu
              etiqueta="Color del bloque"
              valor={color}
              onCambio={v => setColor(v as ColorBloque)}
              opciones={(Object.keys(coloresBloque) as ColorBloque[]).map(c => ({
                valor: c,
                etiqueta: nombresColor[c],
                punto: coloresBloque[c].acento,
              }))}
            />

            {/* Días */}
            <div className="flex items-center gap-1.5 pt-0.5">
              {diasHorario.map((dia, i) => {
                const elegido = dias.includes(i)
                return (
                  <button
                    key={dia}
                    type="button"
                    onClick={() => alternarDia(i)}
                    aria-pressed={elegido}
                    aria-label={dia}
                    className={`h-8 flex-1 rounded-full border text-[11px] font-semibold transition-colors ${
                      elegido
                        ? 'border-primary bg-primary-container text-primary'
                        : 'border-outline-variant text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    {abreviaturaDia[i]}
                  </button>
                )
              })}
            </div>
          </>
        ) : (
          <p className="px-1 text-[11px] font-medium leading-4 text-on-surface-variant">
            {tipo === 'receso' ? 'El receso' : 'El almuerzo'} se aplica a los cinco días de la
            semana.
          </p>
        )}

        {/* Horario */}
        <div className="flex items-center gap-2.5">
          <Campo icono={Clock}>
            <SelectorFecha
              modo="hora"
              valor={inicio}
              onCambio={setInicio}
              etiqueta="Hora de inicio"
              min={aValor(INICIO_JORNADA)}
              max={aValor(FIN_JORNADA)}
              sinIcono
              className="flex h-full w-full min-w-0 items-center text-left text-xs font-medium tabular-nums outline-none"
            />
          </Campo>
          <Campo icono={Clock}>
            <SelectorFecha
              modo="hora"
              valor={fin}
              onCambio={setFin}
              etiqueta="Hora de fin"
              min={inicio || aValor(INICIO_JORNADA)}
              max={aValor(FIN_JORNADA)}
              sinIcono
              className="flex h-full w-full min-w-0 items-center text-left text-xs font-medium tabular-nums outline-none"
            />
          </Campo>
        </div>
      </div>

      {error && <p className="pt-3 text-[11px] font-medium text-error">{error}</p>}

      <button type="button" onClick={guardar} className={`${BOTON_PRIMARIO} mt-4 w-full`}>
        {edicion ? <Check size={15} strokeWidth={2.25} /> : <Plus size={15} strokeWidth={2.25} />}
        {edicion
          ? 'Guardar cambios'
          : tipo === 'clase'
            ? 'Añadir al horario'
            : `Añadir ${tipo === 'receso' ? 'receso' : 'almuerzo'}`}
      </button>
    </div>
  )
}

/** Campo del formulario: píldora con borde e icono a la izquierda. */
function Campo({ icono: Icono, children }: { icono: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="relative flex h-11 w-full items-center rounded-[7px] border border-outline-variant bg-surface px-4 transition-colors focus-within:border-primary">
      <Icono size={15} strokeWidth={1.75} className="mr-2.5 shrink-0 text-on-surface-variant" />
      {children}
    </div>
  )
}
