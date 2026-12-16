import { ArrowRight, Lock, Trash2 } from 'lucide-react'
import { FaCcAmex, FaCcDinersClub, FaCcMastercard, FaCcVisa } from 'react-icons/fa6'
import { guardarCarrito, useCarrito } from './carrito'
import { planEnLinea, planesEnLinea } from './planes'
import './carrito.css'

const PANEL = import.meta.env.VITE_EMPRESA_URL || `${window.location.protocol}//${window.location.hostname}:5178`
const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

/* Los botones de los planes llegan con `?plan=`. Se guarda antes de pintar y se
   quita de la dirección: recargar después de vaciarlo no lo vuelve a llenar. */
const pedido = planEnLinea(new URLSearchParams(window.location.search).get('plan'))
if (pedido && window.location.pathname.startsWith('/carrito')) {
  guardarCarrito(pedido.compra.clave)
  window.history.replaceState(null, '', '/carrito')
}

export default function CarritoPage() {
  const plan = planEnLinea(useCarrito())

  return <main className="cart-page">
    <div className="cart-inner">
      <h1>Carrito de compras</h1>
      {!plan ? <div className="cart-empty">
        <p>Tu carrito está vacío. Elige un plan para tu institución y vuelve aquí para pagarlo.</p>
        <a className="cart-primary" href="/#planes">Ver planes y precios</a>
      </div> : <div className="cart-layout">
        <section className="cart-items" aria-labelledby="cart-item-title">
          <div className="cart-item">
            <div className="cart-item-head">
              <div>
                <h2 id="cart-item-title">Kooaly · Plan {plan.name}</h2>
                <p>{plan.description}</p>
              </div>
              <strong>{soles(plan.compra.monto)}</strong>
            </div>
            <dl className="cart-item-data">
              <div><dt>Cantidad</dt><dd>1 institución</dd></div>
              <div><dt>Cubre</dt><dd>{plan.compra.cubre} de servicio desde la entrega de tus portales</dd></div>
            </dl>
            <ul>{(plan.intro ? [plan.intro.replace(', más:', ''), ...plan.features] : plan.features).map(f => <li key={f}>{f}</li>)}</ul>
            <button type="button" className="cart-remove" onClick={() => guardarCarrito(null)}><Trash2 size={16} strokeWidth={2} aria-hidden="true" />Quitar del carrito</button>
          </div>
          <fieldset className="cart-switch">
            <legend>¿Prefieres otro plan?</legend>
            {planesEnLinea.map(p => <label key={p.name} className={p.compra.clave === plan.compra.clave ? 'is-on' : undefined}>
              <input type="radio" name="plan" checked={p.compra.clave === plan.compra.clave} onChange={() => guardarCarrito(p.compra.clave)} />
              <span><strong>{p.name}</strong><small>{p.note}</small></span>
              <b>{p.price}</b>
            </label>)}
          </fieldset>
        </section>
        <aside className="cart-summary" aria-label="Resumen de la compra">
          <h2>Resumen</h2>
          <dl>
            <div><dt>Plan {plan.name}</dt><dd>{soles(plan.compra.monto)}</dd></div>
            <div className="cart-total"><dt>Total a pagar</dt><dd>{soles(plan.compra.monto)}</dd></div>
          </dl>
          <a className="cart-primary" href={`${PANEL}/checkout?plan=${plan.compra.clave}`}>Continuar con la compra<ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" /></a>
          <p className="cart-note"><Lock size={14} strokeWidth={2.2} aria-hidden="true" />Pago seguro con Izipay</p>
          <div className="cart-cards" role="img" aria-label="Aceptamos Visa, Mastercard, American Express y Diners Club">
            <FaCcVisa /><FaCcMastercard /><FaCcAmex /><FaCcDinersClub />
          </div>
          <p className="cart-small">Sin cobros automáticos: te avisamos antes de cada renovación y tú decides si pagas.</p>
        </aside>
      </div>}
    </div>
  </main>
}
