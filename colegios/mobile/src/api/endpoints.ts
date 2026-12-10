import type {
  EstadoBienvenidaAlumno,
  GuardarBienvenidaAlumno,
  Actividad,
  AlumnoParaGrupo,
  ActividadDocente,
  ActividadDeTablero,
  ActividadPendiente,
  ActividadResumen,
  AnioLectivo,
  AnuncioCurso,
  AnuncioResumen,
  AnuncioVigente,
  AsignacionDeAula,
  AsistenciaDeCurso,
  BloqueLeccion,
  BloqueVista,
  ChatResumen,
  ClaseDocente,
  ClaseEnVivo,
  ComentariosDeTutoria,
  ConversacionNexa,
  Contacto,
  Cuestionario,
  CuestionarioDocente,
  DefinicionCuestionario,
  DetalleCurso,
  DiaDeAlumno,
  DocenteParaResenar,
  EntregaPropia,
  EntregaRevision,
  EstadoCuenta,
  EstadoTutoria,
  FichaDocente,
  EstadoEncuesta,
  FichaAlumno,
  FilaNomina,
  ForoCategoria,
  FormasDePago,
  IntentoAbierto,
  IntentoEnCurso,
  IntentoRevision,
  Mensaje,
  MensajeNexa,
  MiPerfil,
  MatrizSeccion,
  NotaLibreta,
  OrdenIzipay,
  PagoRecibido,
  PaginaCursor,
  Periodo,
  PostDetalle,
  PostResumen,
  PreferenciasSeguridad,
  PupiloResumen,
  PuntajesResena,
  RedesSociales,
  RespuestaNexa,
  ResumenAsistencia,
  SesionAbierta,
  TemarioUnidad,
  TipoActividad,
  TipoBloque,
} from '@contrato';
import { pedir } from './cliente';

/**
 * Los endpoints que usa la app, con las mismas rutas y tipos que
 * `packages/api/src/endpoints.ts`.
 *
 * Solo entran los que usan los portales de alumnos, profesores y padres: aquí
 * no hay ni habrá rutas de administración ni de gestión de cuentas, y de
 * tesorería solo lo que ve una familia —su estado de cuenta y el pago en
 * línea—. Los tipos vienen de `@contrato`, el mismo archivo que leen los
 * portales web, así que un cambio en el contrato rompe la compilación de los
 * dos lados a la vez.
 */

/** Los portales donde vive Nexa en la app: le habla a cada uno de lo suyo. */
export type PortalNexa = 'alumno' | 'docente' | 'apoderado';

/** Una respuesta de una evaluación, como la espera `/entregas/intentos`. */
export interface RespuestaDeIntento {
  preguntaId: string;
  opcionesIds?: string[];
  texto?: string;
  archivoIds?: string[];
}

export interface RegistroAsistenciaQr {
  alumnoId: string;
  alumno: string;
  aula: string;
  fecha: string;
  horaEntrada: string;
  horaSalida: string | null;
  movimiento: 'entrada' | 'salida';
  estado: 'asistio' | 'tardanza';
  yaRegistrado: boolean;
}

export interface HorarioInstitucional {
  zonaHoraria: string;
  horaEntrada: string | null;
  horaSalida: string | null;
}

const q = (params: Record<string, string | number | undefined>): string => {
  const partes = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return partes.length ? `?${partes.join('&')}` : '';
};

export const api = {
  miBienvenida: (senal?: AbortSignal) =>
    pedir<EstadoBienvenidaAlumno>('/personas/mi-bienvenida', { senal }),
  guardarMiBienvenida: (datos: GuardarBienvenidaAlumno) =>
    pedir<EstadoBienvenidaAlumno>('/personas/mi-bienvenida', { metodo: 'PUT', cuerpo: datos }),
  /* ── Comunes ─────────────────────────────────────────────── */
  anioActivo: (senal?: AbortSignal) =>
    pedir<{ anio: AnioLectivo; periodos: Periodo[] }>('/institucion/anio-activo', { senal }),

  miHorario: (senal?: AbortSignal) =>
    pedir<BloqueVista[]>('/programacion/horario/mio', { senal }),

  registrarAsistenciaQr: (contenido: string, movimiento: 'entrada' | 'salida' = 'entrada') =>
    pedir<RegistroAsistenciaQr>('/asistencia/registrar-qr', {
      metodo: 'POST', cuerpo: { contenido, movimiento },
    }),

  horarioAsistencia: (senal?: AbortSignal) =>
    pedir<HorarioInstitucional>('/asistencia/horario-institucional', { senal }),

  clasesEnVivo: (senal?: AbortSignal) => pedir<ClaseEnVivo[]>('/clases/en-vivo', { senal }),

  anunciosVigentes: (senal?: AbortSignal) =>
    pedir<AnuncioVigente[]>('/cartelera/vigentes', { senal }),

  /* ── Nexa ────────────────────────────────────────────────── */
  conversacionesNexa: (portal: PortalNexa, estado: 'activas' | 'archivadas', senal?: AbortSignal) =>
    pedir<ConversacionNexa[]>(`/nexa/conversaciones?portal=${portal}&estado=${estado}`, { senal }),

  mensajesNexa: (conversacionId: string, senal?: AbortSignal) =>
    pedir<MensajeNexa[]>(`/nexa/conversaciones/${conversacionId}/mensajes`, { senal }),

  preguntarANexa: (datos: { portal: PortalNexa; texto: string; conversacionNexaId?: string }, senal?: AbortSignal) =>
    pedir<RespuestaNexa>('/nexa/preguntas', { metodo: 'POST', cuerpo: datos, senal }),

  /* ── Perfil y cuenta ─────────────────────────────────────── */
  miFicha: (senal?: AbortSignal) => pedir<FichaAlumno>('/personas/mi-ficha', { senal }),

  miFichaDocente: (senal?: AbortSignal) => pedir<FichaDocente>('/personas/mi-ficha-docente', { senal }),

  miPerfil: (senal?: AbortSignal) => pedir<MiPerfil>('/personas/mi-perfil', { senal }),

  actualizarMiPerfil: (cambios: {
    biografia?: string;
    redes?: RedesSociales;
    fechaNacimiento?: string | null;
    direccion?: string | null;
    distrito?: string | null;
  }) => pedir<MiPerfil>('/personas/mi-perfil', { metodo: 'PATCH', cuerpo: cambios }),

  actualizarMiAvatar: (archivoId: string) =>
    pedir<{ avatarUrl: string }>('/personas/mi-perfil/avatar', {
      metodo: 'PATCH',
      cuerpo: { archivoId },
    }),

  cambiarContrasena: (actual: string, nueva: string) =>
    pedir<void>('/auth/cambiar-contrasena', { metodo: 'POST', cuerpo: { actual, nueva } }),

  seguridadCuenta: (senal?: AbortSignal) =>
    pedir<PreferenciasSeguridad>('/auth/seguridad', { senal }),

  cambiarDosPasos: (activo: boolean, contrasena?: string) =>
    pedir<PreferenciasSeguridad>('/auth/seguridad/dos-pasos', {
      metodo: 'PUT',
      cuerpo: { activo, ...(contrasena ? { contrasena } : {}) },
    }),

  cambiarAvisosInicioSesion: (activo: boolean) =>
    pedir<PreferenciasSeguridad>('/auth/seguridad/avisos', { metodo: 'PUT', cuerpo: { activo } }),

  sesionesAbiertas: (senal?: AbortSignal) =>
    pedir<SesionAbierta[]>('/auth/sesiones', { senal }),

  cerrarSesionAbierta: (id: string) => pedir<void>(`/auth/sesiones/${id}`, { metodo: 'DELETE' }),

  cerrarOtrasSesiones: () =>
    pedir<{ cerradas: number }>('/auth/sesiones/cerrar-otras', { metodo: 'POST' }),

  /* ── Alumno: cursos, actividades y notas ─────────────────── */
  misCursos: (senal?: AbortSignal) =>
    pedir<AsignacionDeAula[]>('/programacion/mis-cursos', { senal }),

  misPendientes: (senal?: AbortSignal) =>
    pedir<ActividadPendiente[]>('/actividades/mis-pendientes', { senal }),

  resumenDeActividades: (asignacionId: string, senal?: AbortSignal) =>
    pedir<ActividadResumen[]>(`/actividades/asignacion/${asignacionId}/resumen`, { senal }),

  actividad: (actividadId: string, senal?: AbortSignal) =>
    pedir<Actividad>(`/actividades/${actividadId}`, { senal }),

  libreta: (alumnoId: string, periodoId: string, senal?: AbortSignal) =>
    pedir<NotaLibreta[]>(`/calificacion/libreta/${alumnoId}${q({ periodoId })}`, { senal }),

  detalleNotas: (alumnoId: string, periodoId: string, senal?: AbortSignal) =>
    pedir<DetalleCurso[]>(`/calificacion/detalle/${alumnoId}${q({ periodoId })}`, { senal }),

  diasDeAsistencia: (alumnoId: string, desde: string, hasta: string, senal?: AbortSignal) =>
    pedir<DiaDeAlumno[]>(`/asistencia/dias/${alumnoId}${q({ desde, hasta })}`, { senal }),

  asistenciaPorCurso: (alumnoId: string, desde: string, hasta: string, senal?: AbortSignal) =>
    pedir<AsistenciaDeCurso[]>(`/asistencia/por-curso/${alumnoId}${q({ desde, hasta })}`, {
      senal,
    }),

  /* ── Contenido del curso ─────────────────────────────────── */
  temario: (asignacionId: string, senal?: AbortSignal) =>
    pedir<TemarioUnidad[]>(`/contenido/temario/${asignacionId}`, { senal }),

  bloquesDeLeccion: (leccionId: string, senal?: AbortSignal) =>
    pedir<BloqueLeccion[]>(`/contenido/lecciones/${leccionId}/bloques`, { senal }),

  marcarLeccion: (leccionId: string, estado: 'pendiente' | 'actual' | 'completada') =>
    pedir<void>(`/contenido/lecciones/${leccionId}/progreso`, { metodo: 'POST', cuerpo: { estado } }),

  resumenDeAnuncios: (asignacionId: string, senal?: AbortSignal) =>
    pedir<AnuncioResumen[]>(`/contenido/anuncios/${asignacionId}/resumen`, { senal }),

  anuncio: (anuncioId: string, senal?: AbortSignal) =>
    pedir<AnuncioCurso>(`/contenido/anuncio/${anuncioId}`, { senal }),

  marcarAnuncioLeido: (anuncioId: string) =>
    pedir<void>(`/contenido/anuncios/${anuncioId}/leido`, { metodo: 'POST' }),

  /* ── Entregas y evaluaciones ─────────────────────────────── */
  miEntrega: (actividadId: string, senal?: AbortSignal) =>
    pedir<EntregaPropia | null>(`/entregas/mia/${actividadId}`, { senal }),
  miGrupo: (actividadId: string, senal?: AbortSignal) =>
    pedir<EntregaPropia['grupo']>(`/entregas/grupo/${actividadId}`, { senal }),

  enviarEntrega: (datos: { actividadId: string; texto?: string; archivoIds?: string[] }) =>
    pedir<EntregaPropia>('/entregas', { metodo: 'POST', cuerpo: datos }),

  cuestionario: (actividadId: string, senal?: AbortSignal) =>
    pedir<Cuestionario>(`/actividades/${actividadId}/cuestionario`, { senal }),

  iniciarIntento: (actividadId: string) =>
    pedir<IntentoAbierto>(`/entregas/actividades/${actividadId}/intento`, { metodo: 'POST' }),

  intentoEnCurso: (actividadId: string, senal?: AbortSignal) =>
    pedir<IntentoEnCurso | null>(`/entregas/actividades/${actividadId}/intento-en-curso`, {
      senal,
    }),

  guardarRespuesta: (intentoId: string, respuesta: RespuestaDeIntento) =>
    pedir<void>(`/entregas/intentos/${intentoId}/respuestas`, { metodo: 'POST', cuerpo: respuesta }),

  enviarIntento: (intentoId: string, respuestas: RespuestaDeIntento[]) =>
    pedir<IntentoAbierto>(`/entregas/intentos/${intentoId}/enviar`, {
      metodo: 'POST',
      cuerpo: { respuestas },
    }),

  intentoDe: (actividadId: string, alumnoId: string, senal?: AbortSignal, numero?: number) =>
    pedir<IntentoRevision | null>(
      `/entregas/actividad/${actividadId}/alumno/${alumnoId}/intento${
        numero === undefined ? '' : `?numero=${numero}`
      }`,
      { senal },
    ),

  /* ── Mensajería ──────────────────────────────────────────── */
  chats: (senal?: AbortSignal) => pedir<ChatResumen[]>('/mensajeria/chats', { senal }),

  contactos: (senal?: AbortSignal) => pedir<Contacto[]>('/mensajeria/contactos', { senal }),

  abrirDirecta: (usuarioId: string) =>
    pedir<{ id: string }>('/mensajeria/directas', { metodo: 'POST', cuerpo: { usuarioId } }),

  mensajes: (chatId: string, cursor?: string, senal?: AbortSignal) =>
    pedir<PaginaCursor<Mensaje>>(`/mensajeria/chats/${chatId}/mensajes${q({ cursor })}`, { senal }),

  enviarMensaje: (conversacionId: string, cuerpo: string, archivoIds?: string[]) =>
    pedir<Mensaje>('/mensajeria/mensajes', {
      metodo: 'POST',
      cuerpo: { conversacionId, cuerpo, ...(archivoIds?.length ? { archivoIds } : {}) },
    }),

  ajustarChat: (
    chatId: string,
    cambios: { silenciada?: boolean; archivada?: boolean; bloqueada?: boolean },
  ) =>
    pedir<{ ok: true }>(`/mensajeria/chats/${chatId}/preferencias`, {
      metodo: 'POST',
      cuerpo: cambios,
    }),

  marcarChatLeido: (chatId: string) =>
    pedir<void>(`/mensajeria/chats/${chatId}/leido`, { metodo: 'POST' }),

  /* ── Foro ────────────────────────────────────────────────── */
  posts: (
    opciones: { categoriaId?: string; orden?: 'reciente' | 'votados'; aulaId?: string } = {},
    senal?: AbortSignal,
  ) => pedir<PostResumen[]>(`/comunidad/posts${q(opciones)}`, { senal }),

  post: (id: string, senal?: AbortSignal) => pedir<PostDetalle>(`/comunidad/posts/${id}`, { senal }),

  categoriasForo: (senal?: AbortSignal) =>
    pedir<ForoCategoria[]>('/comunidad/categorias', { senal }),

  /** Las aulas de las que es alumno o tutor: sin ninguna, no hay foro. */
  miAulaForo: (senal?: AbortSignal) =>
    pedir<{ aulaId: string; nombre: string }[]>('/comunidad/mi-aula', { senal }),

  publicarPost: (datos: { titulo: string; cuerpo: string; categoriaIds?: string[]; aulaId?: string }) =>
    pedir<{ id: string }>('/comunidad/posts', { metodo: 'POST', cuerpo: datos }),

  responderPost: (postId: string, cuerpo: string, respondeAId?: string) =>
    pedir<{ id: string }>(`/comunidad/posts/${postId}/respuestas`, {
      metodo: 'POST',
      cuerpo: respondeAId ? { cuerpo, respondeAId } : { cuerpo },
    }),

  fijarPost: (postId: string, fijado: boolean) =>
    pedir<{ fijado: boolean }>(`/comunidad/posts/${postId}/fijar`, { metodo: 'POST', cuerpo: { fijado } }),

  eliminarPost: (postId: string) => pedir<void>(`/comunidad/posts/${postId}`, { metodo: 'DELETE' }),

  eliminarRespuesta: (respuestaId: string) =>
    pedir<void>(`/comunidad/respuestas/${respuestaId}`, { metodo: 'DELETE' }),

  votar: (objetivoTipo: 'post' | 'respuesta', objetivoId: string, valor: 1 | -1 = 1) =>
    pedir<{ votos: number }>('/comunidad/votos', {
      metodo: 'POST',
      cuerpo: { objetivoTipo, objetivoId, valor },
    }),

  /* ── Reseñas a los docentes ──────────────────────────────── */
  estadoEncuesta: (senal?: AbortSignal) => pedir<EstadoEncuesta>('/resenas/estado', { senal }),

  docentesParaResenar: (senal?: AbortSignal) =>
    pedir<DocenteParaResenar[]>('/resenas/mis-docentes', { senal }),

  guardarResena: (
    datos: PuntajesResena & {
      asignacionId: string;
      fortalezas?: string;
      mejoras?: string;
      comentario?: string;
    },
  ) => pedir<void>('/resenas', { metodo: 'POST', cuerpo: datos }),

  /* ── Docente: clases, actividades y entregas ─────────────── */
  misClases: (senal?: AbortSignal) =>
    pedir<ClaseDocente[]>('/programacion/mis-clases', { senal }),

  misActividadesDocente: (senal?: AbortSignal) =>
    pedir<ActividadDocente[]>('/actividades/mis-clases', { senal }),

  actividadesDeAsignacion: (asignacionId: string, senal?: AbortSignal) =>
    pedir<Actividad[]>(`/actividades/asignacion/${asignacionId}`, { senal }),
  alumnosParaGrupos: (asignacionId: string, senal?: AbortSignal) =>
    pedir<AlumnoParaGrupo[]>(`/actividades/asignacion/${asignacionId}/alumnos-para-grupos`, { senal }),

  /** Las actividades de una sección con sus conteos de entregas. */
  tableroDeAsignacion: (asignacionId: string, senal?: AbortSignal) =>
    pedir<ActividadDeTablero[]>(`/actividades/asignacion/${asignacionId}/tablero`, { senal }),

  /** La nómina del aula con la entrega de cada alumno: también quien no entregó. */
  entregasDe: (actividadId: string, senal?: AbortSignal) =>
    pedir<EntregaRevision[]>(`/entregas/actividad/${actividadId}`, { senal }),

  detalleEntrega: (entregaId: string, senal?: AbortSignal) =>
    pedir<EntregaPropia | null>(`/entregas/${entregaId}/detalle`, { senal }),

  nomina: (aulaId: string, senal?: AbortSignal) =>
    pedir<FilaNomina[]>(`/matricula/aulas/${aulaId}/nomina`, { senal }),

  calificar: (datos: {
    entregaId: string;
    nota: number;
    retroalimentacion?: string;
    criteriosCumplidos?: string[];
  }) => pedir<{ id: string }>('/calificacion', { metodo: 'POST', cuerpo: datos }),
  calificarGrupo: (datos: { actividadId: string; grupoId: string; notas: { alumnoId: string; nota: number }[]; retroalimentacion?: string; criteriosCumplidos?: string[] }) =>
    pedir<void>('/calificacion/grupo', { metodo: 'POST', cuerpo: datos }),

  /** Abre la reunión de Meet de la clase; si ya hay una vigente, devuelve esa. */
  crearClaseEnVivo: (asignacionId: string) =>
    pedir<ClaseEnVivo>('/clases', { metodo: 'POST', cuerpo: { asignacionId } }),

  crearActividad: (datos: {
    asignacionId: string;
    tipo: TipoActividad;
    titulo: string;
    unidadId?: string;
    consigna?: unknown[];
    puntajeMax?: number;
    abreEn?: string;
    cierraEn?: string;
  }) => pedir<Actividad>('/actividades', { metodo: 'POST', cuerpo: datos }),

  /** Las fechas admiten `null` para quitarlas; omitirlas es dejarlas como están. */
  editarActividad: (
    actividadId: string,
    cambios: {
      titulo?: string;
      consigna?: unknown[];
      puntajeMax?: number;
      unidadId?: string | null;
      abreEn?: string | null;
      cierraEn?: string | null;
    },
  ) => pedir<Actividad>(`/actividades/${actividadId}`, { metodo: 'PATCH', cuerpo: cambios }),

  eliminarActividad: (actividadId: string) =>
    pedir<void>(`/actividades/${actividadId}`, { metodo: 'DELETE' }),

  publicarActividad: (actividadId: string, publicada = true) =>
    pedir<Actividad>(`/actividades/${actividadId}/${publicada ? 'publicar' : 'despublicar'}`, {
      metodo: 'POST',
    }),

  /** El cuestionario con la clave; solo para el docente que lo redactó. */
  cuestionarioDocente: (actividadId: string, senal?: AbortSignal) =>
    pedir<CuestionarioDocente | null>(`/actividades/${actividadId}/evaluacion`, { senal }),

  guardarCuestionario: (actividadId: string, datos: DefinicionCuestionario) =>
    pedir<{ evaluacionId: string; preguntas: number }>(`/actividades/${actividadId}/evaluacion`, {
      metodo: 'PUT',
      cuerpo: datos,
    }),

  /* ── Docente: temario y avisos ───────────────────────────── */
  crearUnidad: (datos: { asignacionId: string; titulo: string; numero?: number }) =>
    pedir<{ id: string }>('/contenido/unidades', { metodo: 'POST', cuerpo: datos }),

  renombrarUnidad: (unidadId: string, titulo: string) =>
    pedir<{ id: string }>(`/contenido/unidades/${unidadId}`, { metodo: 'PATCH', cuerpo: { titulo } }),

  eliminarUnidad: (unidadId: string) =>
    pedir<void>(`/contenido/unidades/${unidadId}`, { metodo: 'DELETE' }),

  crearLeccion: (datos: { unidadId: string; titulo: string; orden?: number }) =>
    pedir<{ id: string }>('/contenido/lecciones', { metodo: 'POST', cuerpo: datos }),

  editarLeccion: (leccionId: string, cambios: { titulo?: string; orden?: number }) =>
    pedir<{ id: string }>(`/contenido/lecciones/${leccionId}`, { metodo: 'PATCH', cuerpo: cambios }),

  publicarLeccion: (leccionId: string, publicada: boolean) =>
    pedir<{ id: string; publicadaEn: string | null }>(`/contenido/lecciones/${leccionId}/publicar`, {
      metodo: 'POST',
      cuerpo: { publicada },
    }),

  eliminarLeccion: (leccionId: string) =>
    pedir<void>(`/contenido/lecciones/${leccionId}`, { metodo: 'DELETE' }),

  /** Reemplaza el cuerpo entero en una llamada: nadie ve la lección a medio guardar. */
  guardarCuerpoLeccion: (
    leccionId: string,
    bloques: { tipo: TipoBloque; contenido: Record<string, unknown> }[],
  ) =>
    pedir<{ id: string }[]>(`/contenido/lecciones/${leccionId}/bloques`, {
      metodo: 'PUT',
      cuerpo: { bloques },
    }),

  anunciosDeCurso: (asignacionId: string, senal?: AbortSignal) =>
    pedir<AnuncioCurso[]>(`/contenido/anuncios/${asignacionId}`, { senal }),

  crearAnuncio: (datos: { asignacionId: string; unidadId?: string; titulo: string; cuerpo?: unknown[] }) =>
    pedir<{ id: string }>('/contenido/anuncios', { metodo: 'POST', cuerpo: datos }),

  editarAnuncio: (
    anuncioId: string,
    cambios: { unidadId?: string | null; titulo?: string; cuerpo?: unknown[] },
  ) => pedir<{ id: string }>(`/contenido/anuncios/${anuncioId}`, { metodo: 'PATCH', cuerpo: cambios }),

  publicarAnuncio: (anuncioId: string, publicada: boolean) =>
    pedir<{ id: string }>(`/contenido/anuncios/${anuncioId}/publicar`, {
      metodo: 'POST',
      cuerpo: { publicada },
    }),

  eliminarAnuncio: (anuncioId: string) =>
    pedir<void>(`/contenido/anuncios/${anuncioId}`, { metodo: 'DELETE' }),

  /* ── Docente: calificaciones ─────────────────────────────── */
  matrizNotas: (asignacionId: string, periodoId: string, senal?: AbortSignal) =>
    pedir<MatrizSeccion>(`/calificacion/matriz/${asignacionId}${q({ periodoId })}`, { senal }),

  crearCompetencia: (datos: { cursoId: string; descripcion: string }) =>
    pedir<{ id: string; descripcion: string }>('/curriculo/competencias', { metodo: 'POST', cuerpo: datos }),

  editarCompetencia: (id: string, datos: { descripcion: string }) =>
    pedir<void>(`/curriculo/competencias/${id}`, { metodo: 'PATCH', cuerpo: datos }),

  borrarCompetencia: (id: string) => pedir<void>(`/curriculo/competencias/${id}`, { metodo: 'DELETE' }),

  crearCriterio: (datos: { competenciaId: string; descripcion: string }) =>
    pedir<{ id: string; descripcion: string }>('/curriculo/criterios', { metodo: 'POST', cuerpo: datos }),

  editarCriterio: (id: string, datos: { descripcion: string }) =>
    pedir<void>(`/curriculo/criterios/${id}`, { metodo: 'PATCH', cuerpo: datos }),

  borrarCriterio: (id: string) => pedir<void>(`/curriculo/criterios/${id}`, { metodo: 'DELETE' }),

  cambiarTareasEnPromedio: (asignacionId: string, incluir: boolean) =>
    pedir<{ incluidas: boolean }>('/calificacion/tareas-en-promedio', {
      metodo: 'PUT',
      cuerpo: { asignacionId, incluir },
    }),

  /** Manda el código al correo del docente; la nota manual solo se guarda con él. */
  solicitarConfirmacionNotas: () => pedir<void>('/calificacion/confirmacion-otp', { metodo: 'POST' }),

  verificarConfirmacionNotas: (datos: { codigo: string; asignacionId: string; periodoId: string }) =>
    pedir<{ autorizacion: string }>('/calificacion/confirmacion-otp/verificar', {
      metodo: 'POST',
      cuerpo: datos,
    }),

  registrarNotaManual: (datos: {
    asignacionId: string;
    alumnoId: string;
    criterioId: string;
    periodoId: string;
    nota: number;
    autorizacionOtp: string;
  }) => pedir<void>('/calificacion/nota-manual', { metodo: 'POST', cuerpo: datos }),

  /* ── Docente: tutoría ────────────────────────────────────── */
  estadoTutoria: (senal?: AbortSignal) => pedir<EstadoTutoria>('/tutoria/estado', { senal }),

  comentariosTutoria: (periodoId?: string, senal?: AbortSignal) =>
    pedir<ComentariosDeTutoria>(`/tutoria/comentarios${q({ periodoId })}`, { senal }),

  /** Quién lo escribe no viaja: el servidor lo toma del token. */
  guardarComentarioTutoria: (datos: { alumnoId: string; periodoId: string; comentario: string }) =>
    pedir<{ actualizadoEn: string }>('/tutoria/comentarios', { metodo: 'PUT', cuerpo: datos }),

  /* ── Apoderado: el portal se lee desde un hijo ───────────── */
  misPupilos: (senal?: AbortSignal) => pedir<PupiloResumen[]>('/personas/mis-pupilos', { senal }),

  cursosDeAlumno: (alumnoId: string, senal?: AbortSignal) =>
    pedir<AsignacionDeAula[]>(`/programacion/cursos/alumno/${alumnoId}`, { senal }),

  horarioDeAlumno: (alumnoId: string, senal?: AbortSignal) =>
    pedir<BloqueVista[]>(`/programacion/horario/alumno/${alumnoId}`, { senal }),

  resumenAsistencia: (alumnoId: string, desde: string, hasta: string, senal?: AbortSignal) =>
    pedir<ResumenAsistencia>(`/asistencia/resumen/${alumnoId}${q({ desde, hasta })}`, { senal }),

  /** La entrega de un pupilo, en modalidad de consulta: el apoderado no entrega. */
  entregaDeAlumno: (actividadId: string, alumnoId: string, senal?: AbortSignal) =>
    pedir<EntregaPropia | null>(`/entregas/actividad/${actividadId}/alumno/${alumnoId}`, { senal }),

  /* ── Apoderado: pensiones ────────────────────────────────── */
  estadoCuenta: (matriculaId: string, senal?: AbortSignal) =>
    pedir<EstadoCuenta>(`/tesoreria/estado-cuenta/${matriculaId}`, { senal }),

  historialPagos: (matriculaId: string, senal?: AbortSignal) =>
    pedir<PagoRecibido[]>(`/tesoreria/historial/${matriculaId}`, { senal }),

  formasDePago: (senal?: AbortSignal) => pedir<FormasDePago>('/tesoreria/formas-de-pago', { senal }),

  /** Abre una orden en Izipay para pagar un cargo; el importe lo pone el servidor. */
  crearOrdenIzipay: (datos: { matriculaId: string; cargoId: string }) =>
    pedir<OrdenIzipay>('/tesoreria/pasarela/izipay/orden', { metodo: 'POST', cuerpo: datos }),

  /** El resultado firmado que entrega el formulario de Izipay. */
  retornoIzipay: (respuesta: { 'kr-answer': string; 'kr-hash': string; 'kr-hash-algorithm'?: string }) =>
    pedir<{ estado: 'pagado' | 'rechazado' | 'pendiente' }>('/tesoreria/pasarela/izipay/retorno', {
      metodo: 'POST',
      cuerpo: respuesta,
    }),

  estadoOrdenIzipay: (ordenId: string) =>
    pedir<{ estado: 'pagado' | 'rechazado' | 'pendiente' }>(
      `/tesoreria/pasarela/izipay/orden/${encodeURIComponent(ordenId)}/estado`,
    ),
};
