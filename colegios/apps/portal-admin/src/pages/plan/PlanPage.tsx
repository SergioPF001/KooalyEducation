import { Check } from 'lucide-react'
import { Esqueleto, TARJETA } from '@kooaly/api'
import AppShell from '../../components/layout/AppShell'
import { useInstitucion } from '../../institucion/contexto'
import { PLANES, enlaceCambioDePlan, type PlanKooaly } from './planes'

/* ────────────────────────────────────────────────────────────
   El plan del colegio.

   Los tres planes de la landing, lado a lado, con el que tiene
   contratado el colegio marcado como «Tu plan actual». El plan
   no se cambia desde acá: lo fija Kooaly según el contrato, así
   que los demás llevan a hablar con ventas por WhatsApp.
   ──────────────────────────────────────────────────────────── */

export default function PlanPage() {
  const { datos, cargando } = useInstitucion()
  const actual = PLANES.find(plan => plan.clave === datos?.plan)

  return (
    <AppShell title="Plan">
      <section
        aria-labelledby="plan-titulo"
        className="mx-auto flex w-full max-w-[1040px] flex-col items-center pb-6 pt-2"
      >
        <h1 id="plan-titulo" className="text-center text-[22px] font-semibold leading-7 text-on-surface">
          Ajusta tu plan a tu ritmo
        </h1>
        <p className="mt-2 max-w-xl text-balance text-center text-sm leading-5 text-on-surface-variant">
          {actual ? (
            <>
              Tu colegio tiene el plan <strong className="font-semibold text-on-surface">{actual.nombre}</strong>.
              Si quieres cambiarlo, escríbenos y lo ajustamos contigo.
            </>
          ) : (
            'Elige cómo quieres pagar y lleva Kooaly a toda tu comunidad educativa.'
          )}
        </p>

        {/* `pt-3` deja sitio a la etiqueta «Recomendado», que asoma por
            encima del borde de su tarjeta. */}
        <div className="mt-8 grid w-full gap-5 pt-3 md:grid-cols-3">
          {PLANES.map(plan => (
            <TarjetaPlan
              key={plan.clave}
              plan={plan}
              esActual={plan.clave === actual?.clave}
              cargando={cargando && !datos}
              colegio={datos?.nombre}
            />
          ))}
        </div>
      </section>
    </AppShell>
  )
}

function TarjetaPlan({
  plan,
  esActual,
  cargando,
  colegio,
}: {
  plan: PlanKooaly
  esActual: boolean
  cargando: boolean
  colegio?: string
}) {
  return (
    <article
      aria-current={esActual ? 'true' : undefined}
      className={`relative flex flex-col rounded-2xl p-6 ${TARJETA} ${
        plan.recomendado ? 'ring-2 ring-on-surface' : ''
      }`}
    >
      {plan.recomendado && (
        <span className="absolute -top-3 left-6 rounded-full bg-action px-2.5 py-0.5 text-[11px] font-semibold leading-4 text-on-action">
          Recomendado
        </span>
      )}

      <h2 className="text-base font-semibold leading-6 text-on-surface">{plan.nombre}</h2>

      <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
        <span className="text-[30px] font-semibold leading-9 tracking-tight text-on-surface">
          {plan.precio ?? 'A medida'}
        </span>
        {plan.periodo && <span className="text-[13px] text-on-surface-variant">{plan.periodo}</span>}
      </p>
      {/* Dos renglones reservados en columnas: así los separadores y las
          listas arrancan a la misma altura en las tres tarjetas aunque una
          nota sea más larga. */}
      <p className="mt-1 text-[13px] leading-5 text-on-surface-variant md:min-h-10">{plan.nota}</p>

      <div className="my-5 h-px bg-outline-variant" />

      <p className="text-sm font-medium leading-5 text-on-surface">{plan.intro ?? 'Incluye:'}</p>
      <ul className="mt-3 flex flex-col gap-2.5">
        {plan.funciones.map(funcion => (
          <li key={funcion} className="flex gap-2.5 text-sm leading-5 text-on-surface-variant">
            <Check size={16} strokeWidth={2} aria-hidden className="mt-0.5 shrink-0 text-primary" />
            {funcion}
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-8">
        {cargando ? (
          <Esqueleto className="h-10 w-full rounded-[10px]" />
        ) : esActual ? (
          <p className="flex h-10 w-full items-center justify-center rounded-[10px] border border-outline-variant text-sm font-medium text-on-surface-variant">
            Tu plan actual
          </p>
        ) : (
          <a
            href={enlaceCambioDePlan(plan, colegio)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-10 w-full items-center justify-center rounded-[10px] bg-action text-sm font-semibold text-on-action shadow-xs outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            {plan.clave === 'personalizado' ? 'Contactar a un asesor' : `Cambiar a ${plan.nombre}`}
          </a>
        )}
      </div>
    </article>
  )
}
