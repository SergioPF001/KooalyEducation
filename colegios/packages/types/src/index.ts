// ─── Entidades base ────────────────────────────────────────────────────────────

export type Role = 'alumno' | 'padre' | 'profesor' | 'admin'

export interface User {
  id: string
  nombre: string
  apellido: string
  email: string
  role: Role
  avatarUrl?: string
  creadoEn: string
}

// ─── Alumno ────────────────────────────────────────────────────────────────────

export interface Alumno {
  id: string
  userId: string
  codigo: string
  grado: string
  seccion: string
  nivel: 'inicial' | 'primaria' | 'secundaria'
  padreIds: string[]
}

// ─── Padre / Tutor ─────────────────────────────────────────────────────────────

export interface Padre {
  id: string
  userId: string
  hijosIds: string[]
  telefono?: string
}

// ─── Profesor ──────────────────────────────────────────────────────────────────

export interface Profesor {
  id: string
  userId: string
  especialidad: string
  cursosIds: string[]
}

// ─── Curso ─────────────────────────────────────────────────────────────────────

export interface Curso {
  id: string
  nombre: string
  grado: string
  seccion: string
  profesorId: string
  alumnosIds: string[]
  horario: HorarioSlot[]
}

export interface HorarioSlot {
  diaSemana: 0 | 1 | 2 | 3 | 4  // 0=Lun … 4=Vie
  horaInicio: string              // "08:00"
  horaFin: string                 // "09:30"
  aula: string
}

// ─── Calificaciones ────────────────────────────────────────────────────────────

export interface Nota {
  id: string
  alumnoId: string
  cursoId: string
  bimestre: 1 | 2 | 3 | 4
  tipo: 'tarea' | 'examen' | 'participacion' | 'proyecto'
  descripcion: string
  puntaje: number
  puntajeMax: number
  fecha: string
}

// ─── Asistencia ────────────────────────────────────────────────────────────────

export interface Asistencia {
  id: string
  alumnoId: string
  cursoId: string
  fecha: string
  estado: 'presente' | 'tardanza' | 'falta' | 'justificado'
  justificacion?: string
}

// ─── Tareas ────────────────────────────────────────────────────────────────────

export interface Tarea {
  id: string
  cursoId: string
  titulo: string
  descripcion: string
  fechaPublicacion: string
  fechaEntrega: string
  puntajeMax: number
}

export interface EntregaTarea {
  id: string
  tareaId: string
  alumnoId: string
  archivoUrl?: string
  comentario?: string
  fechaEntrega: string
  puntaje?: number
}

// ─── Pagos ─────────────────────────────────────────────────────────────────────

export type EstadoPago = 'pendiente' | 'pagado' | 'vencido' | 'anulado'

export interface Pension {
  id: string
  alumnoId: string
  concepto: string
  monto: number
  moneda: 'PEN' | 'USD'
  fechaVencimiento: string
  fechaPago?: string
  estado: EstadoPago
  comprobante?: string
}

// ─── Mensajes ──────────────────────────────────────────────────────────────────

export interface Conversacion {
  id: string
  participantesIds: string[]
  ultimoMensaje?: string
  ultimaActividad: string
}

export interface Mensaje {
  id: string
  conversacionId: string
  autorId: string
  contenido: string
  fechaEnvio: string
  leido: boolean
}

// ─── Notificaciones ────────────────────────────────────────────────────────────

export type TipoNotificacion =
  | 'nueva_nota'
  | 'nueva_tarea'
  | 'falta_registrada'
  | 'pago_pendiente'
  | 'mensaje_nuevo'
  | 'aviso_general'

export interface Notificacion {
  id: string
  usuarioId: string
  tipo: TipoNotificacion
  titulo: string
  cuerpo: string
  leida: boolean
  fechaCreacion: string
  enlace?: string
}
