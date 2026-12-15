import { useState } from 'react'
import { CalendarDays, CircleCheck, Coins, Plus, Tag, Users } from 'lucide-react'
import SelectMenu from '../ui/SelectMenu'
import PillOpciones from '../ui/PillOpciones'
import { mensajeAmable, SelectorFecha } from '@kooaly/api'
import { useAccionesPagos, useCatalogoTesoreria } from '../../datos'
import { soles, type AlumnoReporte } from '../../data/reportes'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Alta de un cargo en la cuenta del alumno: cualquier concepto,
   su importe y hasta cuándo tiene plazo. Queda pendiente de
   pago, así que entra en su reporte y también arriba, entre lo
   que se le puede cobrar en el momento.

   También se le puede cargar a todo el colegio de una vez —la
   pensión del mes, la cuota de un evento—: el servidor lo pone
   en cada matrícula activa del año, con la beca de cada uno, y
   se salta a quien ya lo tenía.
   ──────────────────────────────────────────────────────────── */

/** Concepto suelto elegido del catálogo, o uno escrito a mano. */
const OTRO = 'otro'

/** A quién va el cargo: al alumno elegido arriba o a todos los matriculados. */
const DESTINOS = [
  { id: 'alumno', label: 'Este alumno' },
  { id: 'todos', label: 'Todos los alumnos' },
] as const

type Destino = (typeof DESTINOS)[number]['id']

/**
 * El plazo que se propone: fin de mes o, si quedan menos de cinco días, fin
 * del siguiente. Era una fecha fija del calendario, que una vez pasada hacía
 * nacer vencido cada cargo en el que nadie la cambiara.
 */
function plazoSugerido(hoy = new Date()): string {
  const finDe = (mes: number) => new Date(hoy.getFullYear(), hoy.getMonth() + mes + 1, 0)
  const fin = finDe(0).getDate() - hoy.getDate() < 5 ? finDe(1) : finDe(0)
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${fin.getFullYear()}-${dos(fin.getMonth() + 1)}-${dos(fin.getDate())}`
}

export default function CobroCargo({
  alumno,
  onAsignado,
}: {
  alumno: AlumnoReporte | null
  /** Avisa que el historial del alumno cambió, para rearmar sus cargos. */
  onAsignado: () => void
}) {
  const { conceptos: catalogo } = useCatalogoTesoreria()
  const { asignarCargo, asignarCargoATodos } = useAccionesPagos()

  const [destino, setDestino] = useState<Destino>('alumno')
  /** Cargar a todo el colegio pide una segunda confirmación. */
  const [confirmando, setConfirmando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [origen, setOrigen] = useState(OTRO)
  const [concepto, setConcepto] = useState('')
  const [monto, setMonto] = useState('')
  const [vence, setVence] = useState(() => plazoSugerido())
  const [error, setError] = useState('')
  const [hecho, setHecho] = useState('')

  /** Elegir del catálogo trae el nombre y el importe ya cargados. */
  function elegirOrigen(valor: string) {
    setOrigen(valor)
    setError('')
    setHecho('')
    setConfirmando(false)

    const base = catalogo.find(c => c.nombre === valor)
    if (!base) return
    setConcepto(base.nombre)
    setMonto(String(base.montoBase))
  }

  async function asignar() {
    if (guardando) return
    const aTodos = destino === 'todos'
    if (!aTodos && !alumno) return
    const importe = Number(monto)

    const nombre = concepto.replace(/\s+/g, ' ').trim()
    if (!nombre) return setError('Poné el concepto del cargo.')
    if (nombre.length < 2 || nombre.length > 120)
      return setError('El concepto debe tener entre 2 y 120 caracteres.')
    if (!Number.isFinite(importe) || importe <= 0)
      return setError('El importe tiene que ser mayor a cero.')
    if (!vence) return setError('Elegí la fecha límite de pago.')

    const elegido = origen === OTRO ? undefined : catalogo.find(c => c.nombre === origen)
    if (origen !== OTRO && !elegido)
      return setError('Volvé a elegir el concepto del catálogo.')
    // El servidor resuelve el nombre manual y guarda concepto y cargo juntos.
    const referencia = elegido ? { conceptoId: elegido.id } : { conceptoManual: nombre }

    /* Antes de tocar la cuenta de todo el colegio, se pide confirmar. */
    if (aTodos && !confirmando) return setConfirmando(true)

    setGuardando(true)
    try {
      if (aTodos) {
        const { asignados, omitidos } = await asignarCargoATodos({
          ...referencia,
          monto: importe,
          venceEn: vence,
        })
        setHecho(
          `${nombre} · ${soles(importe)} quedó pendiente para ${asignados} ${
            asignados === 1 ? 'alumno' : 'alumnos'
          }${omitidos > 0 ? `; ${omitidos} ya lo ${omitidos === 1 ? 'tenía' : 'tenían'}` : ''}.`
        )
      } else if (alumno) {
        await asignarCargo({
          matriculaId: alumno.matriculaId,
          ...referencia,
          monto: importe,
          venceEn: vence,
        })
        setHecho(
          `${nombre} · ${soles(importe)} quedó pendiente en la cuenta de ${alumno.nombre}.`
        )
      }
    } catch (problema: unknown) {
      setConfirmando(false)
      return setError(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }

    onAsignado()
    setConfirmando(false)
    setError('')
    setConcepto('')
    setMonto('')
    setOrigen(OTRO)
  }

  return (
    <section className="min-w-0 rounded-[14px] bg-surface p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold leading-5 text-on-surface">Asignar un cargo</h2>
          <p className="mt-0.5 text-[11px] font-medium text-on-surface-variant">
            {destino === 'todos'
              ? 'Se carga a cada alumno matriculado del año, con su beca, y queda pendiente hasta que lo pague.'
              : alumno
                ? `Se carga a la cuenta de ${alumno.nombre} y queda pendiente hasta que lo pague.`
                : 'Elegí al alumno arriba para cargarle un concepto a su cuenta.'}
          </p>
        </div>

        <PillOpciones
          opciones={DESTINOS}
          valor={destino}
          onCambio={valor => {
            setDestino(valor)
            setConfirmando(false)
            setError('')
            setHecho('')
          }}
          etiqueta="A quién se le carga"
          className="w-full min-w-[240px] max-w-[300px]"
        />
      </header>

      <div className="my-4 h-px bg-outline-variant" />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0">
          <Rotulo>Traer del catálogo</Rotulo>
          <SelectMenu
            etiqueta="Concepto del catálogo"
            valor={origen}
            onCambio={elegirOrigen}
            opciones={[
              { valor: OTRO, etiqueta: 'Escribirlo a mano' },
              ...catalogo.map(c => ({
                valor: c.nombre,
                etiqueta: `${c.nombre} · ${soles(c.montoBase)}`,
              })),
            ]}
          />
        </div>

        <div className="min-w-0">
          <Rotulo>Concepto</Rotulo>
          <Campo>
            <Tag size={15} strokeWidth={1.75} className="mr-2.5 shrink-0 text-on-surface-variant" />
            <input
              value={concepto}
              onChange={e => {
                setConcepto(e.target.value)
                setOrigen(OTRO)
                setError('')
                setConfirmando(false)
              }}
              placeholder="Ej. Excursión al museo"
              aria-label="Concepto del cargo"
              className="h-full w-full min-w-0 bg-transparent text-xs font-medium text-on-surface outline-none placeholder:text-on-surface-variant"
            />
          </Campo>
        </div>

        <div className="min-w-0">
          <Rotulo>Importe</Rotulo>
          <Campo>
            <Coins
              size={15}
              strokeWidth={1.75}
              className="mr-2.5 shrink-0 text-on-surface-variant"
            />
            <span className="mr-1 shrink-0 text-xs font-medium text-on-surface-variant">S/</span>
            <input
              value={monto}
              onChange={e => {
                setMonto(e.target.value.replace(/[^\d.]/g, ''))
                setError('')
                setConfirmando(false)
              }}
              inputMode="decimal"
              placeholder="0.00"
              aria-label="Importe del cargo"
              className="h-full w-full min-w-0 bg-transparent text-xs font-medium tabular-nums text-on-surface outline-none placeholder:text-on-surface-variant"
            />
          </Campo>
        </div>

        <div className="min-w-0">
          <Rotulo>Fecha límite</Rotulo>
          <Campo>
            <CalendarDays
              size={15}
              strokeWidth={1.75}
              className="mr-2.5 shrink-0 text-on-surface-variant"
            />
            <SelectorFecha
              modo="fecha"
              valor={vence}
              onCambio={valor => {
                setVence(valor)
                setError('')
                setConfirmando(false)
              }}
              etiqueta="Fecha límite de pago"
              placeholder="Fecha límite"
              sinIcono
              className="flex h-full w-full min-w-0 items-center text-left text-xs font-medium tabular-nums outline-none"
            />
          </Campo>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-[11px] font-medium">
          {error ? (
            <span className="text-error">{error}</span>
          ) : confirmando ? (
            <span className="flex items-center gap-1.5 text-on-surface">
              <Users size={13} strokeWidth={2} className="shrink-0" />
              Se le cargará {concepto.trim()} · {soles(Number(monto))} a todos los alumnos
              matriculados. ¿Confirmás?
            </span>
          ) : hecho ? (
            <span className="flex items-center gap-1.5 text-tertiary">
              <CircleCheck size={13} strokeWidth={2} className="shrink-0" />
              {hecho}
            </span>
          ) : (
            <span className="text-on-surface-variant">
              {destino === 'todos'
                ? 'Quien ya tenga ese cargo —la pensión de ese mes, por ejemplo— no se le vuelve a cargar.'
                : 'El cargo aparece de inmediato en el detalle de arriba y en el reporte del alumno.'}
            </span>
          )}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {confirmando && (
            <button
              type="button"
              onClick={() => setConfirmando(false)}
              disabled={guardando}
              className={BOTON_SECUNDARIO}
            >
              Cancelar
            </button>
          )}
          <button
            type="button"
            onClick={() => void asignar()}
            disabled={guardando || (destino === 'alumno' && !alumno)}
            className={confirmando ? BOTON_PRIMARIO : BOTON_SECUNDARIO}
          >
            {destino === 'todos' ? (
              <Users size={14} strokeWidth={2} />
            ) : (
              <Plus size={14} strokeWidth={2.25} />
            )}
            {guardando
              ? 'Cargando…'
              : confirmando
                ? 'Sí, cargar a todos'
                : destino === 'todos'
                  ? 'Cargar a todos'
                  : 'Dejar pendiente'}
          </button>
        </div>
      </div>
    </section>
  )
}

/** Rótulo del campo, arriba de la píldora. */
function Rotulo({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 text-[11px] font-semibold text-on-surface-variant">{children}</p>
}

/** Campo del formulario: píldora con borde. */
function Campo({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-11 w-full min-w-0 items-center rounded-[7px] border border-outline-variant bg-surface px-4 transition-colors focus-within:border-primary">
      {children}
    </div>
  )
}
