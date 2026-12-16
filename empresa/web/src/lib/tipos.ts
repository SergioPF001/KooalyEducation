export type Rol = 'cliente' | 'asesor' | 'admin'

export interface Usuario {
  id: string
  email: string
  nombre: string
  telefono: string | null
  rol: Rol
}

export type EstadoSolicitud = 'borrador' | 'en_revision' | 'observada' | 'aprobada' | 'rechazada'
export type EstadoSuscripcion = 'pendiente_pago' | 'en_implementacion' | 'activa' | 'vencida' | 'suspendida' | 'cancelada'
export type EstadoCobro = 'pendiente' | 'pagado' | 'anulado'
export type EstadoTicket = 'abierto' | 'en_progreso' | 'esperando_cliente' | 'resuelto' | 'cerrado'
export type Plan = 'mensual' | 'anual' | 'personalizado'
export type TipoInstitucion = 'colegio' | 'instituto' | 'universidad' | 'academia'

/** El formulario de contratación, tal como se guarda (puede estar incompleto). */
export interface DatosSolicitud {
  tipoInstitucion?: TipoInstitucion
  institucion?: {
    nombre?: string
    niveles?: string[]
    estudiantes?: number | string
    docentes?: number | string
    direccion?: string
    distrito?: string
    provincia?: string
    departamento?: string
    sitioWeb?: string
  }
  encargados?: { nombre: string; cargo: string; correo: string; telefono: string }[]
  dominio?: { tiene?: boolean; nombre?: string }
  ruc?: { tiene?: boolean; numero?: string; razonSocial?: string }
  proveedorAnterior?: { tiene?: boolean; nombre?: string; motivo?: string }
  plan?: Plan
  contacto?: { correo?: string; telefono?: string; canal?: 'whatsapp' | 'correo' | 'llamada'; horario?: string }
  comentarios?: string
  aceptaTerminos?: boolean
}

export interface Actividad {
  id: string
  tipo: string
  texto: string
  visible_cliente: boolean
  creado_en: string
  autor: string | null
}

export interface ResumenSolicitud {
  id: string
  estado: EstadoSolicitud
  nombre_institucion: string | null
  tipo_institucion: TipoInstitucion | null
  plan_solicitado: Plan | null
  enviada_en: string | null
  revisada_en: string | null
  creado_en: string
  actualizado_en: string
  cliente_id: string
  cliente_nombre: string
  cliente_email: string
  asesor_nombre: string | null
  suscripcion_id: string | null
  suscripcion_estado: EstadoSuscripcion | null
}

export interface Persona {
  id: string
  nombre: string
  email: string
  telefono: string | null
}

export interface Solicitud {
  id: string
  cliente_id: string
  estado: EstadoSolicitud
  datos: DatosSolicitud
  nombre_institucion: string | null
  tipo_institucion: TipoInstitucion | null
  plan_solicitado: Plan | null
  asesor_id: string | null
  mensaje_revision: string | null
  enviada_en: string | null
  revisada_en: string | null
  creado_en: string
  actualizado_en: string
  cliente: Persona & { creado_en: string }
  asesor: Persona | null
  suscripcion: { id: string; estado: EstadoSuscripcion } | null
  actividad: Actividad[]
}

export interface ResumenSuscripcion {
  id: string
  nombre_institucion: string
  plan: Plan
  ciclo: 'mensual' | 'anual'
  monto: number
  estado: EstadoSuscripcion
  inicio: string | null
  vence_en: string | null
  dominio: string | null
  creado_en: string
  cliente_nombre: string
  cliente_email: string
  cobro_pendiente_id: string | null
  cobro_pendiente_monto: number | null
  cobro_pendiente_vence: string | null
  urls: Partial<Record<Portal, string>>
  cancelar_al_vencer: boolean
}

export interface Cobro {
  id: string
  concepto: string
  periodo_inicio: string | null
  periodo_fin: string | null
  monto: number
  vence_en: string
  estado: EstadoCobro
  pagado_en: string | null
  metodo: string | null
  referencia: string | null
  comprobante: number | null
  /** Pago que el cliente avisó y el equipo todavía no confirma. */
  informado: { metodo: MedioManual; operacion: string; en: string } | null
}

export type MedioManual = 'yape' | 'plin' | 'transferencia'

export interface FormasPago {
  yape: { numero: string; titular: string } | null
  plin: { numero: string; titular: string } | null
  cuentas: { banco: string; numero: string; cci?: string; titular: string }[]
  /** La tienda de Izipay puede cobrar tarjetas guardadas: si no, no se ofrece guardarlas. */
  guardarTarjeta: boolean
}

export type Portal = 'alumnos' | 'profesores' | 'padres' | 'admin'

export interface Suscripcion {
  id: string
  solicitud_id: string
  cliente_id: string
  nombre_institucion: string
  plan: Plan
  ciclo: 'mensual' | 'anual'
  monto: number
  estado: EstadoSuscripcion
  implementacion: Record<string, boolean>
  dominio: string | null
  urls: Partial<Record<Portal, string>>
  inicio: string | null
  vence_en: string | null
  creado_en: string
  cliente: Persona
  cobros: Cobro[]
  actividad: Actividad[]
  recordatorios: { id: string; tipo: string; destinatario: string; manual: boolean; enviado_en: string; concepto: string }[]
  pasos: { clave: string; titulo: string }[]
  facturacion: Facturacion
  cancelar_al_vencer: boolean
  motivo_cancelacion: string | null
  cancelacion_solicitada_en: string | null
}

export interface ResumenTicket {
  id: string
  numero: number
  asunto: string
  categoria: string
  prioridad: 'baja' | 'media' | 'alta'
  estado: EstadoTicket
  creado_en: string
  actualizado_en: string
  cliente_nombre: string
  cliente_email: string
  asignado_nombre: string | null
  nombre_institucion: string | null
  ultimo_es_equipo: boolean | null
}

export interface Ticket {
  id: string
  numero: number
  cliente_id: string
  asunto: string
  categoria: string
  prioridad: 'baja' | 'media' | 'alta'
  estado: EstadoTicket
  asignado_a: string | null
  cliente: Persona
  suscripcion: { id: string; nombre_institucion: string; estado: EstadoSuscripcion } | null
  mensajes: { id: string; texto: string; creado_en: string; autor: string; es_equipo: boolean }[]
}

export interface Miembro extends Persona {
  rol: Rol
  activo: boolean
  creado_en: string
  ultimo_acceso: string | null
}

export interface Facturacion {
  razonSocial?: string
  ruc?: string
  direccion?: string
  correo?: string
}

/** Un comprobante: un cobro pagado, con su número correlativo. */
export interface Comprobante {
  id: string
  comprobante: number
  concepto: string
  periodo_inicio: string | null
  periodo_fin: string | null
  monto: number
  pagado_en: string
  metodo: string | null
  referencia: string | null
  suscripcion_id: string
  nombre_institucion: string
  plan: Plan
  cliente_nombre: string
  cliente_email: string
}

export interface MetodoPago {
  id: string
  proveedor: 'izipay' | 'simulado'
  marca: string
  ultimos4: string
  vence_mes: number | null
  vence_anio: number | null
  predeterminado: boolean
  creado_en: string
}

export interface Notificacion {
  id: string
  tipo: string
  titulo: string
  texto: string | null
  enlace: string | null
  leida_en: string | null
  creado_en: string
}

export interface Sesion {
  id: string
  ip: string | null
  agente: string | null
  creado_en: string
  ultimo_uso: string
  expira_en: string
  actual: boolean
}
