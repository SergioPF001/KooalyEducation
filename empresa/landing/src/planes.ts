export type PlanEnLinea = 'mensual' | 'anual'

export type Plan = {
  name: string
  description: string
  price?: string
  period?: string
  note?: string
  intro?: string
  features: string[]
  action: string
  featured?: boolean
  /** Solo los que se compran en línea: lo que viaja al checkout y el importe en soles. */
  compra?: { clave: PlanEnLinea; monto: number; cubre: string }
  /** Solo los que se conversan con un asesor. */
  inquiry?: string
}

/* Estos importes se muestran; los que se cobran los fija la API en
   `empresa/api/src/compras/catalogo.ts`, y una prueba comprueba que coinciden.
   El panel del colegio enseña los mismos planes en /plan: si cambias un precio
   o una función, cámbialo también en
   colegios/apps/portal-admin/src/pages/plan/planes.ts. */
export const plans: Plan[] = [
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
    action: 'Agregar al carrito',
    compra: { clave: 'mensual', monto: 400, cubre: '1 mes' },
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
    action: 'Agregar al carrito',
    compra: { clave: 'anual', monto: 4000, cubre: '1 año' },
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

/** Los que se pueden meter al carrito. */
export const planesEnLinea = plans.filter((p): p is Plan & { compra: NonNullable<Plan['compra']> } => Boolean(p.compra))
export const planEnLinea = (clave: string | null) => planesEnLinea.find(p => p.compra.clave === clave)

/** A dónde lleva el botón de un plan: al carrito o a un asesor. */
export const planHref = (plan: Plan) => plan.compra
  ? `/carrito?plan=${plan.compra.clave}`
  : `https://wa.me/51955248473?text=${encodeURIComponent(plan.inquiry ?? '')}`
