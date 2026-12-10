import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Download } from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import CobroFormulario from '../../components/pagos/CobroFormulario'
import CobroCargo from '../../components/pagos/CobroCargo'
import CobroResumen from '../../components/pagos/CobroResumen'
import EditarCargoForm from '../../components/pagos/EditarCargoForm'
import { type AlumnoReporte, type Cargo } from '../../data/reportes'
import { api, mensajeAmable, useAhora, TITULO_PAGINA } from '@kooaly/api'
import { useAccionesPagos, useCatalogoTesoreria, usePagosDeAlumno } from '../../datos'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Alta de un pago: se elige al alumno, se marcan las cuotas y
   los conceptos que trae, y el resumen de la derecha se arma
   solo. Es la puerta para los pagos que llegan en efectivo a
   secretaría y no entran por los canales digitales.
   ──────────────────────────────────────────────────────────── */

const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic']

/** «2026-08-14» → «14 ago 2026»: el resto del portal escribe así las fechas. */
function fechaTexto(valor: string) {
  const [anio, mes, dia] = valor.split('-')
  return `${dia} ${MES3[Number(mes) - 1] ?? ''} ${anio}`
}

/**
 * La llave se crea en el navegador, pero no se presupone `randomUUID`: algunos
 * navegadores solo exponen esa API en HTTPS. `getRandomValues` sigue siendo
 * criptográficamente seguro y nos permite mantener la garantía de no cobrar
 * dos veces incluso en una red interna.
 */
function nuevaLlaveIdempotencia(): string {
  const aleatorio = globalThis.crypto
  if (typeof aleatorio?.randomUUID === 'function') return aleatorio.randomUUID()
  if (typeof aleatorio?.getRandomValues !== 'function') {
    throw new Error('No se pudo preparar el cobro de forma segura. Actualizá tu navegador e intentá de nuevo.')
  }

  const bytes = aleatorio.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hexadecimal = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hexadecimal.slice(0, 8)}-${hexadecimal.slice(8, 12)}-${hexadecimal.slice(12, 16)}-${hexadecimal.slice(16, 20)}-${hexadecimal.slice(20)}`
}

function mensajeDeRegistro(problema: unknown): string {
  const mensaje = mensajeAmable(problema)
  return mensaje === 'Ocurrió un error inesperado' && problema instanceof Error
    ? problema.message
    : mensaje
}

export default function RegistrarPagoPage() {
  const ahora = useAhora()

  const [alumno, setAlumno] = useState<AlumnoReporte | null>(null)
  const [seleccion, setSeleccion] = useState<Set<string>>(() => new Set())
  /* Hoy, y editable hacia atras: una transferencia de ayer se registra hoy.
     El servidor rechaza cualquier fecha futura. */
  const [fecha, setFecha] = useState(() => ahora.toISOString().slice(0, 10))
  const { medios } = useCatalogoTesoreria()
  const { registrar: registrarEnServidor } = useAccionesPagos()
  const [medioId, setMedioId] = useState('')
  const [fallo, setFallo] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  /* Sobrevive a un fallo de red para que repetir el mismo cobro no duplique
     dinero; se renueva únicamente después de confirmar la operación. */
  const idempotencia = useRef<string | null>(null)
  /** El cargo que se está corrigiendo, si hay uno abierto en la ventana. */
  const [editando, setEditando] = useState<Cargo | null>(null)
  /** Lo que devolvio el cobro: su boleta, para dictarla en el acto. */
  const [registrado, setRegistrado] = useState<{
    codigo: string | null
    comprobanteId: string | null
    alumnoId: string
  } | null>(null)
  /* Lo que se le puede cobrar al alumno se guarda en el estado: cargarle algo
     nuevo muta su historial, y de la lista hay que volver a pedirla. */
  /* Los cargos impagos del alumno; salen de su estado de cuenta. */
  const { cuotas, recargar: recargarCuotas } = usePagosDeAlumno(alumno?.matriculaId)
  const cargos: Cargo[] = cuotas
    .filter(c => c.estado !== 'Pagado')
    .map(c => ({
      id: c.id,
      concepto: c.concepto,
      detalle: c.periodo,
      vence: c.vence,
      monto: c.monto,
      tipo: c.estado === 'Pendiente' ? ('Pendiente' as const) : ('Próximo' as const),
      montoBruto: c.montoBruto,
      descuento: c.descuento,
      pagado: c.pagado,
      venceDia: c.venceDia,
    }))

  const elegidos = cargos.filter(c => seleccion.has(c.id))

  /* El total es lo que se marcó y nada más: es exactamente el importe que
     viaja al servidor. */
  const total = elegidos.reduce((suma, c) => suma + c.monto, 0)

  /** El medio elegido, o el primero que tenga configurado el colegio. */
  const medio = medios.find(m => m.id === medioId) ?? medios[0]

  /** Cambiar de alumno vacía lo marcado: los cargos son otros. */
  function elegirAlumno(nuevo: AlumnoReporte | null) {
    setAlumno(nuevo)
    setSeleccion(new Set())
    setFallo(null)
    setRegistrado(null)
  }

  function alternar(id: string) {
    setSeleccion(previa => {
      const copia = new Set(previa)
      if (copia.has(id)) copia.delete(id)
      else copia.add(id)
      return copia
    })
  }

  /**
   * Registra el cobro y deja al admin en el historial del alumno.
   *
   * Lo marcado define el importe, no a qué cargos se aplica: el servidor los
   * salda del más antiguo al más nuevo dentro de la misma transacción. Es lo
   * correcto en una caja escolar —impide pagar octubre dejando marzo vencido—
   * y evita que dos cajeros apliquen sobre el mismo saldo a la vez.
   */
  async function registrar() {
    if (guardando || !alumno || elegidos.length === 0) return
    if (!medio) return setFallo('No hay medios de pago configurados.')
    if (!Number.isFinite(total) || total <= 0) {
      return setFallo('El monto del pago no es válido. Volvé a seleccionar los cargos.')
    }

    setGuardando(true)
    try {
      idempotencia.current ??= nuevaLlaveIdempotencia()
      const cobro = await registrarEnServidor({
        matriculaId: alumno.matriculaId,
        monto: total,
        medioPagoId: medio.id,
        /* La fecha va como instante del mediodia: con la medianoche local, un
           cobro de hoy puede caer ayer en UTC y contarse en el mes anterior. */
        pagadoEn: new Date(`${fecha}T12:00:00`).toISOString(),
        idempotencyKey: idempotencia.current,
      })
      if (!cobro?.id) {
        throw new Error('El pago fue recibido, pero no se pudo confirmar su registro. Reintentá con el mismo cobro.')
      }

      recargarCuotas()
      setSeleccion(new Set())
      setFallo(null)
      /* No se navega solo: todo cobro emite boleta, y caja tiene que poder
         leerle el numero a la familia antes de irse de la pantalla. */
      setRegistrado({
        codigo: cobro.comprobante?.codigo ?? null,
        comprobanteId: cobro.comprobante?.id ?? null,
        alumnoId: alumno.id,
      })
      idempotencia.current = null
    } catch (problema: unknown) {
      setFallo(mensajeDeRegistro(problema))
    } finally {
      setGuardando(false)
    }
  }

  const listo = Boolean(alumno) && elegidos.length > 0

  async function descargarComprobante() {
    if (!registrado?.comprobanteId) return
    try {
      const archivo = await api.descargarComprobante(registrado.comprobanteId)
      const url = URL.createObjectURL(archivo)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `${registrado.codigo ?? 'boleta'}.pdf`
      document.body.appendChild(enlace)
      enlace.click()
      enlace.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (problema) {
      setFallo(mensajeDeRegistro(problema))
    }
  }

  return (
    <AppShell title="Pagos / Registrar pago">
      <div className="flex flex-col gap-4">
        {fallo && (
          <p
            role="alert"
            className="rounded-[7px] border border-outline-variant bg-error-container px-4 py-3 text-sm text-error"
          >
            {fallo}
          </p>
        )}

        {registrado && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[7px] border border-outline-variant bg-tertiary-container px-4 py-3">
            <p className="text-sm font-medium text-on-tertiary-container">
              Pago registrado
              {registrado.codigo ? ` · boleta ${registrado.codigo}` : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {registrado.comprobanteId && (
                <button type="button" onClick={() => void descargarComprobante()} className={BOTON_SECUNDARIO}>
                  <Download size={15} strokeWidth={1.75} />
                  Descargar boleta PDF
                </button>
              )}
              <Link
                to={`/reportes/${registrado.alumnoId}?vista=historial`}
                className={BOTON_SECUNDARIO}
              >
                Ver el historial del alumno
              </Link>
            </div>
          </div>
        )}

        {/* Encabezado: de vuelta a Pagos, número de recibo y la acción */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <header className="flex min-w-0 items-start gap-3">
            <Link
              to="/pagos"
              aria-label="Volver a Pagos"
              className="mt-1 shrink-0 text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ArrowLeft size={20} strokeWidth={1.75} />
            </Link>

            <div className="min-w-0">
              {/* Sin numero de recibo en el titulo: el que habia se inventaba
                  al abrir la pagina y no era el del comprobante. El de verdad lo
                  da el servidor al cobrar, y aparece arriba. */}
              <h1 className={TITULO_PAGINA}>
                Registrar pago
              </h1>

              <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
                Elegí al alumno, marcá lo que está pagando y queda registrado en su reporte.
              </p>
            </div>
          </header>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/pagos" className={BOTON_SECUNDARIO}>
              Cancelar
            </Link>

            <button
              type="button"
              onClick={() => void registrar()}
              disabled={!listo || guardando}
              className={BOTON_PRIMARIO}
            >
              <Check size={14} strokeWidth={2.25} />
              {guardando ? 'Registrando…' : 'Registrar pago'}
            </button>
          </div>
        </div>

        <div className="h-px bg-outline-variant" />

        {/* Comprobante y alta de cargos a la izquierda, resumen al costado */}
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[1fr_300px]">
          <div className="flex min-w-0 flex-col gap-4">
            <CobroFormulario
              alumno={alumno}
              onElegirAlumno={elegirAlumno}
              cargos={cargos}
              seleccion={seleccion}
              onAlternar={alternar}
              fecha={fecha}
              onFecha={setFecha}
              medios={medios}
              medioId={medio?.id ?? ''}
              onMedio={setMedioId}
              onEditar={setEditando}
              total={total}
            />

            <CobroCargo alumno={alumno} onAsignado={recargarCuotas} />
          </div>

          <CobroResumen
            alumno={alumno}
            elegidos={elegidos}
            total={total}
            fechaTexto={fechaTexto(fecha)}
            medio={medio?.nombre ?? 'Sin medio'}
            comprobante="Boleta automática"
          />
        </div>
      </div>

      {editando && (
        <EditarCargoForm
          cargo={editando}
          onGuardado={() => {
            /* Si estaba marcado, su importe cambió: se desmarca para que el
               total no se arme con la cifra vieja. */
            setSeleccion(previa => {
              const copia = new Set(previa)
              copia.delete(editando.id)
              return copia
            })
            recargarCuotas()
          }}
          onCerrar={() => setEditando(null)}
        />
      )}
    </AppShell>
  )
}
