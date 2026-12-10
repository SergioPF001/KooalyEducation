import type { PlanInstitucion } from '@kooaly/api'

/* ────────────────────────────────────────────────────────────
   Los planes de Kooaly, tal como los publica la landing.

   La landing es una aplicación aparte que no comparte paquetes
   con los portales, así que la fuente está duplicada: si cambia
   un precio o una función en
   `empresa/landing/src/PricingPlans.tsx`, hay que cambiarlo
   también acá. Las claves son las de la columna `plan` de
   `instituciones`.
   ──────────────────────────────────────────────────────────── */

export interface PlanKooaly {
  clave: PlanInstitucion
  nombre: string
  /** Sin precio es un plan a medida. */
  precio?: string
  periodo?: string
  nota: string
  /** Encabezado de la lista; sin él, «Incluye:». */
  intro?: string
  funciones: string[]
  recomendado?: boolean
}

export const PLANES: PlanKooaly[] = [
  {
    clave: 'mensual',
    nombre: 'Mensual',
    precio: 'S/ 400',
    periodo: 'PEN / mes',
    nota: 'Todo Kooaly, pagando mes a mes',
    funciones: [
      'Cuentas, cursos y aulas ilimitadas',
      'Portal web y app (Android e iOS)',
      'Nexa AI Support',
      '2 TB de almacenamiento para subida de archivos',
      'Capacitación para el equipo docente y administrativo',
      'Soporte 24/7',
    ],
  },
  {
    clave: 'anual',
    nombre: 'Anual',
    precio: 'S/ 4,000',
    periodo: 'PEN / año',
    nota: 'Equivale a S/ 333.33 al mes',
    intro: 'Todo el plan Mensual, más:',
    funciones: [
      'Ahorro de S/ 800 frente al pago mensual',
      'Precio fijo durante 12 meses',
      'Almacenamiento ilimitado para subida de archivos',
      'Soporte prioritario',
    ],
    recomendado: true,
  },
  {
    clave: 'personalizado',
    nombre: 'Personalizado',
    nota: 'Una propuesta pensada para las necesidades de tu colegio',
    intro: 'Todo lo del plan Anual, más:',
    funciones: [
      'Condiciones según el tamaño de tu colegio',
      'Implementación acompañada por un asesor',
      'Migración de tus datos actuales',
      'Funciones adicionales a medida',
      'Diseño de portales personalizable',
    ],
  },
]

/** El precio en una línea: «S/ 4,000 / año», o «A medida». */
export function precioCorto(plan: PlanKooaly): string {
  return plan.precio ? `${plan.precio} ${plan.periodo?.replace(/^PEN\s*/, '') ?? ''}`.trim() : 'A medida'
}

/** El plan que sigue en alcance; nulo en el más alto, que no tiene a dónde subir. */
export function planSiguiente(clave: PlanInstitucion): PlanKooaly | null {
  const indice = PLANES.findIndex(plan => plan.clave === clave)
  return indice >= 0 ? (PLANES[indice + 1] ?? null) : null
}

/** El mismo número de ventas que usa la landing. */
const WHATSAPP_VENTAS = '51955248473'

/** Chat con el asesor del colegio, para quien ya está en el plan más alto. */
export function enlaceAsesor(colegio?: string): string {
  const quien = colegio ? `soy de ${colegio} y ` : ''
  const mensaje = `Hola, ${quien}quiero hablar con mi asesor de Kooaly sobre nuestro plan.`
  return `https://wa.me/${WHATSAPP_VENTAS}?text=${encodeURIComponent(mensaje)}`
}

/** Chat de WhatsApp para pedir el cambio de plan, con el colegio ya presentado. */
export function enlaceCambioDePlan(plan: PlanKooaly, colegio?: string): string {
  const quien = colegio ? `soy de ${colegio} y ` : ''
  const mensaje =
    plan.clave === 'personalizado'
      ? `Hola, ${quien}me gustaría conversar sobre un plan Personalizado de Kooaly.`
      : `Hola, ${quien}me gustaría cambiar al plan ${plan.nombre} de Kooaly.`
  return `https://wa.me/${WHATSAPP_VENTAS}?text=${encodeURIComponent(mensaje)}`
}
