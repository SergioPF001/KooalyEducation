import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, Lock } from 'lucide-react'
import { api, ErrorApi, mensajeAmable } from '../lib/api'
import { soles } from '../lib/formato'
import { LANDING } from '../lib/landing'
import { useSesion } from '../lib/sesion'
import { useDatos } from '../lib/usarDatos'
import { Aviso, Boton, Campo, Cargando, Selector, unir } from '../components/ui'
import { PagoPanel } from '../components/PagoDialogo'

interface PlanEnLinea {
  clave: 'mensual' | 'anual'
  nombre: string
  monto: number
  periodo: string
  cubre: string
}
interface Compra {
  suscripcionId: string
  cobro: { id: string; monto: number; concepto: string }
}

const VACIO = { nombre: '', email: '', telefono: '', institucion: '', tipo: 'colegio', conRuc: false, ruc: '', razonSocial: '', direccion: '' }
type Datos = typeof VACIO

/* Si tiene que ir a ingresar y volver, no escribe todo otra vez. La contraseña
   nunca se guarda. */
const BORRADOR = 'kooaly:checkout'
/** El carrito de la landing, que comparte dominio. */
const CARRITO = 'kooaly:carrito'
const recordado = (): Datos => {
  try {
    return { ...VACIO, ...(JSON.parse(sessionStorage.getItem(BORRADOR) ?? '{}') as Partial<Datos>) }
  } catch {
    return VACIO
  }
}

const ENLACE = 'font-semibold text-on-surface underline decoration-on-surface/30 underline-offset-2 hover:decoration-on-surface'

function Paso({ n, titulo, activo, hecho }: { n: number; titulo: string; activo: boolean; hecho?: boolean }) {
  return (
    <li aria-current={activo ? 'step' : undefined} className={unir('flex items-center gap-2 text-sm', activo || hecho ? 'font-semibold text-on-surface' : 'text-on-surface-variant')}>
      <span className={unir('flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold', activo || hecho ? 'bg-on-surface text-surface' : 'bg-surface-container text-on-surface-variant')}>{hecho ? <Check size={13} strokeWidth={3} /> : n}</span>
      {titulo}
    </li>
  )
}

/**
 * El checkout: datos de la compra y pago, en la misma página. No exige cuenta
 * previa; se crea con los datos que de todas formas hacen falta. El precio lo
 * pone la API: aquí solo se muestra.
 */
export default function Checkout() {
  const [parametros] = useSearchParams()
  const navegar = useNavigate()
  const { usuario, cargando: sesionCargando, equipo, registrar } = useSesion()
  const planes = useDatos<PlanEnLinea[]>('/compras/planes')
  const [datos, setDatos] = useState<Datos>(recordado)
  const [contrasena, setContrasena] = useState('')
  const [acepta, setAcepta] = useState(false)
  const [compra, setCompra] = useState<Compra | null>(null)
  const [terminado, setTerminado] = useState(false)
  const [fallo, setFallo] = useState<{ texto: string; yaExiste?: boolean } | null>(null)
  const [enviando, setEnviando] = useState(false)

  const clave = parametros.get('plan') ?? ''
  const plan = planes.datos?.find((p) => p.clave === clave)
  const ingresar = `/ingresar?volver=${encodeURIComponent(`/checkout?plan=${clave}`)}`

  useEffect(() => {
    const anterior = document.title
    document.title = 'Checkout | Kooaly'
    return () => {
      document.title = anterior
    }
  }, [])
  useEffect(() => {
    try {
      sessionStorage.setItem(BORRADOR, JSON.stringify(datos))
    } catch {
      /* Sin almacenamiento solo se pierde el borrador. */
    }
  }, [datos])

  const poner = (k: keyof Datos) => (e: { target: { value: string } }) => setDatos({ ...datos, [k]: e.target.value })

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!plan) return
    setEnviando(true)
    setFallo(null)
    try {
      if (!usuario) await registrar({ nombre: datos.nombre.trim(), email: datos.email.trim(), telefono: datos.telefono.trim(), contrasena })
      setCompra(
        await api<Compra>('/compras', 'POST', {
          plan: plan.clave,
          institucion: datos.institucion,
          tipo: datos.tipo,
          telefono: datos.telefono,
          conRuc: datos.conRuc,
          ...(datos.conRuc ? { ruc: datos.ruc.trim(), razonSocial: datos.razonSocial } : {}),
          ...(datos.direccion.trim() ? { direccion: datos.direccion } : {}),
          aceptaTerminos: acepta,
        }),
      )
      window.scrollTo({ top: 0 })
    } catch (problema) {
      setFallo({ texto: mensajeAmable(problema), yaExiste: !usuario && problema instanceof ErrorApi && problema.estado === 409 })
    } finally {
      setEnviando(false)
    }
  }

  function pagado() {
    setTerminado(true)
    try {
      localStorage.removeItem(CARRITO)
      sessionStorage.removeItem(BORRADOR)
    } catch {
      /* Nada que limpiar. */
    }
  }

  let contenido
  if (sesionCargando || (planes.cargando && !planes.datos)) contenido = <Cargando />
  else if (planes.error) contenido = <Aviso tono="error">{planes.error}</Aviso>
  else if (!plan)
    contenido = (
      <div className="flex flex-col items-start gap-5">
        <Aviso tono="info" titulo="Tu carrito está vacío">Elige el plan Mensual o Anual para continuar con la compra.</Aviso>
        <a href={`${LANDING}/#planes`} className="inline-flex h-11 items-center rounded-[8px] bg-on-surface px-5 text-sm font-semibold text-surface">Ver planes y precios</a>
      </div>
    )
  else if (equipo)
    contenido = <Aviso tono="aviso" titulo="Estás con una cuenta del equipo">Las compras se hacen con una cuenta de cliente. Cierra sesión para probar el checkout como lo ve un colegio.</Aviso>
  else
    contenido = (
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="panel-card order-2 rounded-[11px] border border-outline-variant bg-surface p-5 sm:p-7 lg:order-1">
          {compra ? (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{terminado ? 'Compra registrada' : 'Elige cómo pagar'}</h2>
                {!terminado && <button type="button" onClick={() => setCompra(null)} className="text-sm font-medium text-on-surface-variant hover:text-on-surface">Editar mis datos</button>}
              </div>
              <PagoPanel key={compra.cobro.id} cobroId={compra.cobro.id} monto={compra.cobro.monto} concepto={compra.cobro.concepto} resumen={false} onPagado={pagado} onCerrar={() => navegar(`/suscripciones/${compra.suscripcionId}`)} />
            </>
          ) : (
            <form onSubmit={enviar} className="flex flex-col gap-7">
              <fieldset className="flex flex-col gap-4">
                <legend className="mb-4 text-lg font-semibold">Tus datos</legend>
                {usuario ? (
                  <p className="text-sm text-text-secondary">
                    Compras como <span className="font-semibold text-on-surface">{usuario.nombre}</span> ({usuario.email}).
                  </p>
                ) : (
                  <>
                    <p className="-mt-3 text-sm text-on-surface-variant">
                      ¿Ya tienes cuenta? <Link to={ingresar} className={ENLACE}>Ingresa</Link>
                    </p>
                    <Campo etiqueta="Nombre y apellidos" value={datos.nombre} onChange={poner('nombre')} autoComplete="name" required minLength={3} maxLength={120} />
                    <Campo etiqueta="Correo electrónico" type="email" value={datos.email} onChange={poner('email')} autoComplete="email" required maxLength={160} ayuda="Con él entrarás a tu panel para ver tu suscripción y tus comprobantes." />
                    <Campo etiqueta="Crea una contraseña" type="password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} autoComplete="new-password" required minLength={10} maxLength={128} ayuda="Al menos 10 caracteres, con letras y números." />
                  </>
                )}
                <Campo etiqueta="Celular o WhatsApp" type="tel" value={datos.telefono} onChange={poner('telefono')} autoComplete="tel" required placeholder="+51 999 999 999" maxLength={20} />
              </fieldset>

              <fieldset className="flex flex-col gap-4">
                <legend className="mb-4 text-lg font-semibold">Tu institución</legend>
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_170px]">
                  <Campo etiqueta="Nombre de la institución" value={datos.institucion} onChange={poner('institucion')} autoComplete="organization" required minLength={3} maxLength={160} />
                  <Selector etiqueta="Tipo" value={datos.tipo} onChange={poner('tipo')}>
                    <option value="colegio">Colegio</option>
                    <option value="instituto">Instituto</option>
                    <option value="universidad">Universidad</option>
                    <option value="academia">Academia</option>
                  </Selector>
                </div>
                <label className="flex items-center gap-2.5 text-sm font-medium">
                  <input type="checkbox" checked={datos.conRuc} onChange={(e) => setDatos({ ...datos, conRuc: e.target.checked })} className="h-4 w-4 accent-[#111]" />
                  Poner el comprobante a nombre de un RUC
                </label>
                {datos.conRuc && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="RUC" inputMode="numeric" value={datos.ruc} onChange={poner('ruc')} required pattern="[0-9]{11}" title="11 dígitos" maxLength={11} />
                    <Campo etiqueta="Razón social" value={datos.razonSocial} onChange={poner('razonSocial')} required minLength={3} maxLength={200} />
                  </div>
                )}
                <Campo etiqueta="Dirección" opcional value={datos.direccion} onChange={poner('direccion')} autoComplete="street-address" maxLength={250} />
              </fieldset>

              <label className="flex items-start gap-2.5 text-sm text-text-secondary">
                <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} required className="mt-0.5 h-4 w-4 shrink-0 accent-[#111]" />
                <span>
                  Acepto los <a href={`${LANDING}/terminos-y-condiciones`} target="_blank" rel="noreferrer" className={ENLACE}>términos y condiciones</a> y la <a href={`${LANDING}/politica-de-privacidad`} target="_blank" rel="noreferrer" className={ENLACE}>política de privacidad</a>.
                </span>
              </label>
              {fallo && (
                <Aviso tono="error">
                  {fallo.texto}
                  {fallo.yaExiste && <> <Link to={ingresar} className={ENLACE}>Ingresa con ella</Link> y seguimos con tu compra.</>}
                </Aviso>
              )}
              <Boton type="submit" cargando={enviando} className="h-12 text-[15px]">Continuar al pago</Boton>
            </form>
          )}
        </section>

        <aside className="order-1 rounded-[11px] border border-outline-variant bg-surface p-5 sm:p-6 lg:sticky lg:top-6 lg:order-2" aria-label="Resumen de la compra">
          <h2 className="text-base font-semibold">Resumen de tu compra</h2>
          <div className="mt-4 flex items-start justify-between gap-4 text-sm">
            <div>
              <p className="font-semibold">Kooaly · Plan {plan.nombre}</p>
              <p className="mt-0.5 text-on-surface-variant">1 institución · {plan.cubre}</p>
            </div>
            <p className="font-semibold whitespace-nowrap">{soles(plan.monto)}</p>
          </div>
          <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-outline-variant pt-4">
            <p className="font-semibold">Total a pagar</p>
            <p className="text-xl font-bold tracking-tight whitespace-nowrap">{soles(plan.monto)}</p>
          </div>
          {!terminado && <a href={`${LANDING}/carrito`} className="mt-3 inline-block text-sm font-medium text-on-surface-variant hover:text-on-surface">Cambiar de plan</a>}
          <ul className="mt-4 hidden flex-col gap-2 border-t border-outline-variant pt-4 text-[13px] leading-5 text-on-surface-variant lg:flex">
            <li>Visa, Mastercard, American Express y Diners, con Izipay.</li>
            <li>Configuramos tus portales en 1 a 3 días hábiles después del pago.</li>
            <li>Sin cobros automáticos en la renovación.</li>
          </ul>
        </aside>
      </div>
    )

  return (
    <div className="empresa-panel min-h-full bg-background text-on-surface">
      <header className="border-b border-outline-variant bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href={LANDING} aria-label="Ir a kooalyedu.com">
            <img src={`${import.meta.env.BASE_URL}kooaly-marca.png`} alt="Kooaly Educación" className="h-7 w-auto" />
          </a>
          <p className="flex items-center gap-1.5 text-sm font-medium text-text-secondary"><Lock size={15} strokeWidth={2.25} /> Compra segura</p>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        {!terminado && <a href={`${LANDING}/carrito`} className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface"><ArrowLeft size={16} /> Volver al carrito</a>}
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[28px] font-bold tracking-[-0.03em]">Checkout</h1>
          {plan && !equipo && (
            <ol className="flex items-center gap-5" aria-label="Pasos de la compra">
              <Paso n={1} titulo="Tus datos" activo={!compra} hecho={Boolean(compra)} />
              <Paso n={2} titulo="Pago" activo={Boolean(compra) && !terminado} hecho={terminado} />
            </ol>
          )}
        </div>
        {contenido}
      </main>
      <footer className="mx-auto w-full max-w-5xl px-4 pb-10 text-xs text-on-surface-variant sm:px-6">
        © {new Date().getFullYear()} Kooaly · <a className="hover:text-on-surface" href={`${LANDING}/terminos-y-condiciones`}>Términos</a> · <a className="hover:text-on-surface" href={`${LANDING}/politica-de-privacidad`}>Privacidad</a> · <a className="hover:text-on-surface" href="mailto:soporte@kooalyedu.com">soporte@kooalyedu.com</a> · +51 955 248 473
      </footer>
    </div>
  )
}
