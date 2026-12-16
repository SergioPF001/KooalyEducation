import { Check } from 'lucide-react'

type Plan = {
  name: string
  description: string
  price?: string
  period?: string
  note?: string
  intro?: string
  features: string[]
  action: string
  inquiry: string
  featured?: boolean
}

// El panel del colegio muestra estos mismos planes en /plan: si cambias un
// precio o una función, cámbialo también en colegios/apps/portal-admin/src/pages/plan/planes.ts.
const plans: Plan[] = [
  {
    name: 'Mensual',
    description: 'Todo Kooaly, pagando mes a mes',
    price: 'S/ 400',
    period: '/ mes',
    note: 'Pago mes a mes',
    features: [
      'Cuentas, cursos y aulas ilimitadas',
      'Portal web y app (Android e iOS)',
      'Nexa AI Support',
      '2 TB de almacenamiento para subida de archivos',
      'Capacitación para el equipo docente y administrativo',
      'Soporte 24/7',
    ],
    action: 'Empezar',
    inquiry: 'Hola, estoy interesad@ en el plan Mensual ¿Puedes contarme más sobre ello?',
  },
  {
    name: 'Anual',
    description: 'Un año completo al mejor precio',
    price: 'S/ 4,000',
    period: '/ año',
    note: 'Equivale a S/ 333.33 al mes',
    intro: 'Todo el plan Mensual, más:',
    features: [
      'Ahorro de S/ 800 frente al pago mensual',
      'Precio fijo durante 12 meses',
      'Almacenamiento ilimitado para subida de archivos',
      'Soporte prioritario',
    ],
    action: 'Empezar',
    inquiry: 'Hola, estoy interesad@ en el plan Anual ¿Puedes contarme más sobre ello?',
    featured: true,
  },
  {
    name: 'Personalizado',
    description: 'Una propuesta pensada para las necesidades de tu colegio',
    intro: 'Todo lo del plan Anual, más:',
    features: [
      'Condiciones según el tamaño de tu colegio',
      'Implementación acompañada por un asesor',
      'Migración de tus datos actuales',
      'Funciones adicionales a medida',
      'Diseño de portales personalizable',
    ],
    action: 'Contactar a un asesor',
    inquiry: 'Hola, estoy interesad@ en el plan Personalizado ¿Puedes contarme más sobre ello?',
  },
]

type Comparison = {
  group?: string
  rows: Array<{ label: string, values: Array<string | boolean> }>
}

const comparison: Comparison[] = [
  {
    rows: [
      { label: 'Precio', values: ['S/ 400 / mes', 'S/ 4,000 / año', 'A medida'] },
      { label: 'Forma de pago', values: ['Mes a mes', 'Una vez al año', 'A convenir'] },
      { label: 'Equivale al mes', values: ['S/ 400', 'S/ 333.33', 'A medida'] },
      { label: 'Ahorro al año', values: [false, 'S/ 800', 'A medida'] },
      { label: 'Precio fijo durante 12 meses', values: [false, true, true] },
    ],
  },
  {
    group: 'Plataforma',
    rows: [
      { label: 'Cuentas, cursos y aulas ilimitadas', values: [true, true, true] },
      { label: 'Portal web y app (Android e iOS)', values: [true, true, true] },
      { label: 'Nexa AI Support', values: [true, true, true] },
      { label: 'Almacenamiento para subida de archivos', values: ['2 TB', 'Ilimitado', 'Ilimitado'] },
    ],
  },
  {
    group: 'Soporte y capacitación',
    rows: [
      { label: 'Capacitación para el equipo docente y administrativo', values: [true, true, true] },
      { label: 'Soporte 24/7', values: [true, true, true] },
      { label: 'Soporte prioritario', values: [false, true, true] },
    ],
  },
  {
    group: 'Exclusivo de Personalizado',
    rows: [
      { label: 'Condiciones según el tamaño de tu colegio', values: [false, false, true] },
      { label: 'Implementación acompañada por un asesor', values: [false, false, true] },
      { label: 'Migración de tus datos actuales', values: [false, false, true] },
      { label: 'Funciones adicionales a medida', values: [false, false, true] },
      { label: 'Diseño de portales personalizable', values: [false, false, true] },
    ],
  },
]

function CompareValue({ value }: { value: string | boolean }) {
  if (value === true) return <><Check size={17} strokeWidth={2.2} aria-hidden="true" /><span className="sr-only">Incluido</span></>
  if (value === false) return <><span className="pricing-compare-dash" aria-hidden="true" /><span className="sr-only">No incluido</span></>
  return value
}

const planHref = (plan: Plan) => `https://wa.me/51955248473?text=${encodeURIComponent(plan.inquiry)}`

export default function PricingPlans() {
  return (
    <section className="pricing-section" id="planes" aria-labelledby="pricing-heading">
      <div className="pricing-heading">
        <h2 id="pricing-heading">Planes simples para cada colegio</h2>
        <p>Elige cómo quieres pagar y lleva Kooaly a toda tu comunidad educativa.</p>
      </div>
      <div className="pricing-grid">
        {plans.map(plan => (
          <article className={`pricing-plan${plan.featured ? ' is-featured' : ''}`} key={plan.name}>
            <div className="pricing-card">
              <div className="pricing-card-head">
                <h3>{plan.name}</h3>
                {plan.featured && <span className="pricing-badge">Recomendado</span>}
              </div>
              <p className="pricing-card-description">{plan.description}</p>
              {plan.price
                ? <p className="pricing-price"><strong>{plan.price}</strong><span>{plan.period}</span></p>
                : <p className="pricing-price is-custom"><strong>A medida</strong></p>}
              {plan.note && <span className="pricing-note">{plan.note}</span>}
              <a className="pricing-action" href={planHref(plan)} target="_blank" rel="noopener noreferrer">{plan.action}</a>
            </div>
            <div className="pricing-features">
              {plan.intro && <p>{plan.intro}</p>}
              <ul>
                {plan.features.map(feature => <li key={feature}><Check size={13} strokeWidth={2.2} aria-hidden="true" />{feature}</li>)}
              </ul>
            </div>
          </article>
        ))}
      </div>
      <div className="pricing-compare" id="beneficios">
        <table aria-labelledby="pricing-compare-heading">
          <colgroup>
            <col className="pricing-compare-label" />
            {plans.map(plan => <col key={plan.name} />)}
          </colgroup>
          <thead>
            <tr>
              <th scope="col"><h3 id="pricing-compare-heading">Compara los planes</h3></th>
              {plans.map(plan => (
                <th scope="col" className={plan.featured ? 'is-featured' : undefined} key={plan.name}>
                  <span className="pricing-compare-name">{plan.name}</span>
                  <a className="pricing-compare-action" href={planHref(plan)} target="_blank" rel="noopener noreferrer">{plan.price ? 'Elegir' : 'Contactar'}</a>
                </th>
              ))}
            </tr>
          </thead>
          {comparison.map(section => (
            <tbody key={section.group ?? 'general'}>
              {section.group && <tr className="pricing-compare-group"><th scope="colgroup" colSpan={plans.length + 1}><span>{section.group}</span></th></tr>}
              {section.rows.map(row => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {row.values.map((value, index) => <td className={plans[index].featured ? 'is-featured' : undefined} key={plans[index].name}><CompareValue value={value} /></td>)}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  )
}
