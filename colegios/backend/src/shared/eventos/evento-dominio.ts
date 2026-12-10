/**
 * Eventos de dominio.
 *
 * Es el único camino por el que un módulo entera a otro de que algo pasó. El
 * módulo que publica no sabe quién escucha: `calificacion` no conoce a
 * `notificaciones` ni a la caché, y por eso se pueden añadir consumidores sin
 * tocar el caso de uso que ya funciona.
 */

/** Nombres en pasado: describen lo ocurrido, no lo que hay que hacer. */
export const EVENTOS = {
  // ── Matrícula ───────────────────────────────────────────
  MatriculaConfirmada: 'matricula.confirmada',
  MatriculaTrasladada: 'matricula.trasladada',
  /** El alumno salió del aula: su matrícula quedó retirada. */
  MatriculaRetirada: 'matricula.retirada',
  AulaCreada: 'matricula.aula_creada',
  AulaActualizada: 'matricula.aula_actualizada',
  AulaEliminada: 'matricula.aula_eliminada',
  CuentaCreada: 'personas.cuenta_creada',
  CuentaActualizada: 'personas.cuenta_actualizada',
  CuentaEliminada: 'personas.cuenta_eliminada',
  /**
   * Administración cerró todas las sesiones de una cuenta: le cambió la
   * contraseña o la suspendió. Quien la tenga abierta queda fuera en el acto.
   */
  SesionesRevocadas: 'personas.sesiones_revocadas',
  VinculoApoderadoActualizado: 'personas.vinculo_apoderado_actualizado',
  /** Cambió qué módulos del panel administra una cuenta. */
  AccesosAdministrativosActualizados: 'personas.accesos_actualizados',

  // ── Académico ───────────────────────────────────────────
  HorarioModificado: 'programacion.horario_modificado',
  AsignacionCreada: 'programacion.asignacion_creada',
  AsignacionRetirada: 'programacion.asignacion_retirada',
  /** Mismo curso, misma aula, otro docente: la asignación no cambia de id. */
  AsignacionReasignada: 'programacion.asignacion_reasignada',
  CursoCreado: 'curriculo.curso_creado',
  CursoActualizado: 'curriculo.curso_actualizado',
  CursoEliminado: 'curriculo.curso_eliminado',
  /** Se creó, renombró, recoloreó, reordenó o borró un área del plan. */
  AreaModificada: 'curriculo.area_modificada',
  /** Cambió el nombre, el logo o la plantilla de libreta del colegio. */
  InstitucionActualizada: 'institucion.actualizada',
  /** Cambió el tipo de periodo, cuántos hay o sus fechas. */
  PeriodosActualizados: 'institucion.periodos_actualizados',
  ActividadCreada: 'actividades.creada',
  ActividadPublicada: 'actividades.publicada',
  ActividadActualizada: 'actividades.actualizada',
  ActividadDespublicada: 'actividades.despublicada',
  ActividadEliminada: 'actividades.eliminada',
  CuestionarioGuardado: 'actividades.cuestionario_guardado',
  EntregaRecibida: 'entregas.recibida',
  EntregaCalificada: 'calificacion.entrega_calificada',
  ConsolidadoRecalculado: 'calificacion.consolidado_recalculado',
  AsistenciaRegistrada: 'asistencia.registrada',
  /** El tutor escribió o corrigió el comentario de un alumno para la libreta. */
  /**
   * El docente decidió si las tareas calificadas cuentan para el promedio del
   * curso: hay que rehacer el promedio de toda la sección.
   */
  TareasEnPromedioActualizadas: 'calificacion.tareas_en_promedio_actualizadas',
  ComentarioTutoriaGuardado: 'calificacion.comentario_tutoria_guardado',

  // ── Contenido ───────────────────────────────────────────
  ContenidoUnidadCreada: 'contenido.unidad_creada',
  ContenidoUnidadRenombrada: 'contenido.unidad_renombrada',
  ContenidoUnidadEliminada: 'contenido.unidad_eliminada',
  ContenidoLeccionCreada: 'contenido.leccion_creada',
  ContenidoLeccionEditada: 'contenido.leccion_editada',
  ContenidoLeccionPublicada: 'contenido.leccion_publicada',
  ContenidoLeccionEliminada: 'contenido.leccion_eliminada',
  ContenidoCuerpoGuardado: 'contenido.cuerpo_guardado',
  AnuncioCreado: 'contenido.anuncio_creado',
  AnuncioEditado: 'contenido.anuncio_editado',
  AnuncioPublicado: 'contenido.anuncio_publicado',
  AnuncioEliminado: 'contenido.anuncio_eliminado',
  /** Se creó, cambió, reordenó o retiró un anuncio de la cartelera de los portales. */
  CarteleraActualizada: 'contenido.cartelera_actualizada',
  /** Un docente abrió la clase en vivo de una asignación: ya hay enlace de Meet. */
  ClaseEnVivoCreada: 'programacion.clase_en_vivo_creada',
  /** El docente salió de la reunión: la clase en vivo terminó. */
  ClaseEnVivoTerminada: 'programacion.clase_en_vivo_terminada',

  // ── Tesorería ───────────────────────────────────────────
  CargoGenerado: 'tesoreria.cargo_generado',
  /** Se corrigió el concepto, el importe o el vencimiento de un cargo abierto. */
  CargoActualizado: 'tesoreria.cargo_actualizado',
  PagoRegistrado: 'tesoreria.pago_registrado',
  PagoAnulado: 'tesoreria.pago_anulado',
  /* Asignar una beca rehace los cargos que aún no se cobraron, así que mueve
     la deuda del colegio igual que emitir o cobrar uno. */
  BecaAsignada: 'tesoreria.beca_asignada',
  BecaCerrada: 'tesoreria.beca_cerrada',
  /** Cambió la beca, la vigencia o la resolución de una beca ya asignada. */
  BecaActualizada: 'tesoreria.beca_actualizada',
  CargosVencidosMarcados: 'tesoreria.cargos_vencidos_marcados',
  /** Se dio de alta o se retiró un medio con que caja registra los cobros. */
  MedioPagoActualizado: 'tesoreria.medio_pago_actualizado',
  /** Cambiaron las cuentas, las billeteras o la pasarela con que pagan las familias. */
  AjustesCobroActualizados: 'tesoreria.ajustes_cobro_actualizados',

  // ── Comunicación ────────────────────────────────────────
  MensajeEnviado: 'mensajeria.mensaje_enviado',
  ForoPostPublicado: 'comunidad.post_publicado',
  ForoPostRespondido: 'comunidad.post_respondido',
  ForoVotoCambiado: 'comunidad.voto_cambiado',
  ForoPostFijado: 'comunidad.post_fijado',
  ForoPostEliminado: 'comunidad.post_eliminado',
  ForoRespuestaEliminada: 'comunidad.respuesta_eliminada',
} as const;

export type TipoEvento = (typeof EVENTOS)[keyof typeof EVENTOS];

/**
 * Un evento ya ocurrido.
 *
 * Lleva de qué agregado salió porque la caché invalida por entidad y la
 * auditoría necesita saber sobre qué se actuó.
 */
export interface EventoDominio<C = Record<string, unknown>> {
  readonly tipo: TipoEvento;
  readonly agregadoTipo: string;
  readonly agregadoId: string;
  readonly carga: C;
  readonly ocurridoEn: Date;
  /** Quién lo provocó. Nulo si lo originó un proceso de fondo. */
  readonly actorId: string | null;
}

/** Arma el evento rellenando lo que siempre es igual. */
export function evento<C extends Record<string, unknown>>(
  tipo: TipoEvento,
  agregadoTipo: string,
  agregadoId: string,
  carga: C,
  actorId: string | null = null,
): EventoDominio<C> {
  return {
    tipo,
    agregadoTipo,
    agregadoId,
    carga,
    ocurridoEn: new Date(),
    actorId,
  };
}

/**
 * Consumidor de eventos.
 *
 * Debe ser idempotente: la bandeja de salida garantiza *al menos una* entrega,
 * no exactamente una. Un fallo de red tras publicar y antes de marcar hace que
 * el evento se repita, y el consumidor tiene que soportarlo sin duplicar
 * notificaciones ni cargos.
 */
export interface ManejadorEvento<C = Record<string, unknown>> {
  /** Qué tipos atiende. */
  readonly atiende: readonly TipoEvento[];
  manejar(evento: EventoDominio<C>): Promise<void>;
}

/** Metadato con el que el despachador reconoce a un consumidor. */
export const MANEJADOR_EVENTO = 'eventos:manejador';

/**
 * Marca una clase como consumidor de eventos.
 *
 * El despachador los descubre solos al arrancar, así que un módulo nuevo solo
 * tiene que declarar su manejador como proveedor y ponerle esto encima: la
 * plataforma no necesita conocerlo ni hay una lista central que mantener.
 */
export function ManejaEventos(): ClassDecorator {
  return (destino) => {
    Reflect.defineMetadata(MANEJADOR_EVENTO, true, destino);
  };
}
