import type { EstadoCobro, EstadoSolicitud, EstadoSuscripcion, EstadoTicket, FormasPago, MedioManual, Plan, TipoInstitucion } from './tipos'

export const soles = (monto: number | null | undefined) =>
  `S/ ${Number(monto ?? 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** `AAAA-MM-DD` sin que el huso horario la corra un día. */
export const fecha = (iso: string | null | undefined) =>
  iso
    ? new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('es-PE', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '—'

export const fechaHora = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—'

/** «hace 3 h», «hace 2 días»… para listas y conversaciones. */
export function hace(iso: string | null | undefined): string {
  if (!iso) return '—'
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'hace un momento'
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`
  const d = Math.floor(s / 86400)
  return d < 30 ? `hace ${d} ${d === 1 ? 'día' : 'días'}` : fecha(iso)
}

/** Días desde hoy (Lima) hasta una fecha `AAAA-MM-DD`; negativo si ya pasó. */
export function diasHasta(iso: string): number {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
  return Math.round((Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000)
}

export const textoDias = (dias: number) =>
  dias > 1 ? `en ${dias} días` : dias === 1 ? 'mañana' : dias === 0 ? 'hoy' : `hace ${-dias} ${dias === -1 ? 'día' : 'días'}`

export const NOMBRE_PLAN: Record<Plan, string> = { mensual: 'Mensual', anual: 'Anual', personalizado: 'Personalizado' }

export const NOMBRE_TIPO: Record<TipoInstitucion, string> = {
  colegio: 'Colegio',
  instituto: 'Instituto',
  universidad: 'Universidad',
  academia: 'Academia',
}

export type Tono = 'neutro' | 'info' | 'exito' | 'aviso' | 'error' | 'violeta'

export const ESTADO_SOLICITUD: Record<EstadoSolicitud, { texto: string; tono: Tono }> = {
  borrador: { texto: 'Borrador', tono: 'neutro' },
  en_revision: { texto: 'En revisión', tono: 'info' },
  observada: { texto: 'Por corregir', tono: 'aviso' },
  aprobada: { texto: 'Aprobada', tono: 'exito' },
  rechazada: { texto: 'No aprobada', tono: 'error' },
}

export const ESTADO_SUSCRIPCION: Record<EstadoSuscripcion, { texto: string; tono: Tono }> = {
  pendiente_pago: { texto: 'Pendiente de pago', tono: 'aviso' },
  en_implementacion: { texto: 'En implementación', tono: 'violeta' },
  activa: { texto: 'Activa', tono: 'exito' },
  vencida: { texto: 'Pago vencido', tono: 'error' },
  suspendida: { texto: 'Suspendida', tono: 'error' },
  cancelada: { texto: 'Cancelada', tono: 'neutro' },
}

export const ESTADO_COBRO: Record<EstadoCobro, { texto: string; tono: Tono }> = {
  pendiente: { texto: 'Pendiente', tono: 'aviso' },
  pagado: { texto: 'Pagado', tono: 'exito' },
  anulado: { texto: 'Anulado', tono: 'neutro' },
}

export const ESTADO_TICKET: Record<EstadoTicket, { texto: string; tono: Tono }> = {
  abierto: { texto: 'Abierto', tono: 'info' },
  en_progreso: { texto: 'En progreso', tono: 'violeta' },
  esperando_cliente: { texto: 'Esperando respuesta', tono: 'aviso' },
  resuelto: { texto: 'Resuelto', tono: 'exito' },
  cerrado: { texto: 'Cerrado', tono: 'neutro' },
}

export const CATEGORIA_TICKET: Record<string, string> = {
  tecnico: 'Problema técnico',
  facturacion: 'Pagos y facturación',
  implementacion: 'Implementación',
  cuenta: 'Mi cuenta',
  otro: 'Otro',
}

export const METODO_PAGO: Record<string, string> = {
  izipay: 'Pago en línea (Izipay)',
  simulado: 'Pago de prueba',
  transferencia: 'Transferencia',
  deposito: 'Depósito',
  yape: 'Yape',
  plin: 'Plin',
  efectivo: 'Efectivo',
  otro: 'Otro',
}

export const NOMBRE_PORTAL = {
  alumnos: 'Portal de alumnos',
  profesores: 'Portal de profesores',
  padres: 'Portal de padres',
  admin: 'Portal de administración',
} as const

/** En qué etapa del camino a contratar está una institución (0 a 4; 5 = todo listo). */
export function etapaDe(solicitud: EstadoSolicitud, suscripcion?: EstadoSuscripcion | null): number {
  if (suscripcion) {
    if (suscripcion === 'pendiente_pago') return 2
    if (suscripcion === 'en_implementacion') return 3
    return 5
  }
  if (solicitud === 'borrador' || solicitud === 'observada') return 0
  if (solicitud === 'en_revision') return 1
  return solicitud === 'aprobada' ? 2 : 1
}

/** «K001-000123»: serie y correlativo del comprobante. */
export const numeroComprobante = (n: number) => `K001-${String(n).padStart(6, '0')}`

/** La dirección de inicio de sesión de un portal ya entregado. */
export const loginDelPortal = (url: string) => {
  try {
    return new URL('/login', url).toString()
  } catch {
    return url
  }
}

export const TITULO_MEDIO: Record<MedioManual, string> = { yape: 'Yape', plin: 'Plin', transferencia: 'Transferencia bancaria' }

/** Los medios fuera de la pasarela que Kooaly tiene configurados. */
export const mediosDe = (f: FormasPago | null): MedioManual[] =>
  f ? [...(f.yape ? (['yape'] as const) : []), ...(f.plin ? (['plin'] as const) : []), ...(f.cuentas.length ? (['transferencia'] as const) : [])] : []
