import { useMemo, useState } from 'react'
import {
  BadgePercent,
  CalendarRange,
  Check,
  Percent,
  Plus,
  Search,
  Tag,
  Trash2,
  UserRound,
  X,
  type LucideIcon,
  ChevronDown,
} from 'lucide-react'
import { mensajeAmable, SelectorMes, mesLegible, type BecaAsignada } from '@kooaly/api'
import SelectMenu from '../ui/SelectMenu'
import PillOpciones from '../ui/PillOpciones'
import { panelAnimado, useModal } from '../ui/modal'
import { soles } from '../../data/pensiones'
import {
  useAccionesBecas,
  useBecas,
  useCatalogoTesoreria,
  useReportePagos,
} from '../../datos'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Ventana flotante de becas, con dos trabajos en el mismo sitio:
   asignarle una beca a un alumno por un periodo, y dar de alta
   las becas que ofrece la institución con su descuento.

   Las dos escriben en el servidor. Asignar hace además algo que
   se ve: rehace los cargos de la vigencia que nadie pagó todavía,
   porque el cronograma del año se emite al matricular y sin eso
   una beca de agosto no descontaría nada hasta el año siguiente.
   ──────────────────────────────────────────────────────────── */

type Pestana = 'asignar' | 'crear'

const TRABAJOS: { id: Pestana; label: string }[] = [
  { id: 'asignar', label: 'Asignar a alumno' },
  { id: 'crear', label: 'Crear beca' },
]

/** El primer día del mes que escribió un `input type="month"`. */
const primerDia = (mes: string) => `${mes}-01`

/** Y el último: el día 0 del siguiente es el último del pedido. */
function ultimoDia(mes: string) {
  const [anio, numero] = mes.split('-').map(Number)
  const fin = new Date(anio, numero, 0)
  return `${fin.getFullYear()}-${String(fin.getMonth() + 1).padStart(2, '0')}-${String(
    fin.getDate()
  ).padStart(2, '0')}`
}

export default function NuevaBecaForm({
  asignada,
  onAsignada,
  onCerrar,
}: {
  /** Con una beca ya asignada, la ventana la edita en vez de asignar otra. */
  asignada?: BecaAsignada
  onAsignada: () => void
  onCerrar: () => void
}) {
  const { shown, cerrar } = useModal(onCerrar)
  const [pestana, setPestana] = useState<Pestana>('asignar')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Asignación
  const [busqueda, setBusqueda] = useState('')
  const [alumnoId, setAlumnoId] = useState<string | null>(null)
  const [becaId, setBecaId] = useState(asignada?.becaId ?? '')
  const [desde, setDesde] = useState(
    () => asignada?.desde.slice(0, 7) ?? new Date().toISOString().slice(0, 7)
  )
  const [hasta, setHasta] = useState(() =>
    asignada ? (asignada.hasta?.slice(0, 7) ?? '') : `${new Date().getFullYear()}-12`
  )

  // Alta de beca
  const [nombre, setNombre] = useState('')
  const [descuento, setDescuento] = useState('')

  const { alumnos } = useReportePagos()
  const { becas, recargar: recargarBecas } = useBecas()
  /* La pensión sale del concepto mensual del colegio, no de una tabla de
     precios escrita en el portal: con eso se estima lo que se exonera. */
  const { conceptos } = useCatalogoTesoreria()
  const acciones = useAccionesBecas()

  const pension = conceptos.find(c => c.periodicidad === 'mensual')?.montoBase ?? 0
  const elegido = alumnos.find(a => a.id === alumnoId) ?? null
  const beca = becas.find(b => b.id === becaId) ?? null

  /** Lo que se deja de cobrar al mes con esta beca sobre la pensión. */
  const exoneradoMensual = Math.round((pension * (beca?.descuentoPct ?? 0)) / 100)

  /** Hasta seis coincidencias: la lista vive dentro de la ventana. Un alumno
      retirado del aula figura en la cobranza por lo que debe, pero no se le
      becan cuotas que ya no va a generar. */
  const sugerencias = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto || elegido?.nombre.toLowerCase() === texto) return []
    return alumnos
      .filter(a => !a.retirada)
      .filter(a => a.nombre.toLowerCase().includes(texto) || a.aula.toLowerCase().includes(texto))
      .slice(0, 6)
  }, [alumnos, busqueda, elegido])

  /**
   * Guarda los cambios de una beca ya asignada. El servidor rehace las cuotas
   * sin cobrar de la vigencia anterior y de la nueva, y dice cuántas cambiaron.
   */
  async function guardarEdicion() {
    if (!asignada) return
    if (!becaId) return setError('Elegí la beca.')
    if (hasta && hasta < desde) return setError('El fin de la vigencia no puede ser anterior al inicio.')

    setGuardando(true)
    try {
      const hecho = await acciones.editar(asignada.id, {
        becaId,
        desde: primerDia(desde),
        ...(hasta ? { hasta: ultimoDia(hasta) } : {}),
        ...(asignada.resolucion ? { resolucion: asignada.resolucion } : {}),
      })
      setError('')
      setAviso(
        hecho.cargosAjustados > 0
          ? `Beca actualizada · ${hecho.cargosAjustados} cuota${
              hecho.cargosAjustados === 1 ? '' : 's'
            } recalculada${hecho.cargosAjustados === 1 ? '' : 's'}`
          : 'Beca actualizada. Ninguna cuota sin cobrar tuvo que cambiar.'
      )
      onAsignada()
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  async function asignar() {
    if (!elegido) return setError('Elegí al alumno de la lista.')
    if (!becaId) return setError('Elegí la beca que se le asigna.')
    if (hasta < desde) return setError('El fin de la vigencia no puede ser anterior al inicio.')

    setGuardando(true)
    try {
      const hecho = await acciones.asignar({
        matriculaId: elegido.matriculaId,
        becaId,
        desde: primerDia(desde),
        hasta: ultimoDia(hasta),
      })

      /* Se dice cuántos cargos se rehicieron: es el efecto que la familia va a
         ver en su estado de cuenta, y si son cero conviene saberlo —significa
         que todo lo de esa vigencia ya estaba cobrado—. */
      setAviso(
        hecho.cargosAjustados > 0
          ? `Beca asignada · ${hecho.cargosAjustados} cuota${
              hecho.cargosAjustados === 1 ? '' : 's'
            } recalculada${hecho.cargosAjustados === 1 ? '' : 's'}`
          : 'Beca asignada. No había cuotas sin cobrar en esa vigencia, así que ninguna cambió.'
      )
      onAsignada()
      recargarBecas()
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  async function crearBeca() {
    const porcentaje = Number(descuento)
    if (!nombre.trim()) return setError('Poné el nombre de la beca.')
    if (!Number.isFinite(porcentaje) || porcentaje <= 0 || porcentaje > 100) {
      return setError('El descuento va de 1 a 100.')
    }

    setGuardando(true)
    try {
      const creada = await acciones.crear({
        nombre: nombre.trim(),
        descuentoPct: porcentaje,
      })
      recargarBecas()
      setBecaId(creada.id)
      setNombre('')
      setDescuento('')
      setError('')
      setAviso('Beca creada. Ya se puede asignar.')
      setPestana('asignar')
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-label={asignada ? 'Editar beca' : 'Becas y descuentos'}
      className={`fixed bottom-24 right-4 z-50 w-[380px] max-w-[calc(100vw-2rem)] rounded-[20px] border border-outline-variant bg-surface p-5 sombra-modal md:bottom-6 md:right-6 ${panelAnimado(
        shown,
        'esquina'
      )}`}
    >
      <header className="flex items-center justify-between gap-3 pb-4">
        <h2 className="text-[15px] font-semibold text-on-surface">
          {asignada ? 'Editar beca' : 'Becas y descuentos'}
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

      {/* Los dos trabajos de la ventana, en la píldora animada del portal.
          Al editar hay uno solo. */}
      <div className={asignada ? 'hidden' : 'mb-2.5'}>
        <PillOpciones
          etiqueta="Qué se va a hacer"
          className="w-full"
          opciones={TRABAJOS}
          valor={pestana}
          onCambio={valor => {
            setPestana(valor)
            setError('')
            setAviso('')
          }}
        />
      </div>

      {pestana === 'asignar' ? (
        <div className="space-y-2.5">
          {/* Al editar, el alumno es el de la beca: cambiarlo es quitársela a
              uno y asignársela a otro. */}
          {asignada ? (
            <Campo icono={UserRound}>
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-on-surface">
                {asignada.alumno}
                <span className="text-on-surface-variant"> · {asignada.aula}</span>
              </span>
            </Campo>
          ) : (
          /* Buscador de alumno con sus coincidencias debajo */
          <div className="relative">
            <Campo icono={Search}>
              <input
                value={elegido ? elegido.nombre : busqueda}
                onChange={e => {
                  setBusqueda(e.target.value)
                  setAlumnoId(null)
                  setError('')
                }}
                placeholder="Buscar alumno por nombre o aula"
                aria-label="Buscar alumno"
                className="h-full w-full bg-transparent text-xs font-medium text-on-surface outline-none placeholder:text-on-surface-variant"
              />
            </Campo>

            {sugerencias.length > 0 && (
              <ul role="listbox" aria-label="Alumnos encontrados" className="absolute z-10 mt-1 max-h-[168px] w-full overflow-y-auto rounded-[16px] border border-outline-variant bg-surface p-1 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.3)]">
                {sugerencias.map(alumno => (
                  <li key={alumno.id} role="none">
                    <button
                      type="button"
                      role="option"
                      aria-selected={alumno.id === alumnoId}
                      onClick={() => {
                        setAlumnoId(alumno.id)
                        setBusqueda(alumno.nombre)
                      }}
                      className="flex w-full flex-col items-start rounded-[12px] px-3 py-2 text-left transition-colors hover:bg-surface-container"
                    >
                      <span className="truncate text-xs font-medium text-on-surface">
                        {alumno.nombre}
                      </span>
                      <span className="truncate text-[11px] font-medium text-on-surface-variant">
                        {alumno.aula} · {alumno.nivel}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          )}

          <SelectMenu
            icono={BadgePercent}
            etiqueta="Beca"
            valor={becaId}
            onCambio={valor => {
              setBecaId(valor)
              setError('')
            }}
            opciones={
              becas.length > 0
                ? becas.map(b => ({
                    valor: b.id,
                    etiqueta: `${b.nombre} · ${b.descuentoPct}%`,
                  }))
                : [{ valor: '', etiqueta: 'Todavía no hay becas creadas' }]
            }
          />

          {/* Tiempo de la beca: uno debajo del otro, porque el mes escrito
              en largo —«Diciembre de 2026»— no entra de a dos en la fila. */}
          <p className="px-1 pt-0.5 text-[11px] font-semibold text-on-surface-variant">Vigencia</p>

          <Campo icono={CalendarRange}>
            <span className="mr-2 shrink-0 text-[11px] font-medium text-on-surface-variant">
              Desde
            </span>
            <SelectorMes
              etiqueta="Vigente desde"
              valor={desde}
              onCambio={v => {
                setDesde(v)
                setError('')
              }}
              className="flex h-full w-full min-w-0 items-center gap-2 bg-transparent text-left text-xs font-medium tabular-nums text-on-surface outline-none"
              contenidoBoton={
                <>
                  <span className={`min-w-0 flex-1 truncate ${desde ? '' : 'text-on-surface-variant'}`}>
                    {desde ? mesLegible(desde) : 'Elegí un mes'}
                  </span>
                  <ChevronDown size={14} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
                </>
              }
            />
          </Campo>

          <Campo icono={CalendarRange}>
            <span className="mr-2 shrink-0 text-[11px] font-medium text-on-surface-variant">
              Hasta
            </span>
            <SelectorMes
              etiqueta="Vigente hasta"
              valor={hasta}
              onCambio={v => {
                setHasta(v)
                setError('')
              }}
              className="flex h-full w-full min-w-0 items-center gap-2 bg-transparent text-left text-xs font-medium tabular-nums text-on-surface outline-none"
              contenidoBoton={
                <>
                  <span className={`min-w-0 flex-1 truncate ${hasta ? '' : 'text-on-surface-variant'}`}>
                    {hasta ? mesLegible(hasta) : 'Elegí un mes'}
                  </span>
                  <ChevronDown size={14} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
                </>
              }
            />
          </Campo>

          {(elegido || asignada) && beca && (
            <p className="px-1 text-[11px] font-medium leading-4 text-on-surface-variant">
              Se le deja de cobrar{' '}
              <span className="font-semibold text-on-surface">{soles(exoneradoMensual)}</span> por
              mes sobre la pensión de {soles(pension)}.{' '}
              {asignada
                ? 'Se rehacen las cuotas sin cobrar de la vigencia anterior y de la nueva: las que quedan fuera vuelven a su importe completo.'
                : 'Se recalculan las cuotas de la vigencia que todavía no se cobraron.'}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <Campo icono={Tag}>
            <input
              value={nombre}
              onChange={e => {
                setNombre(e.target.value)
                setError('')
              }}
              placeholder="Nombre de la beca"
              aria-label="Nombre de la beca"
              className="h-full w-full bg-transparent text-xs font-medium text-on-surface outline-none placeholder:text-on-surface-variant"
            />
          </Campo>

          <Campo icono={Percent}>
            <input
              value={descuento}
              onChange={e => {
                setDescuento(e.target.value.replace(/[^\d]/g, ''))
                setError('')
              }}
              inputMode="numeric"
              placeholder="Descuento sobre la pensión"
              aria-label="Descuento de la beca"
              className="h-full w-full bg-transparent text-xs font-medium tabular-nums text-on-surface outline-none placeholder:text-on-surface-variant"
            />
            <span className="ml-1 text-xs font-medium text-on-surface-variant">%</span>
          </Campo>

          <p className="px-1 text-[11px] font-medium leading-4 text-on-surface-variant">
            La beca queda disponible para asignarla a cualquier alumno.
          </p>
        </div>
      )}

      {error && <p className="pt-3 text-[11px] font-medium text-error">{error}</p>}
      {!error && aviso && (
        <p className="pt-3 text-[11px] font-medium text-tertiary">{aviso}</p>
      )}

      <button
        type="button"
        onClick={() =>
          void (asignada ? guardarEdicion() : pestana === 'asignar' ? asignar() : crearBeca())
        }
        disabled={guardando}
        className={`${BOTON_PRIMARIO} mt-4 w-full`}
      >
        {pestana === 'asignar' ? (
          <Check size={15} strokeWidth={2.25} />
        ) : (
          <Plus size={15} strokeWidth={2.25} />
        )}
        {guardando
          ? 'Guardando…'
          : asignada
            ? 'Guardar cambios'
            : pestana === 'asignar'
              ? 'Asignar beca'
              : 'Crear beca'}
      </button>
    </div>
  )
}

/**
 * Confirmación para quitarle la beca a un alumno.
 *
 * Dice qué pasa con las cuotas, que es lo que la familia va a notar: las que
 * vienen vuelven a su importe y lo de los meses pasados se conserva. Una beca
 * que todavía no empezaba se borra sin más.
 */
export function QuitarBeca({
  asignada,
  onQuitada,
  onCerrar,
}: {
  asignada: BecaAsignada
  onQuitada: () => void
  onCerrar: () => void
}) {
  const { shown, cerrar } = useModal(onCerrar)
  const acciones = useAccionesBecas()
  const [error, setError] = useState('')
  const [quitando, setQuitando] = useState(false)
  /* La fecha de inicio llega como `AAAA-MM-DD`: se compara como texto con la
     de hoy en el mismo formato, sin pasar por zonas horarias. */
  const [hoy] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })
  const sinEmpezar = asignada.desde >= hoy

  async function quitar() {
    setQuitando(true)
    try {
      await acciones.quitar(asignada.id)
      onQuitada()
      cerrar()
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setQuitando(false)
    }
  }

  return (
    <div
      role="alertdialog"
      aria-label={`Quitarle la beca a ${asignada.alumno}`}
      className={`fixed bottom-24 right-4 z-50 w-[380px] max-w-[calc(100vw-2rem)] rounded-[20px] border border-outline-variant bg-surface p-5 sombra-modal md:bottom-6 md:right-6 ${panelAnimado(
        shown,
        'esquina'
      )}`}
    >
      <header className="flex items-center justify-between gap-3 pb-4">
        <h2 className="min-w-0 truncate text-[15px] font-semibold text-on-surface">
          ¿Quitarle la beca a {asignada.alumno}?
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

      <p className="text-[11px] font-medium leading-4 text-on-surface-variant">
        {sinEmpezar
          ? `La beca ${asignada.beca} (${asignada.descuentoPct}%) todavía no empezó: se borra y sus cuotas vuelven a su importe completo.`
          : `La beca ${asignada.beca} (${asignada.descuentoPct}%) deja de aplicarse desde hoy. Las cuotas que vienen y no se cobraron vuelven a su importe completo; los meses que ya pasaron conservan lo exonerado.`}
      </p>

      {error && <p className="pt-3 text-[11px] font-medium text-error">{error}</p>}

      <div className="mt-4 flex gap-2">
        <button type="button" onClick={cerrar} className={`${BOTON_SECUNDARIO} flex-1`}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => void quitar()}
          disabled={quitando}
          className={`${BOTON_PRIMARIO} flex-1`}
        >
          <Trash2 size={14} strokeWidth={2} />
          {quitando ? 'Quitando…' : 'Quitar beca'}
        </button>
      </div>
    </div>
  )
}

/** Campo del formulario: píldora con borde e icono a la izquierda. */
function Campo({ icono: Icono, children }: { icono: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="relative flex h-11 w-full min-w-0 items-center rounded-[7px] border border-outline-variant bg-surface px-4 transition-colors focus-within:border-primary">
      <Icono size={15} strokeWidth={1.75} className="mr-2.5 shrink-0 text-on-surface-variant" />
      {children}
    </div>
  )
}
