import { useEffect, useState, type FormEvent } from 'react'
import { CreditCard, Landmark, Plus, Smartphone, Trash2 } from 'lucide-react'
import { api, mensajeAmable } from '../../lib/api'
import { useDatos } from '../../lib/usarDatos'
import type { FormasPago as Formas } from '../../lib/tipos'
import { Aviso, Boton, Campo, Cargando, Encabezado, Tarjeta } from '../../components/ui'

type Billetera = { numero: string; titular: string }
type Cuenta = { banco: string; numero: string; cci: string; titular: string }
const VACIA: Billetera = { numero: '', titular: '' }
const CUENTA_VACIA: Cuenta = { banco: '', numero: '', cci: '', titular: '' }
const llena = (b: Billetera) => Boolean(b.numero.trim() || b.titular.trim())

/** A dónde pagan los clientes fuera de la pasarela. Lo que se deja vacío no se ofrece. */
export default function FormasPago() {
  const { datos, cargando, error } = useDatos<Formas>('/formas-pago')
  const pasarela = useDatos<{ pagos: { modo: string } }>('/equipo/resumen')
  const [yape, setYape] = useState(VACIA)
  const [plin, setPlin] = useState(VACIA)
  const [cuentas, setCuentas] = useState<Cuenta[]>([])
  const [estado, setEstado] = useState<{ ok?: string; error?: string }>({})
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (!datos) return
    setYape(datos.yape ?? VACIA)
    setPlin(datos.plin ?? VACIA)
    setCuentas(datos.cuentas.map((c) => ({ ...c, cci: c.cci ?? '' })))
  }, [datos])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setGuardando(true)
    setEstado({})
    try {
      await api('/formas-pago', 'PUT', { yape: llena(yape) ? yape : null, plin: llena(plin) ? plin : null, cuentas })
      setEstado({ ok: 'Formas de pago guardadas. Tus clientes ya las ven al pagar.' })
    } catch (problema) {
      setEstado({ error: mensajeAmable(problema) })
    } finally {
      setGuardando(false)
    }
  }

  const cambiarCuenta = (i: number, cambio: Partial<Cuenta>) => setCuentas(cuentas.map((c, j) => (j === i ? { ...c, ...cambio } : c)))

  if (cargando && !datos) return <Cargando />
  if (error) return <Aviso tono="error">{error}</Aviso>

  const billeteras = [
    { nombre: 'Yape', valor: yape, cambiar: setYape },
    { nombre: 'Plin', valor: plin, cambiar: setPlin },
  ]
  const enLinea = pasarela.datos?.pagos.modo === 'izipay'

  return (
    <>
      <Encabezado titulo="Formas de pago" descripcion="Lo que ven tus clientes al pagar su suscripción. Deja vacío lo que no uses." />
      <form onSubmit={guardar} className="flex max-w-4xl flex-col gap-6">
        <Tarjeta titulo="Tarjeta" icono={<CreditCard size={18} strokeWidth={2} className="text-on-surface-variant" />}>
          <p className="text-sm text-text-secondary">
            {enLinea ? 'Activa con Izipay. El pago se confirma solo. Si Izipay habilita Yape u otro medio en tu tienda, aparece en el mismo formulario sin cambiar nada aquí.' : 'El pago con tarjeta está apagado: faltan las claves de Izipay en el servidor.'}
          </p>
        </Tarjeta>
        <div className="grid gap-6 md:grid-cols-2">
          {billeteras.map((b) => (
            <Tarjeta key={b.nombre} titulo={b.nombre} icono={<Smartphone size={18} strokeWidth={2} className="text-on-surface-variant" />}>
              <div className="flex flex-col gap-4">
                <Campo etiqueta="Celular" inputMode="numeric" value={b.valor.numero} onChange={(e) => b.cambiar({ ...b.valor, numero: e.target.value })} placeholder="9XX XXX XXX" required={llena(b.valor)} />
                <Campo etiqueta="Titular" value={b.valor.titular} onChange={(e) => b.cambiar({ ...b.valor, titular: e.target.value })} maxLength={120} required={llena(b.valor)} ayuda="Como aparece en la app al enviar el dinero." />
              </div>
            </Tarjeta>
          ))}
        </div>
        <Tarjeta
          titulo="Cuentas bancarias"
          icono={<Landmark size={18} strokeWidth={2} className="text-on-surface-variant" />}
          accion={cuentas.length < 5 && <Boton variante="secundario" icono={<Plus size={16} />} onClick={() => setCuentas([...cuentas, CUENTA_VACIA])}>Agregar cuenta</Boton>}
        >
          {!cuentas.length ? (
            <p className="text-sm text-on-surface-variant">Sin cuentas: tus clientes no verán la opción de transferencia.</p>
          ) : (
            <ul className="flex flex-col gap-6">
              {cuentas.map((c, i) => (
                <li key={i} className="grid gap-4 border-b border-outline-variant pb-6 last:border-0 last:pb-0 sm:grid-cols-2">
                  <Campo etiqueta="Banco" value={c.banco} onChange={(e) => cambiarCuenta(i, { banco: e.target.value })} required maxLength={60} placeholder="BCP, Interbank, BBVA…" />
                  <Campo etiqueta="Titular" value={c.titular} onChange={(e) => cambiarCuenta(i, { titular: e.target.value })} required maxLength={120} />
                  <Campo etiqueta="N.º de cuenta en soles" value={c.numero} onChange={(e) => cambiarCuenta(i, { numero: e.target.value })} required maxLength={30} />
                  <Campo etiqueta="CCI" opcional inputMode="numeric" value={c.cci} onChange={(e) => cambiarCuenta(i, { cci: e.target.value })} maxLength={26} />
                  <Boton variante="fantasma" icono={<Trash2 size={16} />} className="w-fit text-error" onClick={() => setCuentas(cuentas.filter((_, j) => j !== i))}>Quitar cuenta</Boton>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
        {estado.ok && <Aviso tono="exito">{estado.ok}</Aviso>}
        {estado.error && <Aviso tono="error">{estado.error}</Aviso>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-xs text-on-surface-variant">Con Yape, Plin y transferencia el cliente te informa su número de operación. Compruébalo en tu cuenta y confírmalo en la suscripción.</p>
          <Boton type="submit" cargando={guardando}>Guardar</Boton>
        </div>
      </form>
    </>
  )
}
