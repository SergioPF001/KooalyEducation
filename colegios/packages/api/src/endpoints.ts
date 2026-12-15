import { BASE, pedir, solicitarRecuperacion } from './cliente'
import type { ConfiguracionCredencialQr, DisenoCredencialQr } from './credencial-qr'
import type { Actor } from './sesion'
import type { ModuloAdmin } from './modulos'
import type { RolPortal } from './portales'
import type {
  ConversacionNexa,
  MensajeNexa,
  RespuestaNexa,
  DocenteParaResenar,
  EstadoEncuesta,
  ModoEncuesta,
  PuntajesResena,
  ResenaAnonima,
  ResumenResenasDocente,
  AnuncioAdmin,
  AnuncioVigente,
  ClaseEnVivo,
  EstadoGoogleWorkspace,
  ResultadoPruebaGoogle,
  DatosAnuncio,
  ComentariosDeTutoria,
  EstadoTutoria,
  CalendarioConfigurable,
  TipoPeriodo,
  DatosInstitucionales,
  ResumenFacturacion,
  AccesoAdministrativo,
  CandidatoAdministracion,
  MiPerfil,
  RedesSociales,
  Actividad,
  AlumnoParaGrupo,
  ActividadDeTablero,
  ActividadDocente,
  ActividadPendiente,
  AnioLectivo,
  AnuncioCurso,
  AporteRecaudacion,
  AjustesCobro,
  CambiosAjustesCobro,
  FormasDePago,
  OrdenIzipay,
  AreaCurriculo,
  AsignacionDeAula,
  AsistenciaDeCurso,
  AulaConOcupacion,
  BecaAsignada,
  BecaDelCatalogo,
  BloqueLeccion,
  BloqueVista,
  CambiosDeCuenta,
  CargoAbierto,
  ChatResumen,
  ClaseDocente,
  CobroRegistrado,
  ComprobanteEmitido,
  ConceptoCobrable,
  Contacto,
  CuentaCreada,
  CuentaDirectorio,
  Cuestionario,
  CuestionarioDocente,
  CursoAdmin,
  DefinicionCuestionario,
  DetalleCuenta,
  DetalleCurso,
  DiaDeAlumno,
  EntregaPropia,
  EntregaRevision,
  EstadoCuenta,
  FichaAlumno,
  FichaDocente,
  FilaCobranza,
  FilaNomina,
  ForoCategoria,
  ActividadResumen,
  AnuncioResumen,
  GrillaAsistencia,
  IntentoAbierto,
  IntentoEnCurso,
  IntentoRevision,
  MatrizSeccion,
  Mensaje,
  NotaDeActividad,
  NotaLibreta,
  Notificacion,
  PaginaCursor,
  PaginaDirectorio,
  PagoDelPanel,
  PagoRecibido,
  PapelCuenta,
  Parentesco,
  Periodo,
  PostDetalle,
  PostResumen,
  PreferenciasSeguridad,
  PuntoRecaudacion,
  PupiloResumen,
  ResumenAsistencia,
  RolDirectorio,
  SesionAbierta,
  TableroAdmin,
  TemarioUnidad,
  TipoActividad,
  TipoBloque,
} from './tipos'

/**
 * Las rutas de la API, una función por endpoint.
 *
 * Agrupadas por módulo del backend y no por pantalla del portal a propósito:
 * la misma llamada la usan varias pantallas —el horario lo pintan alumnos,
 * profesores y padres—, y agruparlas por pantalla obligaría a duplicarlas.
 *
 * Todas aceptan `senal` para que quien llame pueda cancelar al desmontarse.
 */

/** Una respuesta del intento; el tipo de pregunta decide cuál de los tres llega. */
export type RespuestaDeIntento = {
  preguntaId: string
  opcionesIds?: string[]
  texto?: string
  archivoIds?: string[]
}

const q = (params: Record<string, string | number | undefined>): string => {
  const partes = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
  return partes.length ? `?${partes.join('&')}` : ''
}

/** Los cargos admiten catálogo o escritura manual; nunca ambos a la vez. */
type ConceptoDelCargo =
  | { conceptoId: string; conceptoManual?: never }
  | { conceptoManual: string; conceptoId?: never }

export const api = {
  // ── Sesión ────────────────────────────────────────────────
  yo: (senal?: AbortSignal) => pedir<Actor>('/auth/yo', { senal }),

  /**
   * Pide a administración una contraseña nueva.
   *
   * No distingue si el correo existe: el servidor responde lo mismo en los dos
   * casos, para que esta ruta no sirva de listado de quién tiene cuenta.
   */
  recuperarContrasena: (email: string) => solicitarRecuperacion(email),

  verificarCodigoRecuperacion: (email: string, codigo: string) =>
    pedir<{ autorizacion: string }>('/auth/verificar-codigo-recuperacion', {
      metodo: 'POST',
      cuerpo: { email, codigo },
    }),

  restablecerContrasenaConOtp: (autorizacion: string, nueva: string) =>
    pedir<void>('/auth/restablecer-contrasena', {
      metodo: 'POST',
      cuerpo: { autorizacion, nueva },
    }),

  /** Solicitudes de contraseña sin atender; las lee administración. */
  solicitudesContrasena: (senal?: AbortSignal) =>
    pedir<
      {
        id: string
        email: string
        nombre: string | null
        usuarioId: string | null
        pedidaEn: string
      }[]
    >('/auth/solicitudes-contrasena', { senal }),

  atenderSolicitudContrasena: (id: string) =>
    pedir<void>(`/auth/solicitudes-contrasena/${id}/atendida`, {
      metodo: 'POST',
    }),

  cambiarContrasena: (actual: string, nueva: string) =>
    pedir<void>('/auth/cambiar-contrasena', {
      metodo: 'POST',
      cuerpo: { actual, nueva },
    }),

  /** Verificación en dos pasos y avisos de inicio de sesión de la cuenta. */
  seguridadCuenta: (senal?: AbortSignal) =>
    pedir<PreferenciasSeguridad>('/auth/seguridad', { senal }),

  /** Apagarla pide la contraseña de la cuenta; encenderla no. */
  cambiarDosPasos: (activo: boolean, contrasena?: string) =>
    pedir<PreferenciasSeguridad>('/auth/seguridad/dos-pasos', {
      metodo: 'PUT',
      cuerpo: { activo, ...(contrasena ? { contrasena } : {}) },
    }),

  cambiarAvisosInicioSesion: (activo: boolean) =>
    pedir<PreferenciasSeguridad>('/auth/seguridad/avisos', {
      metodo: 'PUT',
      cuerpo: { activo },
    }),

  /** Las sesiones abiertas de la cuenta, con la actual primero. */
  sesionesAbiertas: (senal?: AbortSignal) =>
    pedir<SesionAbierta[]>('/auth/sesiones', { senal }),

  /** Cierra una sesión: ese dispositivo queda fuera en su próxima petición. */
  cerrarSesionAbierta: (id: string) =>
    pedir<void>(`/auth/sesiones/${id}`, { metodo: 'DELETE' }),

  cerrarOtrasSesiones: () =>
    pedir<{ cerradas: number }>('/auth/sesiones/cerrar-otras', {
      metodo: 'POST',
    }),

  // ── Institución ───────────────────────────────────────────
  anioActivo: (senal?: AbortSignal) =>
    pedir<{ anio: AnioLectivo; periodos: Periodo[] }>('/institucion/anio-activo', { senal }),

  // ── Reseñas a los docentes ─────────────────────────────────
  /** Si la encuesta está abierta; a un alumno le dice además cuántas le faltan. */
  estadoEncuesta: (senal?: AbortSignal) =>
    pedir<EstadoEncuesta>('/resenas/estado', { senal }),

  /** Los docentes de los cursos del alumno, con su reseña si ya la dejó. */
  docentesParaResenar: (senal?: AbortSignal) =>
    pedir<DocenteParaResenar[]>('/resenas/mis-docentes', { senal }),

  guardarResena: (
    datos: PuntajesResena & {
      asignacionId: string
      fortalezas?: string
      mejoras?: string
      comentario?: string
    }
  ) => pedir<void>('/resenas', { metodo: 'POST', cuerpo: datos }),

  resumenResenas: (senal?: AbortSignal) =>
    pedir<ResumenResenasDocente[]>('/resenas/docentes', { senal }),

  resenasDeDocente: (docenteId: string, senal?: AbortSignal) =>
    pedir<ResenaAnonima[]>(`/resenas/docentes/${docenteId}`, { senal }),

  cambiarModoEncuesta: (modo: ModoEncuesta) =>
    pedir<EstadoEncuesta>('/resenas/encuesta', { metodo: 'PATCH', cuerpo: { modo } }),

  // ── Cartelera ─────────────────────────────────────────────
  /** Los anuncios vigentes hoy: los mismos para alumnos y docentes. */
  anunciosVigentes: (senal?: AbortSignal) =>
    pedir<AnuncioVigente[]>('/cartelera/vigentes', { senal }),

  /** Todos los anuncios del colegio, con su estado de hoy. */
  anunciosCartelera: (senal?: AbortSignal) => pedir<AnuncioAdmin[]>('/cartelera', { senal }),

  crearAnuncioCartelera: (datos: DatosAnuncio) =>
    pedir<AnuncioAdmin>('/cartelera', { metodo: 'POST', cuerpo: datos }),

  editarAnuncioCartelera: (id: string, datos: DatosAnuncio) =>
    pedir<AnuncioAdmin>(`/cartelera/${id}`, { metodo: 'PATCH', cuerpo: datos }),

  eliminarAnuncioCartelera: (id: string) => pedir<void>(`/cartelera/${id}`, { metodo: 'DELETE' }),

  /* ── Nexa ── Cada cuenta ve solo sus conversaciones, y en cada portal las
     de ese portal. */
  conversacionesNexa: (portal: RolPortal, estado: 'activas' | 'archivadas', senal?: AbortSignal) =>
    pedir<ConversacionNexa[]>(`/nexa/conversaciones?portal=${portal}&estado=${estado}`, { senal }),
  mensajesNexa: (conversacionId: string, senal?: AbortSignal) =>
    pedir<MensajeNexa[]>(`/nexa/conversaciones/${conversacionId}/mensajes`, { senal }),
  /** Sin conversación, la pregunta empieza una nueva. */
  preguntarANexa: (
    datos: { portal: RolPortal; texto: string; conversacionNexaId?: string },
    senal?: AbortSignal,
  ) => pedir<RespuestaNexa>('/nexa/preguntas', { metodo: 'POST', cuerpo: datos, senal }),
  archivarConversacionNexa: (id: string, archivada: boolean) =>
    pedir<void>(`/nexa/conversaciones/${id}`, { metodo: 'PATCH', cuerpo: { archivada } }),
  eliminarConversacionNexa: (id: string) =>
    pedir<void>(`/nexa/conversaciones/${id}`, { metodo: 'DELETE' }),

  /** Todos los anuncios, en el orden nuevo del carrusel. */
  ordenarAnunciosCartelera: (ids: string[]) =>
    pedir<void>('/cartelera/orden', { metodo: 'POST', cuerpo: { ids } }),

  // ── Clases en vivo ────────────────────────────────────────
  /** Las clases en vivo vigentes de mis cursos, con su enlace de Meet. */
  clasesEnVivo: (senal?: AbortSignal) => pedir<ClaseEnVivo[]>('/clases/en-vivo', { senal }),

  /**
   * Abre la clase en vivo de una asignación: el backend crea la reunión de
   * Google Meet y devuelve el enlace. Si ya hay una vigente, devuelve esa.
   */
  crearClaseEnVivo: (asignacionId: string) =>
    pedir<ClaseEnVivo>('/clases', { metodo: 'POST', cuerpo: { asignacionId } }),

  /** La conexión del colegio con su Google Workspace (Configuración del panel). */
  googleWorkspace: (senal?: AbortSignal) =>
    pedir<EstadoGoogleWorkspace>('/clases/google-workspace', { senal }),

  /** Guarda el dominio del Workspace; si cambia, hay que volver a probar. */
  guardarDominioGoogle: (dominio: string) =>
    pedir<EstadoGoogleWorkspace>('/clases/google-workspace', { metodo: 'PUT', cuerpo: { dominio } }),

  /** Desconecta el Workspace: las clases vuelven a la cuenta de Kooaly. */
  quitarGoogleWorkspace: () =>
    pedir<EstadoGoogleWorkspace>('/clases/google-workspace', { metodo: 'DELETE' }),

  /** Crea y borra una reunión de prueba en el calendario de una cuenta del colegio. */
  probarGoogleWorkspace: (correo?: string) =>
    pedir<ResultadoPruebaGoogle>('/clases/google-workspace/probar', {
      metodo: 'POST',
      cuerpo: correo ? { correo } : {},
    }),

  // ── Tutoría ───────────────────────────────────────────────
  /** Si el docente es tutor y si la ventana de comentarios está abierta. */
  estadoTutoria: (senal?: AbortSignal) => pedir<EstadoTutoria>('/tutoria/estado', { senal }),

  /** Los alumnos de sus aulas con el comentario del periodo (por defecto, el de la ventana). */
  comentariosTutoria: (periodoId?: string, senal?: AbortSignal) =>
    pedir<ComentariosDeTutoria>(
      `/tutoria/comentarios${periodoId ? `?periodoId=${periodoId}` : ''}`,
      { senal }
    ),

  /**
   * Guarda el comentario de un alumno. No viaja quién lo escribe: el servidor
   * lo toma del token, y la base rechaza la fila si no es el tutor.
   */
  guardarComentarioTutoria: (datos: { alumnoId: string; periodoId: string; comentario: string }) =>
    pedir<{ actualizadoEn: string }>('/tutoria/comentarios', { metodo: 'PUT', cuerpo: datos }),

  /** Los comentarios de un alumno en cada periodo: los lee la libreta. */
  comentariosDeAlumno: (alumnoId: string, senal?: AbortSignal) =>
    pedir<{ periodoId: string; numero: number; comentario: string }[]>(
      `/tutoria/comentarios/alumno/${alumnoId}`,
      { senal }
    ),

  /** El tipo de periodo del año en curso y sus periodos, para configurarlos. */
  periodosConfigurables: (senal?: AbortSignal) =>
    pedir<CalendarioConfigurable>('/institucion/periodos', { senal }),

  /**
   * Fija el tipo de periodo y la lista entera de periodos. El que lleva `id`
   * es uno que ya existía —con sus notas—; sin `id`, uno nuevo.
   */
  guardarPeriodos: (datos: {
    tipo: TipoPeriodo
    periodos: { id?: string; iniciaEn: string; terminaEn: string }[]
  }) =>
    pedir<CalendarioConfigurable>('/institucion/periodos', { metodo: 'PUT', cuerpo: datos }),

  /** Nombre, logo y plantilla de libreta del colegio. */
  institucion: (senal?: AbortSignal) => pedir<DatosInstitucionales>('/institucion', { senal }),

  disenoCredencialQr: (senal?: AbortSignal) => pedir<ConfiguracionCredencialQr>('/institucion/credencial-qr', { senal }),
  guardarDisenoCredencialQr: (diseno: DisenoCredencialQr | null) => pedir<ConfiguracionCredencialQr>('/institucion/credencial-qr', { metodo: 'PUT', cuerpo: { diseno } }),

  /** Viaja lo que cambió; `logoArchivoId: null` vuelve al escudo por defecto. */
  editarInstitucion: (cambios: {
    horaEntrada?: string | null
    horaSalida?: string | null
    nombre?: string
    directorNombre?: string | null
    codigoModular?: string | null
    ruc?: string | null
    direccionFiscal?: string | null
    pais?: string | null
    correoSoporte?: string | null
    telefonoSoporte?: string | null
    marcaSidebarSvg?: string | null
    logoArchivoId?: string | null
    logoOscuroArchivoId?: string | null
    plantillaBoleta?: string
  }) => pedir<DatosInstitucionales>('/institucion', { metodo: 'PATCH', cuerpo: cambios }),

  /** Lo que el colegio le pagó a Kooaly por su plan, con sus comprobantes. */
  facturacion: (senal?: AbortSignal) =>
    pedir<ResumenFacturacion>('/institucion/facturacion', { senal }),

  /** El comprobante se compone en el servidor al pedirlo. */
  descargarComprobantePlan: (pagoId: string) =>
    pedir<Blob>(`/institucion/facturacion/${pagoId}/pdf`, { comoBlob: true }),

  // ── Horario ───────────────────────────────────────────────
  miHorario: (senal?: AbortSignal) => pedir<BloqueVista[]>('/programacion/horario/mio', { senal }),

  horarioDeAula: (aulaId: string, senal?: AbortSignal) =>
    pedir<BloqueVista[]>(`/programacion/horario/aula/${aulaId}`, { senal }),

  /** Horario de un pupilo; el servidor valida que pertenezca al apoderado. */
  horarioDeAlumno: (alumnoId: string, senal?: AbortSignal) =>
    pedir<BloqueVista[]>(`/programacion/horario/alumno/${alumnoId}`, { senal }),

  misClases: (senal?: AbortSignal) => pedir<ClaseDocente[]>('/programacion/mis-clases', { senal }),

  // ── Actividades ───────────────────────────────────────────
  misPendientes: (senal?: AbortSignal) =>
    pedir<ActividadPendiente[]>('/actividades/mis-pendientes', { senal }),

  misActividadesDocente: (senal?: AbortSignal) =>
    pedir<ActividadDocente[]>('/actividades/mis-clases', { senal }),

  actividadesDeAsignacion: (asignacionId: string, senal?: AbortSignal) =>
    pedir<Actividad[]>(`/actividades/asignacion/${asignacionId}`, { senal }),

  alumnosParaGrupos: (asignacionId: string, senal?: AbortSignal) =>
    pedir<AlumnoParaGrupo[]>(`/actividades/asignacion/${asignacionId}/alumnos-para-grupos`, { senal }),

  /** El índice de actividades, sin consignas: lo que pinta el temario. */
  resumenDeActividades: (asignacionId: string, senal?: AbortSignal) =>
    pedir<ActividadResumen[]>(`/actividades/asignacion/${asignacionId}/resumen`, { senal }),

  /** Una actividad con su consigna; se pide al abrirla. */
  actividad: (actividadId: string, senal?: AbortSignal) =>
    pedir<Actividad>(`/actividades/${actividadId}`, { senal }),

  /** Las actividades de una sección con sus conteos, para el tablero. */
  tableroDeAsignacion: (asignacionId: string, senal?: AbortSignal) =>
    pedir<ActividadDeTablero[]>(`/actividades/asignacion/${asignacionId}/tablero`, { senal }),

  /** Las entregas de una actividad, para revisarlas una a una. */
  entregasDe: (actividadId: string, senal?: AbortSignal) =>
    pedir<EntregaRevision[]>(`/entregas/actividad/${actividadId}`, { senal }),

  /**
   * Califica una entrega.
   *
   * `criterios` es opcional: se puede poner solo la nota global —lo que hace
   * un docente con prisa— o el desglose, que es lo que alimenta la matriz de
   * competencias.
   */
  calificar: (datos: {
    /** Una entrega enviada; o actividad + alumno para un registro administrativo. */
    entregaId?: string
    actividadId?: string
    alumnoId?: string
    nota?: number
    retroalimentacion?: string
    criterios?: {
      actividadCriterioId: string
      nota: number
      comentario?: string
    }[]
    criteriosCumplidos?: string[]
  }) => pedir<{ id: string }>('/calificacion', { metodo: 'POST', cuerpo: datos }),
  calificarGrupo: (datos: { actividadId: string; grupoId: string; notas: { alumnoId: string; nota: number }[]; retroalimentacion?: string; criteriosCumplidos?: string[] }) =>
    pedir<void>('/calificacion/grupo', { metodo: 'POST', cuerpo: datos }),
  registrarNotaManual: (datos: { asignacionId: string; alumnoId: string; criterioId: string; periodoId: string; nota: number; autorizacionOtp?: string }) => pedir<void>('/calificacion/nota-manual', { metodo: 'POST', cuerpo: datos }),
  borrarNotaManual: (datos: { asignacionId: string; alumnoId: string; criterioId: string; periodoId: string }) => pedir<void>('/calificacion/nota-manual/borrar', { metodo: 'POST', cuerpo: datos }),
  solicitarConfirmacionNotas: () => pedir<void>('/calificacion/confirmacion-otp', { metodo: 'POST' }),
  verificarConfirmacionNotas: (datos: { codigo: string; asignacionId: string; periodoId: string }) =>
    pedir<{ autorizacion: string }>('/calificacion/confirmacion-otp/verificar', { metodo: 'POST', cuerpo: datos }),

  /** Competencias y criterios con que se evalúa un curso. */
  competenciasDe: (cursoId: string, senal?: AbortSignal) =>
    pedir<
      {
        id: string
        codigo: string
        descripcion: string
        criterios: { id: string; descripcion: string; peso: number }[]
      }[]
    >(`/curriculo/cursos/${cursoId}/competencias`, { senal }),

  /** Abre una competencia nueva en un curso, al final de la lista. */
  crearCompetencia: (datos: { cursoId: string; descripcion: string }) =>
    pedir<{
      id: string
      codigo: string
      descripcion: string
      criterios: { id: string; descripcion: string; peso: number }[]
    }>('/curriculo/competencias', { metodo: 'POST', cuerpo: datos }),

  /** Renombra una competencia. */
  editarCompetencia: (id: string, datos: { descripcion: string }) =>
    pedir<void>(`/curriculo/competencias/${id}`, { metodo: 'PATCH', cuerpo: datos }),

  /** Da de baja una competencia, con sus criterios. */
  borrarCompetencia: (id: string) =>
    pedir<void>(`/curriculo/competencias/${id}`, { metodo: 'DELETE' }),

  /** Abre un criterio nuevo en una competencia, al final de la lista. */
  crearCriterio: (datos: { competenciaId: string; descripcion: string }) =>
    pedir<{ id: string; descripcion: string; peso: number }>('/curriculo/criterios', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  /** Renombra un criterio. */
  editarCriterio: (id: string, datos: { descripcion: string }) =>
    pedir<void>(`/curriculo/criterios/${id}`, { metodo: 'PATCH', cuerpo: datos }),

  /** Da de baja un criterio. */
  borrarCriterio: (id: string) => pedir<void>(`/curriculo/criterios/${id}`, { metodo: 'DELETE' }),

  /** Crea una tarea o una evaluación dentro de una unidad del temario. */
  crearActividad: (datos: {
    asignacionId: string
    tipo: TipoActividad
    titulo: string
    unidadId?: string
    consigna?: unknown[]
    puntajeMax?: number
    abreEn?: string
    cierraEn?: string
  }) => pedir<Actividad>('/actividades', { metodo: 'POST', cuerpo: datos }),

  /**
   * Cambia el enunciado o la ventana de una actividad ya creada.
   *
   * Las fechas admiten `null` para quitarlas; omitir el campo es «dejala como
   * está», que no es lo mismo.
   */
  editarActividad: (
    actividadId: string,
    cambios: {
      titulo?: string
      consigna?: unknown[]
      puntajeMax?: number
      unidadId?: string | null
      abreEn?: string | null
      cierraEn?: string | null
    }
  ) =>
    pedir<Actividad>(`/actividades/${actividadId}`, {
      metodo: 'PATCH',
      cuerpo: cambios,
    }),

  eliminarActividad: (actividadId: string) =>
    pedir<void>(`/actividades/${actividadId}`, { metodo: 'DELETE' }),

  // ── Evaluaciones ──────────────────────────────────────────

  /**
   * El cuestionario de una evaluación, para rendirlo.
   *
   * No trae cuál es la respuesta correcta: eso no sale del servidor mientras
   * se rinde. El servidor comprueba además que la evaluación esté abierta.
   */
  cuestionario: (actividadId: string, senal?: AbortSignal) =>
    pedir<Cuestionario>(`/actividades/${actividadId}/cuestionario`, { senal }),

  /** El cuestionario con la clave; solo para el docente que lo redactó. */
  cuestionarioDocente: (actividadId: string, senal?: AbortSignal) =>
    pedir<CuestionarioDocente | null>(`/actividades/${actividadId}/evaluacion`, { senal }),

  /** Guarda las preguntas de una evaluación, reemplazando las anteriores. */
  guardarCuestionario: (actividadId: string, datos: DefinicionCuestionario) =>
    pedir<{ evaluacionId: string; preguntas: number }>(
      `/actividades/${actividadId}/evaluacion`,
      { metodo: 'PUT', cuerpo: datos }
    ),

  /**
   * Abre un intento.
   *
   * El instante de inicio lo fija el servidor: el cronómetro se mide contra
   * ese valor y no contra la hora del navegador, que la pone el examinado.
   */
  iniciarIntento: (actividadId: string) =>
    pedir<IntentoAbierto>(`/entregas/actividades/${actividadId}/intento`, {
      metodo: 'POST',
    }),

  /**
   * El intento que la propia sesión tiene a medio rendir, si hay uno.
   *
   * Es lo que permite retomar el examen tal como quedó tras un refresco de
   * página o un corte de conexión, en vez de ofrecer abrir uno nuevo que ya
   * no queda —los intentos se cuentan al abrirse, no al enviarse—.
   */
  intentoEnCurso: (actividadId: string, senal?: AbortSignal) =>
    pedir<IntentoEnCurso | null>(
      `/entregas/actividades/${actividadId}/intento-en-curso`,
      { senal }
    ),

  /** Envía el intento; el servidor corrige las de alternativas al vuelo. */
  enviarIntento: (intentoId: string, respuestas: RespuestaDeIntento[]) =>
    pedir<IntentoAbierto>(`/entregas/intentos/${intentoId}/enviar`, {
      metodo: 'POST',
      cuerpo: { respuestas },
    }),

  /**
   * El mismo envío, para cuando la pestaña se está cerrando.
   *
   * `keepalive` deja que la petición termine aunque la página ya no exista, y
   * por eso no se espera la respuesta: no queda nadie para leerla. Si no
   * llega, el intento sigue abierto y se envía con lo autoguardado la próxima
   * vez que el alumno abra la evaluación.
   */
  enviarIntentoAlSalir: (intentoId: string, respuestas: RespuestaDeIntento[]) => {
    void fetch(`${BASE}/entregas/intentos/${intentoId}/enviar`, {
      method: 'POST',
      keepalive: true,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ respuestas }),
    }).catch(() => {
      /* Sin red al cerrar: lo recoge la próxima apertura. */
    })
  },

  /**
   * Autoguarda la respuesta de una sola pregunta mientras se rinde.
   *
   * Sin esto, lo respondido vivía solo en el navegador hasta el envío final:
   * una desconexión a mitad de examen no dejaba nada guardado en el servidor.
   */
  guardarRespuesta: (intentoId: string, respuesta: RespuestaDeIntento) =>
    pedir<void>(`/entregas/intentos/${intentoId}/respuestas`, {
      metodo: 'POST',
      cuerpo: respuesta,
    }),

  /** El intento de un alumno con sus respuestas, para revisarlo o corregirlo. */
  intentoDe: (
    actividadId: string,
    alumnoId: string,
    senal?: AbortSignal,
    /** Sin número, el último enviado. */
    numero?: number,
  ) =>
    pedir<IntentoRevision | null>(
      `/entregas/actividad/${actividadId}/alumno/${alumnoId}/intento${
        numero === undefined ? '' : `?numero=${numero}`
      }`,
      { senal }
    ),

  /** El contenido de una entrega concreta, con sus archivos. */
  detalleEntrega: (entregaId: string, senal?: AbortSignal) =>
    pedir<EntregaPropia | null>(`/entregas/${entregaId}/detalle`, { senal }),

  /** Publica la actividad o la devuelve a borrador. */
  publicarActividad: (actividadId: string, publicada = true) =>
    pedir<Actividad>(
      `/actividades/${actividadId}/${publicada ? 'publicar' : 'despublicar'}`,
      { metodo: 'POST' }
    ),

  // ── Calificación ──────────────────────────────────────────
  libreta: (alumnoId: string, periodoId: string, senal?: AbortSignal) =>
    pedir<NotaLibreta[]>(`/calificacion/libreta/${alumnoId}${q({ periodoId })}`, { senal }),

  matrizNotas: (asignacionId: string, periodoId: string, senal?: AbortSignal) =>
    pedir<MatrizSeccion>(`/calificacion/matriz/${asignacionId}${q({ periodoId })}`, { senal }),

  /**
   * Si las tareas calificadas de una sección cuentan para el promedio del
   * curso. El promedio de la sección se rehace en el servidor y llega a los
   * tres portales por el canal en vivo.
   */
  cambiarTareasEnPromedio: (asignacionId: string, incluir: boolean) =>
    pedir<{ incluidas: boolean }>('/calificacion/tareas-en-promedio', {
      metodo: 'PUT',
      cuerpo: { asignacionId, incluir },
    }),

  /** Lo que un alumno lleva en cada actividad de una sección. */
  notasPorActividad: (alumnoId: string, asignacionId: string, senal?: AbortSignal) =>
    pedir<NotaDeActividad[]>(
      `/calificacion/actividades/${alumnoId}${q({ asignacionId })}`,
      { senal }
    ),

  detalleNotas: (alumnoId: string, periodoId: string, senal?: AbortSignal) =>
    pedir<DetalleCurso[]>(`/calificacion/detalle/${alumnoId}${q({ periodoId })}`, { senal }),

  // ── Asistencia ────────────────────────────────────────────
  resumenAsistencia: (alumnoId: string, desde: string, hasta: string, senal?: AbortSignal) =>
    pedir<ResumenAsistencia>(`/asistencia/resumen/${alumnoId}${q({ desde, hasta })}`, { senal }),

  asistenciaDeMisClases: (desde: string, hasta: string, senal?: AbortSignal) =>
    pedir<AsistenciaDeCurso[]>(`/asistencia/mis-clases${q({ desde, hasta })}`, {
      senal,
    }),

  /** Los días de clase de un alumno, con su estado y sus horas. */
  diasDeAsistencia: (alumnoId: string, desde: string, hasta: string, senal?: AbortSignal) =>
    pedir<DiaDeAlumno[]>(`/asistencia/dias/${alumnoId}${q({ desde, hasta })}`, {
      senal,
    }),

  /** La asistencia de un aula día a día; es la tabla del panel del colegio. */
  asistenciaDeAula: (aulaId: string, desde: string, hasta: string, senal?: AbortSignal) =>
    pedir<GrillaAsistencia>(`/asistencia/aula/${aulaId}${q({ desde, hasta })}`, {
      senal,
    }),

  corregirAsistenciaDeAula: (
    aulaId: string,
    datos: {
      alumnoId: string
      fecha: string
      estado: 'asistio' | 'tardanza' | 'falta' | 'justificado'
    }
  ) =>
    pedir<{ actualizadas: number }>(`/asistencia/aula/${aulaId}/corregir-dia`, {
      metodo: 'POST',
      cuerpo: datos,
    }),

  asistenciaPorCurso: (alumnoId: string, desde: string, hasta: string, senal?: AbortSignal) =>
    pedir<AsistenciaDeCurso[]>(`/asistencia/por-curso/${alumnoId}${q({ desde, hasta })}`, {
      senal,
    }),

  // ── Matrícula ─────────────────────────────────────────────
  aulas: (anioLectivoId: string, senal?: AbortSignal) =>
    pedir<AulaConOcupacion[]>(`/matricula/aulas${q({ anioLectivoId })}`, {
      senal,
    }),

  crearAula: (datos: {
    gradoId: string
    letra: string
    turno: 'mañana' | 'tarde'
    cupo: number
    tutorDocenteId?: string
  }) =>
    pedir<{ id: string }>('/matricula/aulas', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  editarAula: (
    aulaId: string,
    cambios: {
      letra?: string
      turno?: 'mañana' | 'tarde'
      cupo?: number
      tutorDocenteId?: string
      /** Otro grado —y con él, otro nivel y otro nombre—. */
      gradoId?: string
      /** Otro ciclo: el año lectivo del aula. */
      anioLectivoId?: string
      matriculaAbierta?: boolean
    }
  ) =>
    pedir<{ id: string }>(`/matricula/aulas/${aulaId}`, {
      metodo: 'PATCH',
      cuerpo: cambios,
    }),
  /** Elimina un aula sin alumnos, con sus cursos asignados y su horario. */
  eliminarAula: (aulaId: string) =>
    pedir<void>(`/matricula/aulas/${aulaId}`, { metodo: 'DELETE' }),
  /** Saca al alumno del aula: su matrícula queda retirada. */
  retirarMatricula: (matriculaId: string) =>
    pedir<void>(`/matricula/${matriculaId}/retirar`, { metodo: 'POST' }),

  matricular: (datos: { alumnoId: string; aulaId: string }) =>
    pedir<{ id: string }>('/matricula', { metodo: 'POST', cuerpo: datos }),

  alumnosSinAula: (senal?: AbortSignal) =>
    pedir<CuentaDirectorio[]>('/personas/alumnos-sin-aula', { senal }),

  cursosAdmin: (senal?: AbortSignal) => pedir<CursoAdmin[]>('/curriculo/cursos', { senal }),

  /** Los ciclos de la institución, del más nuevo al más viejo. */
  aniosLectivos: (senal?: AbortSignal) =>
    pedir<{ id: string; anio: number; estado: 'planificado' | 'activo' | 'cerrado' }[]>(
      '/institucion/anios',
      { senal }
    ),

  /** Los niveles con sus grados; es lo que llena el selector de aula nueva. */
  niveles: (senal?: AbortSignal) =>
    pedir<{ id: string; nombre: string; grados: { id: string; nombre: string }[] }[]>(
      '/institucion/catalogo/niveles',
      { senal }
    ),

  nomina: (aulaId: string, senal?: AbortSignal) =>
    pedir<FilaNomina[]>(`/matricula/aulas/${aulaId}/nomina`, { senal }),

  // ── Personas ──────────────────────────────────────────────
  misPupilos: (senal?: AbortSignal) => pedir<PupiloResumen[]>('/personas/mis-pupilos', { senal }),

  directorio: (rol: RolDirectorio, limite?: number, senal?: AbortSignal) =>
    pedir<PaginaDirectorio>(`/personas/directorio${q({ rol, limite })}`, {
      senal,
    }),

  /** Suspende o reactiva una cuenta. Suspender cierra sus sesiones. */
  cambiarEstadoCuenta: (usuarioId: string, activa: boolean) =>
    pedir<{ usuarioId: string; activa: boolean }>(`/personas/cuentas/${usuarioId}/estado`, {
      metodo: 'PATCH',
      cuerpo: { activa },
    }),

  /** Baja lógica atómica: conserva historial, revoca acceso y quita del directorio. */
  eliminarCuentas: (usuarioIds: string[]) =>
    pedir<{ usuarioIds: string[] }>('/personas/cuentas', {
      metodo: 'DELETE',
      cuerpo: { usuarioIds },
    }),

  miFichaDocente: (senal?: AbortSignal) =>
    pedir<FichaDocente>('/personas/mi-ficha-docente', { senal }),

  miFicha: (senal?: AbortSignal) => pedir<FichaAlumno>('/personas/mi-ficha', { senal }),

  /** Mi perfil: lo que cuento de mí y lo que el colegio registra de mí. */
  miPerfil: (senal?: AbortSignal) => pedir<MiPerfil>('/personas/mi-perfil', { senal }),

  /** Cambia los datos personales editables; lo que no va no se toca. */
  actualizarMiPerfil: (cambios: {
    biografia?: string
    redes?: RedesSociales
    fechaNacimiento?: string | null
    direccion?: string | null
    distrito?: string | null
  }) => pedir<MiPerfil>('/personas/mi-perfil', { metodo: 'PATCH', cuerpo: cambios }),

  actualizarMiAvatar: (archivoId: string) =>
    pedir<{ avatarUrl: string }>('/personas/mi-perfil/avatar', {
      metodo: 'PATCH',
      cuerpo: { archivoId },
    }),

  fichaDe: (alumnoId: string, senal?: AbortSignal) =>
    pedir<FichaAlumno>(`/personas/alumnos/${alumnoId}/ficha`, { senal }),

  // ── Tesorería ─────────────────────────────────────────────
  estadoCuenta: (matriculaId: string, senal?: AbortSignal) =>
    pedir<EstadoCuenta>(`/tesoreria/estado-cuenta/${matriculaId}`, { senal }),

  mediosPago: (senal?: AbortSignal) =>
    pedir<{ id: string; codigo: string; nombre: string }[]>('/tesoreria/medios', { senal }),

  crearMedioPago: (nombre: string) =>
    pedir<{ id: string }>('/tesoreria/medios', { metodo: 'POST', cuerpo: { nombre } }),

  /** Baja lógica: los pagos ya registrados con el medio lo conservan. */
  eliminarMedioPago: (id: string) =>
    pedir<{ eliminado: true }>(`/tesoreria/medios/${id}`, { metodo: 'DELETE' }),

  ajustesCobro: (senal?: AbortSignal) =>
    pedir<AjustesCobro>('/tesoreria/ajustes-cobro', { senal }),

  guardarAjustesCobro: (cambios: CambiosAjustesCobro) =>
    pedir<AjustesCobro>('/tesoreria/ajustes-cobro', { metodo: 'PUT', cuerpo: cambios }),

  /** Cuentas, billeteras y si el colegio cobra en línea; para las familias. */
  formasDePago: (senal?: AbortSignal) =>
    pedir<FormasDePago>('/tesoreria/formas-de-pago', { senal }),

  /** Abre una orden en Izipay para pagar un cargo; el importe lo pone el servidor. */
  crearOrdenIzipay: (datos: { matriculaId: string; cargoId: string }) =>
    pedir<OrdenIzipay>('/tesoreria/pasarela/izipay/orden', { metodo: 'POST', cuerpo: datos }),

  /** Resultado firmado que el formulario de Izipay entrega al navegador. */
  retornoIzipay: (respuesta: { 'kr-answer': string; 'kr-hash': string; 'kr-hash-algorithm'?: string }) =>
    pedir<{ estado: 'pagado' | 'rechazado' | 'pendiente' }>('/tesoreria/pasarela/izipay/retorno', {
      metodo: 'POST',
      cuerpo: respuesta,
    }),

  estadoOrdenIzipay: (ordenId: string) =>
    pedir<{ estado: 'pagado' | 'rechazado' | 'pendiente' }>(
      `/tesoreria/pasarela/izipay/orden/${encodeURIComponent(ordenId)}/estado`,
    ),

  conceptosCobrables: (senal?: AbortSignal) =>
    pedir<ConceptoCobrable[]>('/tesoreria/conceptos', { senal }),

  /**
   * Da de alta un concepto cobrable.
   *
   * Los mensuales entran en el cronograma del año, así que crear uno cambia lo
   * que se le cobra a cada matrícula desde la próxima emisión.
   */
  crearConcepto: (datos: {
    nombre: string
    periodicidad: 'mensual' | 'anual' | 'unica'
    montoBase: number
    vigenteDesde?: string
    vigenteHasta?: string
  }) => pedir<{ id: string }>('/tesoreria/conceptos', { metodo: 'POST', cuerpo: datos }),

  editarConcepto: (id: string, datos: { nombre?: string; montoBase?: number }) =>
    pedir<{ id: string }>(`/tesoreria/conceptos/${id}`, { metodo: 'PATCH', cuerpo: datos }),

  // ── Tesorería: el panel ───────────────────────────────────

  /** Los últimos pagos recibidos, con qué cargos saldaron. */
  pagosRecientes: (limite?: number, senal?: AbortSignal) =>
    pedir<PagoDelPanel[]>(`/tesoreria/pagos/recientes${q({ limite })}`, { senal }),

  /** Cuotas emitidas que siguen sin cancelarse dentro del plazo. */
  cargosPendientes: (limite?: number, senal?: AbortSignal) =>
    pedir<CargoAbierto[]>(`/tesoreria/cargos/pendientes${q({ limite })}`, { senal }),

  /** Cargos con el plazo cumplido; traen los días de atraso. */
  cargosVencidos: (limite?: number, senal?: AbortSignal) =>
    pedir<CargoAbierto[]>(`/tesoreria/cargos/vencidos${q({ limite })}`, { senal }),

  comprobantes: (limite?: number, senal?: AbortSignal) =>
    pedir<ComprobanteEmitido[]>(`/tesoreria/comprobantes${q({ limite })}`, { senal }),

  /** Cuánto aporta cada concepto a la recaudación. */
  recaudacionPorConcepto: (senal?: AbortSignal) =>
    pedir<AporteRecaudacion[]>('/tesoreria/resumen/conceptos', { senal }),

  /** Por dónde entra el dinero: operaciones y monto por medio. */
  recaudacionPorMedio: (senal?: AbortSignal) =>
    pedir<AporteRecaudacion[]>('/tesoreria/resumen/medios', { senal }),

  // ── Tesorería: becas ──────────────────────────────────────

  /** Las becas que ofrece la institución, con cuántas están asignadas. */
  becas: (senal?: AbortSignal) => pedir<BecaDelCatalogo[]>('/tesoreria/becas', { senal }),

  crearBeca: (datos: { nombre: string; descuentoPct: number; descripcion?: string }) =>
    pedir<{ id: string }>('/tesoreria/becas', { metodo: 'POST', cuerpo: datos }),

  becasAsignadas: (senal?: AbortSignal) =>
    pedir<BecaAsignada[]>('/tesoreria/becas/asignadas', { senal }),

  /**
   * Asigna una beca a una matrícula.
   *
   * Rehace además los cargos de su vigencia que nadie pagó todavía: el
   * cronograma se emite al matricular, así que sin eso una beca dada a mitad
   * de año no descontaría nada hasta el siguiente.
   */
  asignarBeca: (datos: {
    matriculaId: string
    becaId: string
    desde: string
    hasta?: string
    resolucion?: string
  }) =>
    pedir<{ id: string; cargosAjustados: number }>('/tesoreria/becas/asignadas', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  /**
   * Cambia la beca, la vigencia o la resolución de una beca asignada. Las
   * cuotas sin cobrar de la vigencia anterior y de la nueva se rehacen.
   */
  editarBeca: (
    becaAsignadaId: string,
    datos: { becaId: string; desde: string; hasta?: string; resolucion?: string }
  ) =>
    pedir<{ cargosAjustados: number }>(`/tesoreria/becas/asignadas/${becaAsignadaId}`, {
      metodo: 'PATCH',
      cuerpo: datos,
    }),

  /**
   * Quita una beca desde hoy: las cuotas sin cobrar que vienen vuelven a su
   * importe y los meses pasados conservan lo exonerado. La que todavía no
   * empezaba se borra (`eliminada`).
   */
  quitarBeca: (becaAsignadaId: string) =>
    pedir<{ eliminada: boolean; cargosAjustados: number }>(
      `/tesoreria/becas/asignadas/${becaAsignadaId}/cerrar`,
      { metodo: 'POST' }
    ),

  asignarCargo: (datos: ConceptoDelCargo & {
    matriculaId: string
    monto: number
    venceEn: string
    descuento?: number
  }) =>
    pedir<{ id: string }>('/tesoreria/cargos', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  /**
   * Carga un concepto a todos los alumnos matriculados del año en curso.
   * Quien ya lo tenía —la pensión de ese mes, por ejemplo— se salta.
   */
  asignarCargoMasivo: (datos: ConceptoDelCargo & { monto: number; venceEn: string }) =>
    pedir<{ asignados: number; omitidos: number }>('/tesoreria/cargos/masivo', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  /** Corrige un cargo abierto; lo que no se mande se queda como está. */
  editarCargo: (id: string, datos: { conceptoId?: string; monto?: number; venceEn?: string }) =>
    pedir<{ id: string }>(`/tesoreria/cargos/${id}`, {
      metodo: 'PATCH',
      cuerpo: datos,
    }),

  cobranza: (senal?: AbortSignal) => pedir<FilaCobranza[]>('/tesoreria/cobranza', { senal }),

  /**
   * Registra un cobro.
   *
   * No lleva qué cargos salda: el servidor los aplica del más antiguo al más
   * nuevo dentro de la misma transacción, que es como cobra una caja escolar
   * —y lo que impide que alguien pague la pensión de octubre dejando la de
   * marzo vencida—.
   */
  registrarPago: (datos: {
    matriculaId: string
    monto: number
    medioPagoId: string
    referencia?: string
    /** Cuándo se recibió; hoy si no se dice. El servidor rechaza el futuro. */
    pagadoEn?: string
    /** Debe mantenerse igual si se reintenta la misma intención de cobro. */
    idempotencyKey: string
  }) =>
    pedir<CobroRegistrado>('/tesoreria/pagos', {
      metodo: 'POST',
      cuerpo: {
        matriculaId: datos.matriculaId,
        monto: datos.monto,
        medioPagoId: datos.medioPagoId,
        referencia: datos.referencia,
        pagadoEn: datos.pagadoEn,
      },
      cabeceras: { 'Idempotency-Key': datos.idempotencyKey },
    }),

  historialPagos: (matriculaId: string, senal?: AbortSignal) =>
    pedir<PagoRecibido[]>(`/tesoreria/historial/${matriculaId}`, { senal }),

  /** El recibo se genera en el servidor y requiere la misma sesión autorizada. */
  /** Anula un cobro: sus cargos vuelven a quedar abiertos y la boleta, anulada. */
  anularPago: (pagoId: string) =>
    pedir<{ anulado: true }>(`/tesoreria/pagos/${pagoId}/anular`, { metodo: 'POST' }),
  descargarComprobante: (comprobanteId: string) =>
    pedir<Blob>(`/tesoreria/comprobantes/${comprobanteId}/descargar`, {
      comoBlob: true,
    }),

  // ── Reportes ──────────────────────────────────────────────
  recaudacion: (senal?: AbortSignal) =>
    pedir<PuntoRecaudacion[]>('/reportes/recaudacion', { senal }),

  tablero: (senal?: AbortSignal) => pedir<TableroAdmin>('/reportes/tablero', { senal }),

  // ── Mensajería ────────────────────────────────────────────
  chats: (senal?: AbortSignal) => pedir<ChatResumen[]>('/mensajeria/chats', { senal }),

  chatsAuditadosDeCuenta: (usuarioId: string, senal?: AbortSignal) =>
    pedir<ChatResumen[]>(`/mensajeria/administracion/cuentas/${usuarioId}/chats`, { senal }),

  mensajesAuditados: (chatId: string, senal?: AbortSignal) =>
    pedir<PaginaCursor<Mensaje>>(`/mensajeria/administracion/chats/${chatId}/mensajes`, { senal }),

  contactos: (senal?: AbortSignal) => pedir<Contacto[]>('/mensajeria/contactos', { senal }),

  /** Abre —o recupera— la conversación directa con alguien. */
  abrirDirecta: (usuarioId: string) =>
    pedir<{ id: string }>('/mensajeria/directas', {
      metodo: 'POST',
      cuerpo: { usuarioId },
    }),

  mensajes: (chatId: string, cursor?: string, senal?: AbortSignal) =>
    pedir<PaginaCursor<Mensaje>>(`/mensajeria/chats/${chatId}/mensajes${q({ cursor })}`, { senal }),

  enviarMensaje: (conversacionId: string, cuerpo: string, archivoIds?: string[]) =>
    pedir<Mensaje>('/mensajeria/mensajes', {
      metodo: 'POST',
      cuerpo: {
        conversacionId,
        cuerpo,
        ...(archivoIds?.length ? { archivoIds } : {}),
      },
    }),

  ajustarChat: (
    chatId: string,
    cambios: { silenciada?: boolean; archivada?: boolean; bloqueada?: boolean }
  ) =>
    pedir<{ ok: true }>(`/mensajeria/chats/${chatId}/preferencias`, {
      metodo: 'POST',
      cuerpo: cambios,
    }),

  marcarChatLeido: (chatId: string) =>
    pedir<void>(`/mensajeria/chats/${chatId}/leido`, { metodo: 'POST' }),

  // ── Notificaciones ────────────────────────────────────────
  notificaciones: (cursor?: string, senal?: AbortSignal) =>
    pedir<PaginaCursor<Notificacion>>(`/notificaciones${q({ cursor })}`, {
      senal,
    }),

  sinLeer: (senal?: AbortSignal) => pedir<{ total: number }>('/notificaciones/sin-leer', { senal }),

  marcarLeida: (id: string) => pedir<void>(`/notificaciones/${id}/leida`, { metodo: 'POST' }),

  marcarTodasLeidas: () => pedir<void>('/notificaciones/leer-todas', { metodo: 'POST' }),

  // ── Comunidad ─────────────────────────────────────────────
  posts: (
    opciones: { categoriaId?: string; orden?: 'reciente' | 'votados'; aulaId?: string } = {},
    senal?: AbortSignal
  ) => pedir<PostResumen[]>(`/comunidad/posts${q(opciones)}`, { senal }),

  post: (id: string, senal?: AbortSignal) =>
    pedir<PostDetalle>(`/comunidad/posts/${id}`, { senal }),

  categoriasForo: (senal?: AbortSignal) =>
    pedir<ForoCategoria[]>('/comunidad/categorias', { senal }),

  /** El aula (o las aulas) desde la que quien pregunta puede ver el foro. */
  miAulaForo: (senal?: AbortSignal) =>
    pedir<{ aulaId: string; nombre: string }[]>('/comunidad/mi-aula', { senal }),

  publicarPost: (datos: {
    titulo: string
    cuerpo: string
    categoriaIds?: string[]
    aulaId?: string
  }) =>
    pedir<{ id: string }>('/comunidad/posts', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  /** Al tema, o con `respondeAId` a otra respuesta del mismo hilo. */
  responderPost: (postId: string, cuerpo: string, respondeAId?: string) =>
    pedir<{ id: string }>(`/comunidad/posts/${postId}/respuestas`, {
      metodo: 'POST',
      cuerpo: respondeAId ? { cuerpo, respondeAId } : { cuerpo },
    }),

  /* ── Moderación del foro: solo el tutor del aula ── */

  fijarPost: (postId: string, fijado: boolean) =>
    pedir<{ fijado: boolean }>(`/comunidad/posts/${postId}/fijar`, {
      metodo: 'POST',
      cuerpo: { fijado },
    }),

  /** Borra el tema con todo su hilo. */
  eliminarPost: (postId: string) =>
    pedir<void>(`/comunidad/posts/${postId}`, { metodo: 'DELETE' }),

  /** Borra la respuesta y lo que cuelga de ella. */
  eliminarRespuesta: (respuestaId: string) =>
    pedir<void>(`/comunidad/respuestas/${respuestaId}`, { metodo: 'DELETE' }),

  /** Vota o retira el voto; el servidor devuelve el total ya actualizado. */
  votar: (objetivoTipo: 'post' | 'respuesta', objetivoId: string, valor: 1 | -1 = 1) =>
    pedir<{ votos: number }>('/comunidad/votos', {
      metodo: 'POST',
      cuerpo: { objetivoTipo, objetivoId, valor },
    }),

  // ── Contenido: el temario ─────────────────────────────────

  /** Unidades y lecciones publicadas de una asignación, con el avance. */
  temario: (asignacionId: string, senal?: AbortSignal) =>
    pedir<TemarioUnidad[]>(`/contenido/temario/${asignacionId}`, { senal }),

  /** El cuerpo de una lección: sus bloques en orden, con los archivos. */
  bloquesDeLeccion: (leccionId: string, senal?: AbortSignal) =>
    pedir<BloqueLeccion[]>(`/contenido/lecciones/${leccionId}/bloques`, {
      senal,
    }),

  marcarLeccion: (leccionId: string, estado: 'pendiente' | 'actual' | 'completada') =>
    pedir<void>(`/contenido/lecciones/${leccionId}/progreso`, {
      metodo: 'POST',
      cuerpo: { estado },
    }),

  // ── Contenido: lo que arma el docente ─────────────────────

  crearUnidad: (datos: { asignacionId: string; titulo: string; numero?: number }) =>
    pedir<{ id: string }>('/contenido/unidades', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  renombrarUnidad: (unidadId: string, titulo: string) =>
    pedir<{ id: string }>(`/contenido/unidades/${unidadId}`, {
      metodo: 'PATCH',
      cuerpo: { titulo },
    }),

  eliminarUnidad: (unidadId: string) =>
    pedir<void>(`/contenido/unidades/${unidadId}`, { metodo: 'DELETE' }),

  crearLeccion: (datos: { unidadId: string; titulo: string; orden?: number }) =>
    pedir<{ id: string }>('/contenido/lecciones', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  editarLeccion: (leccionId: string, cambios: { titulo?: string; orden?: number }) =>
    pedir<{ id: string }>(`/contenido/lecciones/${leccionId}`, {
      metodo: 'PATCH',
      cuerpo: cambios,
    }),

  publicarLeccion: (leccionId: string, publicada: boolean) =>
    pedir<{ id: string; publicadaEn: string | null }>(
      `/contenido/lecciones/${leccionId}/publicar`,
      { metodo: 'POST', cuerpo: { publicada } }
    ),

  eliminarLeccion: (leccionId: string) =>
    pedir<void>(`/contenido/lecciones/${leccionId}`, { metodo: 'DELETE' }),

  agregarBloque: (datos: {
    leccionId: string
    tipo: TipoBloque
    contenido: Record<string, unknown>
    orden?: number
  }) =>
    pedir<{ id: string }>('/contenido/bloques', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  editarBloque: (
    bloqueId: string,
    cambios: { contenido?: Record<string, unknown>; orden?: number }
  ) =>
    pedir<{ id: string }>(`/contenido/bloques/${bloqueId}`, {
      metodo: 'PATCH',
      cuerpo: cambios,
    }),

  eliminarBloque: (bloqueId: string) =>
    pedir<void>(`/contenido/bloques/${bloqueId}`, { metodo: 'DELETE' }),

  /**
   * Reemplaza el cuerpo de una lección por esta secuencia, en este orden.
   *
   * Una llamada y no una por bloque: el alumno nunca ve la lección a medio
   * guardar, y un guardado interrumpido no deja bloques sueltos.
   */
  guardarCuerpoLeccion: (
    leccionId: string,
    bloques: { tipo: TipoBloque; contenido: Record<string, unknown> }[]
  ) =>
    pedir<{ id: string }[]>(`/contenido/lecciones/${leccionId}/bloques`, {
      metodo: 'PUT',
      cuerpo: { bloques },
    }),

  reordenarBloques: (leccionId: string, orden: string[]) =>
    pedir<void>(`/contenido/lecciones/${leccionId}/reordenar`, {
      metodo: 'POST',
      cuerpo: { orden },
    }),

  // ── Entregas del alumno ───────────────────────────────────

  /** Lo que el alumno mandó en una actividad; nulo si aún no entregó. */
  miEntrega: (actividadId: string, senal?: AbortSignal) =>
    pedir<EntregaPropia | null>(`/entregas/mia/${actividadId}`, { senal }),
  miGrupo: (actividadId: string, senal?: AbortSignal) =>
    pedir<EntregaPropia['grupo']>(`/entregas/grupo/${actividadId}`, { senal }),

  /** Consulta de solo lectura de la entrega de un pupilo. */
  entregaDeAlumno: (actividadId: string, alumnoId: string, senal?: AbortSignal) =>
    pedir<EntregaPropia | null>(`/entregas/actividad/${actividadId}/alumno/${alumnoId}`, { senal }),

  /**
   * Envía o reenvía la entrega.
   *
   * Los archivos ya están subidos cuando esto se llama: aquí solo viajan sus
   * identificadores, que es lo que hace que pulsar «entregar» sea inmediato
   * aunque el trabajo pese veinte megas.
   */
  enviarEntrega: (datos: { actividadId: string; texto?: string; archivoIds?: string[] }) =>
    pedir<EntregaPropia>('/entregas', { metodo: 'POST', cuerpo: datos }),

  // ── Avisos del curso ──────────────────────────────────────

  anunciosDeCurso: (asignacionId: string, senal?: AbortSignal) =>
    pedir<AnuncioCurso[]>(`/contenido/anuncios/${asignacionId}`, { senal }),

  /** El índice de avisos, sin cuerpo: lo que pinta el temario. */
  resumenDeAnuncios: (asignacionId: string, senal?: AbortSignal) =>
    pedir<AnuncioResumen[]>(`/contenido/anuncios/${asignacionId}/resumen`, { senal }),

  /** Un aviso completo; se pide al abrirlo. */
  anuncio: (anuncioId: string, senal?: AbortSignal) =>
    pedir<AnuncioCurso>(`/contenido/anuncio/${anuncioId}`, { senal }),

  crearAnuncio: (datos: { asignacionId: string; unidadId?: string; titulo: string; cuerpo?: unknown[] }) =>
    pedir<{ id: string }>('/contenido/anuncios', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  editarAnuncio: (anuncioId: string, cambios: { unidadId?: string | null; titulo?: string; cuerpo?: unknown[] }) =>
    pedir<{ id: string }>(`/contenido/anuncios/${anuncioId}`, {
      metodo: 'PATCH',
      cuerpo: cambios,
    }),

  publicarAnuncio: (anuncioId: string, publicada: boolean) =>
    pedir<{ id: string }>(`/contenido/anuncios/${anuncioId}/publicar`, {
      metodo: 'POST',
      cuerpo: { publicada },
    }),

  eliminarAnuncio: (anuncioId: string) =>
    pedir<void>(`/contenido/anuncios/${anuncioId}`, { metodo: 'DELETE' }),

  marcarAnuncioLeido: (anuncioId: string) =>
    pedir<void>(`/contenido/anuncios/${anuncioId}/leido`, { metodo: 'POST' }),

  // ── La cadena: aula, curso, docente, alumno ───────────────

  /**
   * Da de alta una cuenta con su rol y su perfil.
   *
   * Sin `contrasena` el servidor genera una provisional y obliga a cambiarla
   * al entrar; llega en la respuesta y es la única vez que se puede leer.
   */
  crearCuenta: (datos: {
    nombres: string
    apellidos: string
    email: string
    papel: PapelCuenta
    contrasena?: string
    docTipo?: 'DNI' | 'CE' | 'PASAPORTE'
    docNumero?: string
    telefono?: string
    especialidad?: string
  }) => pedir<CuentaCreada>('/personas/cuentas', { metodo: 'POST', cuerpo: datos }),

  /** Una cuenta con su perfil; es lo que abre la pantalla de edición. */
  cuenta: (usuarioId: string, senal?: AbortSignal) =>
    pedir<DetalleCuenta>(`/personas/cuentas/${usuarioId}`, { senal }),

  /**
   * Cambia los datos de una cuenta.
   *
   * Solo viaja lo que se tocó: omitir un campo lo deja como está, y mandarlo
   * vacío lo borra, que son dos cosas distintas.
   */
  editarCuenta: (usuarioId: string, cambios: CambiosDeCuenta) =>
    pedir<DetalleCuenta>(`/personas/cuentas/${usuarioId}`, {
      metodo: 'PATCH',
      cuerpo: cambios,
    }),

  /**
   * Le pone una contraseña nueva a una cuenta y cierra sus sesiones.
   *
   * Sin `contrasena` la genera el servidor y la devuelve una única vez, así que
   * hay que enseñarla en el acto. En los dos casos la cuenta queda obligada a
   * cambiarla al entrar.
   */
  restablecerContrasena: (usuarioId: string, contrasena?: string) =>
    pedir<{ contrasenaProvisional: string | null }>(
      `/personas/cuentas/${usuarioId}/contrasena`,
      { metodo: 'POST', cuerpo: contrasena ? { contrasena } : {} }
    ),

  /** Vincula un apoderado con un alumno; es lo que da acceso al portal de padres. */
  vincularApoderado: (datos: {
    apoderadoId: string
    alumnoId: string
    parentesco: Parentesco
    esPrincipal?: boolean
  }) => pedir<{ id: string }>('/personas/vinculos', { metodo: 'POST', cuerpo: datos }),
  /** Cierra el vínculo: el apoderado deja de ver al alumno en el acto. */
  desvincularApoderado: (apoderadoId: string, alumnoId: string) =>
    pedir<void>(`/personas/vinculos/${apoderadoId}/${alumnoId}`, { metodo: 'DELETE' }),

  /** Da de alta un curso del plan de estudios. El curso es del grado. */
  crearCurso: (datos: {
    areaId: string
    gradoId: string
    nombre: string
    codigo?: string
    horasSemanales?: number
  }) => pedir<CursoAdmin>('/curriculo/cursos', { metodo: 'POST', cuerpo: datos }),

  /** Las áreas del plan de estudios; llenan los selectores del panel. */
  areasCurriculo: (senal?: AbortSignal) =>
    pedir<AreaCurriculo[]>('/curriculo/areas', { senal }),

  crearArea: (datos: { nombre: string; codigoColor?: string | null }) =>
    pedir<AreaCurriculo>('/curriculo/areas', { metodo: 'POST', cuerpo: datos }),

  editarArea: (areaId: string, cambios: { nombre?: string; codigoColor?: string | null }) =>
    pedir<void>(`/curriculo/areas/${areaId}`, { metodo: 'PATCH', cuerpo: cambios }),

  /** Solo un área sin cursos: con alguno el servidor responde conflicto. */
  borrarArea: (areaId: string) =>
    pedir<void>(`/curriculo/areas/${areaId}`, { metodo: 'DELETE' }),

  /** Todas las áreas vigentes, en el orden nuevo. */
  ordenarAreas: (ids: string[]) =>
    pedir<void>('/curriculo/areas/orden', { metodo: 'POST', cuerpo: { ids } }),

  /**
   * Cambia lo que es del curso: nombre, área, código y horas.
   *
   * El grado no viaja: un curso es de un grado, y moverlo de grado es abrir
   * otro. Tampoco el docente ni los alumnos, que salen de la asignación y de
   * la matrícula.
   */
  /** Elimina un curso que no se dicta en ningún aula. */
  eliminarCurso: (cursoId: string) =>
    pedir<void>(`/curriculo/cursos/${cursoId}`, { metodo: 'DELETE' }),
  editarCurso: (
    cursoId: string,
    cambios: {
      nombre?: string
      areaId?: string
      codigo?: string
      horasSemanales?: number
    }
  ) =>
    pedir<{ id: string }>(`/curriculo/cursos/${cursoId}`, {
      metodo: 'PATCH',
      cuerpo: cambios,
    }),

  /**
   * Un código libre para un curso que aún no existe.
   *
   * Lo propone el servidor porque es el único que sabe cuáles están tomados.
   */
  codigoSugerido: (gradoId: string, nombre: string, senal?: AbortSignal) =>
    pedir<{ codigo: string }>(
      `/curriculo/cursos/codigo-sugerido${q({ gradoId, nombre })}`,
      { senal }
    ),

  /**
   * Los cursos del alumno en sesión, con su docente.
   *
   * Salen de la matrícula y la asignación, no del horario: un curso recién
   * asignado todavía no tiene bloques en el calendario, y derivarlo del
   * horario dejaba al alumno sin ver un curso que ya le habían puesto.
   */
  misCursos: (senal?: AbortSignal) =>
    pedir<AsignacionDeAula[]>('/programacion/mis-cursos', { senal }),

  miBienvenida: (senal?: AbortSignal) =>
    pedir<import('./tipos').EstadoBienvenidaAlumno>('/personas/mi-bienvenida', { senal }),
  guardarMiBienvenida: (datos: import('./tipos').GuardarBienvenidaAlumno) =>
    pedir<import('./tipos').EstadoBienvenidaAlumno>('/personas/mi-bienvenida', { metodo: 'PUT', cuerpo: datos }),

  /** Los cursos de un pupilo; lo pide el portal de padres. */
  cursosDeAlumno: (alumnoId: string, senal?: AbortSignal) =>
    pedir<AsignacionDeAula[]>(`/programacion/cursos/alumno/${alumnoId}`, {
      senal,
    }),

  /**
   * Los cursos que se dictan en un aula, con su docente.
   *
   * Es lo que de verdad relaciona aula, curso y docente. Antes el panel los
   * deducía comparando el nombre del grado, y con eso un curso de 5.º B salía
   * también en 5.º A.
   */
  asignacionesDeAula: (aulaId: string, senal?: AbortSignal) =>
    pedir<AsignacionDeAula[]>(`/programacion/asignaciones/aula/${aulaId}`, {
      senal,
    }),

  /** Pone un bloque en el horario de un aula. */
  agregarBloqueHorario: (datos: {
    aulaId: string
    asignacionId?: string
    diaSemana: number
    horaInicio: string
    horaFin: string
    tipo: 'clase' | 'receso' | 'almuerzo'
    modalidad?: 'presencial' | 'virtual'
    ambiente?: string
  }) => pedir<{ id: string }>('/programacion/bloques', { metodo: 'POST', cuerpo: datos }),

  /** Mueve o cambia un bloque ya puesto. */
  editarBloqueHorario: (
    bloqueId: string,
    cambios: {
      asignacionId?: string | null
      diaSemana?: number
      horaInicio?: string
      horaFin?: string
      tipo?: 'clase' | 'receso' | 'almuerzo'
      modalidad?: 'presencial' | 'virtual'
      ambiente?: string | null
    }
  ) =>
    pedir<{ id: string }>(`/programacion/bloques/${bloqueId}`, {
      metodo: 'PATCH',
      cuerpo: cambios,
    }),

  /** Quita un bloque del horario; lo ya dictado se conserva. */
  eliminarBloqueHorario: (bloqueId: string) =>
    pedir<void>(`/programacion/bloques/${bloqueId}`, { metodo: 'DELETE' }),

  /** Asigna un curso a un aula con un docente. */
  asignarCurso: (datos: {
    cursoId: string
    aulaId: string
    docenteId: string
    anioLectivoId: string
  }) =>
    pedir<{ id: string }>('/programacion/asignaciones', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  /**
   * Cambia el docente de un curso ya asignado.
   *
   * La asignación conserva su id, así que sus actividades, entregas y notas
   * siguen donde estaban: el docente nuevo recibe el curso tal cual.
   */
  /* ── Accesos administrativos (solo la cuenta de dirección) ── */

  /** Las cuentas con algún acceso al panel. */
  administradores: (senal?: AbortSignal) =>
    pedir<AccesoAdministrativo[]>('/personas/administradores', { senal }),

  /** Docentes y apoderados a los que se les puede dar módulos. */
  candidatosAdministracion: (senal?: AbortSignal) =>
    pedir<CandidatoAdministracion[]>('/personas/administradores/candidatos', { senal }),

  /**
   * Deja a una cuenta con exactamente estos módulos; sin ninguno, pierde el
   * acceso al panel. Devuelve cómo quedó, o `null` si ya no tiene acceso.
   */
  asignarAccesos: (usuarioId: string, modulos: ModuloAdmin[]) =>
    pedir<AccesoAdministrativo | null>(`/personas/administradores/${usuarioId}`, {
      metodo: 'PUT',
      cuerpo: { modulos },
    }),

  reasignarDocente: (asignacionId: string, docenteId: string) =>
    pedir<{ id: string }>(`/programacion/asignaciones/${asignacionId}`, {
      metodo: 'PATCH',
      cuerpo: { docenteId },
    }),

  /** Retira un curso de un aula; lo dictado se conserva. */
  retirarAsignacion: (asignacionId: string) =>
    pedir<void>(`/programacion/asignaciones/${asignacionId}`, {
      metodo: 'DELETE',
    }),
}
