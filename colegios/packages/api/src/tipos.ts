import type { Archivo } from './archivos'

/**
 * Formas que devuelve el backend.
 *
 * Se declaran aquí y no se importan del backend porque el portal no debe
 * depender de las entidades de TypeORM: esas llevan relaciones, columnas de
 * auditoría y decoradores que no viajan por el cable. Lo que se declara aquí
 * es el contrato HTTP, que es lo único que ambos lados comparten de verdad.
 */

/* Con eñe: es lo que guarda la base —`CHECK (turno IN ('mañana','tarde'))`— y
   lo que llega en la respuesta. Sin ella, la comparación en el panel de
   administración no casaba nunca con lo que venía del servidor. */
export type Turno = 'mañana' | 'tarde'
export type TipoActividad = 'tarea_calificada' | 'tarea_libre' | 'evaluacion' | 'foro'
export type EstadoAsistencia = 'asistio' | 'tardanza' | 'falta' | 'justificado'
export type EstadoCargo = 'pendiente' | 'parcial' | 'pagado' | 'vencido' | 'anulado'

/** En qué divide el colegio su año; lo elige en Configuración. */
export type TipoPeriodo = 'bimestre' | 'trimestre' | 'semestre'

export interface AnioLectivo {
  id: string
  anio: number
  iniciaEn: string
  terminaEn: string
  estado: string
  tipoPeriodo: TipoPeriodo
}

/* ── Cartelera ───────────────────────────────────────────── */

/** `tarjeta`: imagen, título, texto y botón. `imagen`: solo el cartel. */
export type DisenoAnuncio = 'tarjeta' | 'imagen'

/**
 * Dónde iba la imagen en la tarjeta antes de que cada pieza se ubicara por su
 * cuenta. Se conserva en la base, pero la tarjeta ya no la usa.
 */
export type PosicionImagenAnuncio = 'izquierda' | 'derecha' | 'fondo'

/** Un anuncio de la cartelera: el mismo para alumnos y docentes. */
export interface AnuncioVigente {
  id: string
  diseno: DisenoAnuncio
  posicionImagen: PosicionImagenAnuncio
  titulo: string
  descripcion: string
  textoBoton: string | null
  /** `https://…` abre otra pestaña; `/ruta` navega dentro del portal. */
  enlace: string | null
  imagenArchivoId: string | null
  /**
   * Dónde va cada pieza: 0–100 en cada eje, sobre el espacio libre del
   * anuncio —0 pegada al borde izquierdo o superior, 100 al opuesto—. El
   * botón se ubica en los dos diseños; la imagen y el texto, en la tarjeta.
   */
  botonX: number
  botonY: number
  imagenX: number
  imagenY: number
  /** Alto de la imagen de la tarjeta, en % del alto útil del anuncio (20–100). */
  imagenTam: number
  textoX: number
  textoY: number
  /** Ancho del bloque de título y descripción, en % del ancho del anuncio (20–100). */
  textoAncho: number
  /** El difuminado de la tarjeta. `#rrggbb`; nulo es el azul del proyecto. */
  fondoColor: string | null
  /** Opacidad del color en su foco (0–100). */
  fondoIntensidad: number
  /** Hasta dónde llega, en % del ancho del anuncio (10–100). */
  fondoAlcance: number
  /** 0 es un borde marcado; 100 se funde desde el foco. */
  fondoSuavidad: number
  /** Dónde nace el color, 0–100 en cada eje. */
  fondoX: number
  fondoY: number
}

export type EstadoAnuncio = 'publicado' | 'programado' | 'vencido' | 'pausado'

/** Un anuncio como lo administra el panel: con vigencia, audiencia y estado. */
export interface AnuncioAdmin extends AnuncioVigente {
  desde: string
  /** Nulo es «sin fecha de fin». */
  hasta: string | null
  activo: boolean
  orden: number
  estado: EstadoAnuncio
}

export interface DatosAnuncio {
  diseno: DisenoAnuncio
  posicionImagen: PosicionImagenAnuncio
  titulo: string
  descripcion: string
  textoBoton: string | null
  enlace: string | null
  imagenArchivoId: string | null
  botonX: number
  botonY: number
  imagenX: number
  imagenY: number
  imagenTam: number
  textoX: number
  textoY: number
  textoAncho: number
  fondoColor: string | null
  fondoIntensidad: number
  fondoAlcance: number
  fondoSuavidad: number
  fondoX: number
  fondoY: number
  desde: string
  hasta: string | null
  activo: boolean
}

/* ── Clases en vivo ──────────────────────────────────────── */

/** La reunión de Google Meet que un docente abrió para una asignación. */
export interface ClaseEnVivo {
  id: string
  asignacionId: string
  titulo: string
  /** ISO 8601. */
  iniciaEn: string
  terminaEn: string
  meetUrl: string
}

/**
 * La conexión del colegio con su Google Workspace: con ella las clases en vivo
 * se crean en el calendario del docente, que queda como anfitrión.
 */
export interface EstadoGoogleWorkspace {
  /** Si Kooaly tiene configurada su cuenta de servicio en el servidor. */
  disponible: boolean
  /** El ID de cliente que se pega en la consola de Google del colegio. */
  clienteId: string | null
  /** Los permisos, en el orden en que se pegan. */
  permisos: string[]
  dominio: string | null
  /** ISO 8601: la última prueba de conexión que salió bien. */
  verificadoEn: string | null
  /** El último fallo al crear una clase con el Workspace del colegio. */
  ultimoError: string | null
  ultimoErrorEn: string | null
  docentes: { total: number; conDominio: number }
}

export type MotivoFalloGoogle =
  | 'sin-autorizacion'
  | 'usuario-no-existe'
  | 'servicio-desactivado'
  | 'api-deshabilitada'
  | 'sin-meet'
  | 'desconocido'

export interface ResultadoPruebaGoogle {
  ok: boolean
  /** La cuenta con que se probó. */
  correo: string
  mensaje: string
  motivo?: MotivoFalloGoogle
  verificadoEn: string | null
}

/* ── Tutoría ─────────────────────────────────────────────── */

/** El periodo cuya ventana de comentarios está abierta (los 7 días previos al cierre). */
export interface VentanaComentarios {
  periodoId: string
  numero: number
  nombre: string
  terminaEn: string
  /** Días que faltan para el cierre, contados a la medianoche de hoy. */
  diasRestantes: number
  calculadoPara: string
}

export interface EstadoTutoria {
  /** ¿Es tutor de alguna aula este año? */
  tutor: boolean
  /** Nula fuera de los 7 días previos al cierre del periodo en curso. */
  ventana: VentanaComentarios | null
  aulas: { id: string; nombre: string; alumnos: number; escritos: number }[]
}

export interface ComentarioDeAlumno {
  alumnoId: string
  codigo: string
  nombres: string
  apellidos: string
  /** Foto privada, resuelta por el portal con una descarga autenticada. */
  avatarUrl: string | null
  comentario: string
  actualizadoEn: string | null
}

export interface ComentariosDeTutoria {
  periodo: { id: string; nombre: string; terminaEn: string }
  /** Se puede escribir: la ventana de este periodo está abierta hoy. */
  abierta: boolean
  aulas: { id: string; nombre: string; alumnos: ComentarioDeAlumno[] }[]
}

/** Un periodo en Configuración: con lo que cuelga de él. */
export interface PeriodoConfigurable {
  id: string
  numero: number
  nombre: string
  iniciaEn: string
  terminaEn: string
  cerradoEn: string | null
  /** Actividades y notas registradas en él: con alguna, no se puede quitar. */
  registros: number
}

export interface CalendarioConfigurable {
  anioLectivoId: string
  anio: number
  tipo: TipoPeriodo
  periodos: PeriodoConfigurable[]
}

export interface Periodo {
  id: string
  numero: number
  nombre: string
  iniciaEn: string
  terminaEn: string
  cerradoEn: string | null
}

export interface BloqueVista {
  id: string
  diaSemana: number
  horaInicio: string
  horaFin: string
  tipo: string
  modalidad: 'presencial' | 'virtual'
  ambiente: string | null
  cursoNombre: string | null
  docenteNombres: string | null
  aulaNombre: string | null
  asignacionId: string | null
}

export type EstadoEntrega = 'pendiente' | 'entregada' | 'tarde' | 'corregida'

/**
 * Una fila de la lista de revisión del docente: un alumno de la sección.
 *
 * Sale de la nómina del aula, no de las entregas, así que aparece también
 * quien no entregó —que es a quien el docente suele estar buscando—. Sin
 * entrega, `entregaId` es nulo y el estado es `pendiente`.
 */
export interface EntregaRevision {
  entregaId: string | null
  alumnoId: string
  nombres: string
  apellidos: string
  codigo: string
  estado: EstadoEntrega
  entregadoEn: string | null
  /** La nota puesta, o null si aún no se corrigió. */
  nota: number | null
  /** Lo que sacó la parte de alternativas, cuando es una evaluación. */
  puntajeIntento: number | null
  /** Foto privada, resuelta por el portal con una descarga autenticada. */
  avatarUrl: string | null
  grupoId: string | null
  grupoNombre: string | null
  lider: boolean
  presentadoPorAlumnoId: string | null
}

export interface GrupoTarea {
  id: string
  nombre: string
  liderAlumnoId: string
  alumnoIds: string[]
}

export interface AlumnoParaGrupo {
  alumnoId: string
  nombres: string
  apellidos: string
  codigo: string
}

export type TipoPregunta = 'opcion' | 'texto' | 'archivo'

/** Una pregunta tal como se le sirve al alumno: sin decir cuál es la correcta. */
export interface PreguntaCuestionario {
  id: string
  tipo: TipoPregunta
  enunciado: string
  ayuda: string | null
  multiple: boolean
  puntaje: number
  opciones: { id: string; texto: string }[]
  /** Material del enunciado: imágenes o archivos para ver o descargar. */
  archivos: Archivo[]
}

/** El cuestionario que se rinde. */
export interface Cuestionario {
  evaluacionId: string
  actividadId: string
  titulo: string
  /** Nulo si la evaluación no tiene cronómetro. */
  limiteSegundos: number | null
  intentosMax: number
  /** Intentos que el alumno en sesión ya abrió. */
  intentosUsados: number
  /** Sobre cuánto se rinde: la suma de los puntajes de las preguntas. */
  puntajeTotal: number
  preguntas: PreguntaCuestionario[]
}

/** El mismo cuestionario visto por quien lo redacta, con la clave incluida. */
export interface CuestionarioDocente {
  evaluacionId: string
  actividadId: string
  limiteSegundos: number | null
  intentosMax: number
  mezclaPreguntas: boolean
  muestraRespuestas: 'al_enviar' | 'al_cerrar' | 'nunca'
  preguntas: (Omit<PreguntaCuestionario, 'opciones'> & {
    opciones: { id: string; texto: string; esCorrecta: boolean }[]
  })[]
}

/** Lo que el editor del docente manda al guardar un cuestionario. */
export interface DefinicionCuestionario {
  limiteSegundos?: number | null
  intentosMax?: number
  mezclaPreguntas?: boolean
  muestraRespuestas?: 'al_enviar' | 'al_cerrar' | 'nunca'
  preguntas: {
    tipo: TipoPregunta
    enunciado: string
    ayuda?: string | null
    multiple?: boolean
    puntaje?: number
    opciones?: { texto: string; esCorrecta: boolean }[]
    /** Material del enunciado, ya subido. */
    archivoIds?: string[]
  }[]
}

/** Un intento abierto: es contra `iniciadoEn` que se mide el cronómetro. */
export interface IntentoAbierto {
  id: string
  evaluacionId: string
  alumnoId: string
  numero: number
  iniciadoEn: string
  enviadoEn: string | null
  puntaje: string | null
}

/**
 * Un intento ya enviado, con lo que respondió el alumno.
 *
 * `esCorrecta` solo llega con valor cuando quien mira puede verlo: al docente
 * siempre, al alumno según lo que decidió el docente para esa evaluación.
 */
export interface IntentoRevision {
  intentoId: string
  numero: number
  iniciadoEn: string
  enviadoEn: string | null
  /** Lo que sumó la corrección automática; nulo si no se corrigió nada. */
  puntaje: number | null
  puntajeTotal: number
  /**
   * Todos los intentos enviados por el alumno, del primero al último. El que
   * trae el detalle es `numero`.
   */
  intentos: { numero: number; enviadoEn: string; puntaje: number | null }[]
  preguntas: {
    id: string
    enunciado: string
    /** El texto del enunciado bajo el título, si la pregunta lo tiene. */
    ayuda: string | null
    tipo: TipoPregunta
    puntaje: number
    multiple: boolean
    texto: string | null
    /** Lo que adjuntó, en las preguntas que piden un archivo: puede ser más de uno. */
    archivos: Archivo[]
    obtenido: number | null
    opciones: {
      id: string
      texto: string
      esCorrecta: boolean
      marcada: boolean
    }[]
  }[]
}

/**
 * Lo que el alumno ya tenía respondido en un intento que sigue abierto.
 *
 * Es lo que permite retomar un examen tal cual quedó después de un refresco
 * de página o un corte de conexión, en vez de mostrarlo en blanco.
 */
export interface IntentoEnCurso {
  intentoId: string
  numero: number
  iniciadoEn: string
  respuestas: {
    preguntaId: string
    opcionesIds: string[]
    texto: string | null
    archivos: { id: string; nombre: string }[]
  }[]
}

/** Una actividad del alumno, con en qué punto está la suya. */
export interface ActividadPendiente {
  actividadId: string
  asignacionId: string
  titulo: string
  tipo: TipoActividad
  cursoNombre: string
  abreEn: string | null
  cierraEn: string | null
  entregada: boolean
  /** En qué punto está su entrega; nulo si todavía no hay ninguna. */
  estadoEntrega: EstadoEntrega | null
  /** La nota, si el docente ya corrigió. */
  nota: number | null
  /** Solo existe para evaluaciones. */
  intentosMax: number | null
  intentosUsados: number
}

/**
 * Una actividad de una sección, con cómo va su entrega y su corrección.
 *
 * Es lo que pinta el tablero de administración: para repartirlas en columnas
 * por estado no basta con la actividad, hace falta saber cuántos entregaron y
 * cuántos llevan nota.
 */
export interface ActividadDeTablero {
  actividadId: string
  titulo: string
  tipo: TipoActividad
  consigna: unknown[]
  docente: string
  publicadaEn: string | null
  abreEn: string | null
  cierraEn: string | null
  entregas: number
  calificadas: number
  matriculados: number
}

/** Una actividad del docente, con cómo va su corrección. */
export interface ActividadDocente {
  actividadId: string
  asignacionId: string
  titulo: string
  tipo: TipoActividad
  cursoNombre: string
  aula: string
  abreEn: string | null
  cierraEn: string | null
  publicada: boolean
  entregas: number
  /** Cuántas de esas entregas ya tienen nota. */
  calificadas: number
  matriculados: number
}

export interface Actividad {
  id: string
  asignacionId: string
  /** Unidad del temario a la que pertenece; nula si cuelga del curso entero. */
  unidadId: string | null
  /** A qué bimestre cuenta. */
  periodoId: string
  tipo: TipoActividad
  titulo: string
  /**
   * La consigna, en bloques abiertos.
   *
   * `unknown[]` y no una forma cerrada porque la guarda quien crea la
   * actividad y admite piezas distintas —texto, lista, adjunto—. Quien la
   * pinta la interpreta; forzar un tipo aquí sería prometer algo que el
   * backend no garantiza.
   */
  consigna: unknown[]
  /** Sobre cuánto se califica. Llega como texto: es `numeric` en la base. */
  puntajeMax: string
  abreEn: string | null
  cierraEn: string | null
  publicadaEn: string | null
}

/**
 * La actividad tal como la lista el temario: sin consigna.
 *
 * La consigna se pide al abrir la tarea (`api.actividad`), así que entrar a un
 * curso no arrastra el enunciado de todas sus actividades.
 */
export type ActividadResumen = Omit<Actividad, 'consigna' | 'puntajeMax'>

export interface NotaLibreta {
  cursoNombre: string
  nota: number
  logro: string
}

export interface CriterioNota {
  id: string
  descripcion: string
  /** Null si todavía no hay nada calificado que alimente este criterio. */
  nota: number | null
  /** Cuándo se puso esa nota (ISO); null sin nota. */
  calificadoEn?: string | null
}

export interface CompetenciaDetalle {
  id: string
  descripcion: string
  criterios: CriterioNota[]
  /**
   * Es el bloque de tareas calificadas y no una competencia del curso: sus
   * «criterios» son las tareas. En el detalle del alumno solo aparece cuando
   * el docente decidió que cuenten para el promedio.
   */
  tareas?: boolean
}

export interface FilaMatriz {
  alumnoId: string
  nombre: string
  codigo: string
  /** Foto privada, resuelta por el portal con una descarga autenticada. */
  avatarUrl: string | null
  /** Nota por id de criterio; `null` es «sin registrar». */
  notas: Record<string, number | null>
  /** Nota por id de tarea calificada; `null` es que todavía no se calificó. */
  notasTareas: Record<string, number | null>
  /** Promedio oficial del curso para este alumno (`notas_periodo.nota`); `null` si el consolidado todavía no corrió. */
  promedioOficial: number | null
  /** Nivel de logro oficial (AD/A/B/C) asociado a `promedioOficial`. */
  logroOficial: string | null
}

/** Las tareas calificadas de la sección en el periodo, y si cuentan. */
export interface TareasDeMatriz {
  /** Si cuentan para el promedio del curso; lo decide el docente. */
  incluidas: boolean
  actividades: { id: string; titulo: string }[]
}

export interface MatrizSeccion {
  competencias: CompetenciaDetalle[]
  alumnos: FilaMatriz[]
  tareas: TareasDeMatriz
}

/** Lo que un alumno sacó en una actividad concreta. */
export interface NotaDeActividad {
  actividadId: string
  titulo: string
  tipo: TipoActividad
  cierraEn: string | null
  /** En qué punto está su entrega; `pendiente` es que no entregó. */
  estado: EstadoEntrega
  /** La nota puesta, o null si todavía no se corrigió. */
  nota: number | null
}

export interface DetalleCurso {
  cursoId: string
  cursoNombre: string
  areaNombre: string
  competencias: CompetenciaDetalle[]
}

export interface ResumenAsistencia {
  asistio: number
  tardanza: number
  falta: number
  justificado: number
  porcentaje: number | null
}

export interface ClaseDocente {
  /** El id de la asignación —el curso en esa aula—, no el del curso. */
  id: string
  /** El curso del plan de estudios: lo que pide todo lo que edita su rúbrica. */
  cursoId: string
  cursoNombre: string
  aula: string
  alumnos: number
}

/**
 * Cómo le fue a un alumno en un día entero.
 *
 * La asistencia se toma por clase, no por jornada, así que el día es un
 * resumen de sus clases. `parcial` es el que evita mentir: vino, pero se
 * perdió alguna. `sin-registro` es que ese día nadie pasó lista.
 */
export type EstadoDelDia =
  | 'asistio'
  | 'tardanza'
  | 'parcial'
  | 'falta'
  | 'justificado'
  | 'sin-registro'

/** Un día de clase de un alumno, con lo que quedó registrado de él. */
export interface DiaDeAlumno {
  dia: string
  estado: EstadoDelDia
  /** Primera entrada marcada ese día; nula si nadie la anotó. */
  entrada: string | null
  /** Última salida marcada ese día. */
  salida: string | null
}

/** Una fila de la grilla de asistencia: un alumno con su estado en cada día. */
export interface FilaAsistencia {
  alumnoId: string
  nombre: string
  codigo: string
  /** Estado por día, indexado por fecha en ISO. */
  dias: Record<string, EstadoDelDia>
}

/** La grilla entera: qué días hubo clase y cómo le fue a cada alumno. */
export interface GrillaAsistencia {
  dias: string[]
  alumnos: FilaAsistencia[]
}

export interface AsistenciaDeCurso {
  cursoId: string
  curso: string
  /** Clases dictadas en el rango consultado. */
  clases: number
  presentes: number
  tardanzas: number
  faltas: number
}

export interface AulaConOcupacion {
  id: string
  letra: string
  turno: Turno
  cupo: number
  matriculados: number
  gradoNombre: string
  nivelNombre: string
  gradoId: string
  anioLectivoId: string
  /** Si recibe matrículas nuevas; la cierra administración a mano. */
  matriculaAbierta: boolean
  tutorDocenteId: string | null
  /** Nombre del tutor; null si el aula todavía no tiene uno. */
  tutorNombre: string | null
}

export interface FilaNomina {
  matriculaId: string
  alumnoId: string
  codigo: string
  nombres: string
  apellidos: string
  email: string
  /** Foto privada, resuelta por el portal con una descarga autenticada. */
  avatarUrl: string | null
  /** El apoderado principal; null si el alumno no tiene vínculo vigente. */
  apoderado: string | null
  matriculadoEn: string
  ultimoAccesoEn: string | null
}

export interface PupiloResumen {
  alumnoId: string
  nombres: string
  apellidos: string
  codigo: string
  avatarUrl: string | null
  parentesco: string
  esPrincipal: boolean
  /** Nulos si el alumno no tiene matrícula activa en el año en curso. */
  matriculaId: string | null
  aulaId: string | null
  aulaNombre: string | null
}

export interface FichaAlumno {
  alumnoId: string
  codigo: string
  nombres: string
  apellidos: string
  email: string
  telefono: string | null
  docTipo: string | null
  docNumero: string | null
  fechaNacimiento: string | null
  direccion: string | null
  /** Nulos si no hay matrícula activa en el año en curso. */
  matriculaId: string | null
  aulaId: string | null
  grado: string | null
  nivel: string | null
  seccion: string | null
  turno: string | null
  tutor: string | null
  apoderados: {
    nombre: string
    parentesco: string
    esPrincipal: boolean
    email: string
    telefono: string | null
    direccion: string | null
    distrito: string | null
  }[]
}

export interface FichaDocente {
  docenteId: string
  codigo: string
  especialidad: string | null
  condicion: string | null
  ingresoEn: string | null
  /** Secciones de las que es tutor; vacío si no tutela ninguna. */
  tutorias: { aulaId: string; grado: string; seccion: string; turno: string }[]
  /** Cuántas asignaciones lleva este año. */
  clases: number
}

/** Un concepto que el colegio puede cobrar: pensión, matrícula, materiales. */
export interface ConceptoCobrable {
  id: string
  nombre: string
  periodicidad: string
  montoBase: number
}

/** Un pago tal como lo lista el panel de tesorería. */
export interface PagoDelPanel {
  id: string
  alumnoId: string
  alumno: string
  aula: string
  /** Los conceptos que saldó; «Adelanto» si no saldó ninguno. */
  concepto: string
  medio: string
  pagadoEn: string
  monto: number
  estado: 'Pagado' | 'Parcial' | 'Anulado'
  /** «B001-000123»; nulo si no se emitió comprobante. */
  comprobante: string | null
}

/** Un cargo sin saldar, con lo que hace falta para perseguirlo. */
export interface CargoAbierto {
  id: string
  alumnoId: string
  alumno: string
  aula: string
  concepto: string
  venceEn: string
  /** Días desde el vencimiento; 0 o negativo si todavía no venció. */
  diasVencido: number
  monto: number
  saldo: number
  estado: EstadoCargo
}

export interface ComprobanteEmitido {
  id: string
  serie: string
  numero: number
  /** «B001-000123», como se lo nombra en caja. */
  codigo: string
  tipo: 'boleta' | 'factura'
  alumnoId: string
  alumno: string
  emitidoEn: string
  monto: number
  anulado: boolean
}

/** Cuánto aporta cada concepto —o cada medio— a la recaudación. */
export interface AporteRecaudacion {
  id: string
  /** Solo en los medios: el código estable, `izipay` para la pasarela. */
  codigo?: string
  nombre: string
  /** Alumnos en el caso de los conceptos, operaciones en los medios. */
  cuantos: number
  recaudado: number
}

/** Una cuenta a la que la familia puede transferir. */
export interface CuentaBancaria {
  banco: string
  tipo: 'ahorros' | 'corriente'
  moneda: 'PEN' | 'USD'
  numero: string
  cci: string | null
  titular: string
}

/** Un número de Yape o Plin con su titular. */
export interface Billetera {
  numero: string
  titular: string
}

export type ModoIzipay = 'prueba' | 'produccion'

/**
 * A dónde y cómo pagan las familias, tal como lo ve administración. Las
 * llaves privadas de Izipay nunca llegan al portal: solo si están cargadas.
 */
export interface AjustesCobro {
  cuentasBancarias: CuentaBancaria[]
  yape: Billetera | null
  plin: Billetera | null
  instrucciones: string | null
  izipay: {
    activo: boolean
    modo: ModoIzipay
    usuario: string | null
    clavePublica: string | null
    contrasenaGuardada: boolean
    claveHmacGuardada: boolean
  }
}

/** Cambios desde Configuración. En las llaves, una cadena reemplaza y `null` borra. */
export interface CambiosAjustesCobro {
  cuentasBancarias?: CuentaBancaria[]
  yape?: Billetera | null
  plin?: Billetera | null
  instrucciones?: string | null
  izipay?: {
    activo?: boolean
    modo?: ModoIzipay
    usuario?: string | null
    clavePublica?: string | null
    contrasena?: string | null
    claveHmac?: string | null
  }
}

/** Lo que ve la familia: a dónde pagar y si puede hacerlo en línea. */
export interface FormasDePago {
  cuentasBancarias: CuentaBancaria[]
  yape: Billetera | null
  plin: Billetera | null
  instrucciones: string | null
  pagoEnLinea: boolean
}

/** Orden abierta en Izipay: lo que el portal necesita para pintar el formulario. */
export interface OrdenIzipay {
  ordenId: string
  reutilizada: boolean
  monto: number
  /** Lo que salda el pago, del cargo más antiguo al elegido. */
  conceptos: { concepto: string; saldo: number }[]
  formToken: string
  clavePublica: string
  /** Dominio de los estáticos de Izipay, para cargar el formulario. */
  endpoint: string
}

export interface BecaDelCatalogo {
  id: string
  nombre: string
  descuentoPct: number
  descripcion: string | null
  /** A cuántas matrículas está asignada ahora mismo. */
  asignadas: number
}

export interface BecaAsignada {
  id: string
  /** La beca del catálogo: con ella se edita la asignación. */
  becaId: string
  matriculaId: string
  alumnoId: string
  alumno: string
  aula: string
  beca: string
  descuentoPct: number
  desde: string
  hasta: string | null
  resolucion: string | null
  /** Lo que se le ha dejado de cobrar: la suma de los descuentos de sus cargos. */
  exonerado: number
}

/** Lo que devuelve cobrar: el pago y, si se pidió, su comprobante. */
export interface CobroRegistrado {
  id: string
  monto: number
  pagadoEn: string
  comprobante: { id: string; serie: string; numero: number; codigo: string } | null
}

export interface EstadoCuenta {
  deudaTotal: number
  cargos: {
    id: string
    concepto: string
    periodoMes: string | null
    /** Importe antes de la beca; es lo que se corrige al editar el cargo. */
    monto: number
    descuento: number
    montoNeto: number
    pagado: number
    saldo: number
    venceEn: string
    /** El vencimiento como día, «2026-08-14», sin hora ni zona. */
    venceDia: string
    estado: EstadoCargo
  }[]
}

export interface FilaCobranza {
  matriculaId: string
  alumnoId: string
  alumno: string
  /** Ruta protegida del avatar de la cuenta del alumno, si fue configurado. */
  avatarUrl: string | null
  email: string
  codigo: string
  aula: string
  nivel: string
  /** Lo que falta pagar; 0 si está al día. */
  deuda: number
  /** Vencimiento del cargo impago más antiguo; null si no hay ninguno. */
  venceMasAntiguo: string | null
  pagado: number
  /** Descuento de beca vigente en porcentaje; 0 si no tiene. */
  becaPct: number
  /**
   * El alumno salió del aula pero todavía debe algo: sigue en la lista para
   * poder cobrarle lo pendiente.
   */
  retirada: boolean
}

export interface PagoRecibido {
  id: string
  monto: number
  pagadoEn: string
  referencia: string | null
  medio: string
  /** Código del medio; la interfaz elige el icono con él. */
  medioCodigo: string
  concepto: string
  comprobanteId: string | null
  comprobante: string | null
}

export interface PuntoRecaudacion {
  /** «2026-03»; la pantalla lo formatea. */
  mes: string
  recaudado: number
  pendiente: number
  vencido: number
}

/** Las redes que admite un perfil, en el orden en que se muestran. */
export type RedSocial = 'github' | 'linkedin' | 'instagram' | 'x' | 'discord'

/** El usuario en cada red, sin la dirección delante: `{ github: 'ana' }`. */
export type RedesSociales = Partial<Record<RedSocial, string>>

/** El perfil de la cuenta en sesión, como lo enseña su página de perfil. */
export interface MiPerfil {
  papel: 'alumno' | 'docente' | 'apoderado' | 'otro'
  nombres: string
  apellidos: string
  email: string
  /** `AAAA-MM-DD`. */
  fechaNacimiento: string | null
  direccion: string | null
  biografia: string
  redes: RedesSociales
  codigo: string | null
  /** Solo alumnos: el grado que cursa este año. */
  nivelEducativo: string | null
  /** Solo docentes. */
  especialidad: string | null
  /** Solo apoderados: lo registra el colegio. */
  ocupacion: string | null
  /** Solo apoderados. */
  distrito: string | null
  /** Estudiantes vigentes vinculados al apoderado. */
  pupilos: { id: string; nombre: string; grado: string | null; parentesco: string }[]
}

/** Una cuenta con acceso al panel, como la lista la dirección. */
export interface AccesoAdministrativo {
  usuarioId: string
  nombre: string
  email: string
  /** Su papel en el colegio: docente, apoderado… o `admin`. */
  papel: string
  /** Administración completa por su rol, no delegada. */
  completo: boolean
  superAdmin: boolean
  modulos: import('./modulos').ModuloAdmin[]
  /** `AAAA-MM-DD`. */
  desde: string
  activa: boolean
}

/** Una cuenta a la que la dirección le puede dar módulos. */
export interface CandidatoAdministracion {
  usuarioId: string
  nombre: string
  email: string
  papel: string
  modulos: import('./modulos').ModuloAdmin[]
}

export interface TableroAdmin {
  recaudacionMes: number
  /** El mismo mes anterior; sin él la variación no se puede calcular. */
  recaudacionMesAnterior: number
  porCobrar: number
  vencido: number
  tasaCobranza: number
  ocupacionMedia: number
  alumnosActivos: number
  docentes: number
  apoderados: number
  aulas: number
  pensionPromedio: number
}

export type RolDirectorio = 'alumno' | 'docente' | 'apoderado'

export interface CuentaDirectorio {
  usuarioId: string
  /**
   * El identificador del **perfil**: la fila de alumnos, docentes o
   * apoderados. Es con lo que se opera —matricular, poner de tutor, asignar
   * un curso—, porque las relaciones del dominio cuelgan del perfil y no del
   * usuario.
   */
  perfilId: string
  nombre: string
  email: string
  /** Foto privada, resuelta por el portal con una descarga autenticada. */
  avatarUrl: string | null
  /** Aula para un alumno, especialidad para un docente, pupilos para un apoderado. */
  meta: string
  telefono: string | null
  /** Alta de la cuenta, en ISO; la tabla la formatea y ordena por ella. */
  creadoEn: string
  /** `estado` distinto de «activo» es una cuenta suspendida o egresada. */
  activa: boolean
}

export interface CursoAdmin {
  id: string
  codigo: string
  nombre: string
  area: string
  /** Con el identificador y no solo el nombre: es lo que se cambia al editar. */
  areaId: string
  areaColor: string | null
  grado: string
  gradoId: string
  nivel: string
  horasSemanales: number
  docentes: string
  secciones: number
  alumnos: number
}

export interface PaginaDirectorio {
  total: number
  cuentas: CuentaDirectorio[]
}

export interface Participante {
  usuarioId: string
  nombre: string
  avatarUrl: string | null
}

/** Lo que adjuntó el último mensaje de un chat. */
export interface AdjuntoUltimo {
  /** `imagen` si todos son imágenes; si hay algún otro archivo, `archivo`. */
  tipo: 'imagen' | 'archivo'
  cantidad: number
}

export interface ChatResumen {
  id: string
  tipo: 'directa' | 'grupo'
  titulo: string
  ultimoMensaje: string | null
  ultimoMensajeEn: string | null
  /** Quién escribió el último mensaje: la lista lo antepone («Tú:», «Lucía:»). */
  ultimoAutorId: string | null
  ultimoAdjunto: AdjuntoUltimo | null
  sinLeer: number
  /** Sin avisos para quien pregunta; el hilo sigue abierto. */
  silenciada: boolean
  /** Bloqueado por quien pregunta: puede leer, no puede escribir. */
  bloqueada: boolean
  /** Quiénes están dentro, uno mismo incluido. */
  participantes: Participante[]
}

/** Alguien a quien se le puede escribir. */
export interface Contacto {
  usuarioId: string
  nombre: string
  email: string
  avatarUrl: string | null
  /** Qué es de mí: «Docente de Física», «Apoderada de Carlos»… */
  relacion: string
  /** Solo para apoderados: de qué hijo es docente o tutor. */
  alumnoId?: string
  /** Nombre de pila de ese hijo, para agrupar la lista. */
  alumno?: string
  /** Si es el tutor del aula de ese hijo. */
  esTutor?: boolean
}

export interface Mensaje {
  id: string
  conversacionId: string
  autorId: string
  cuerpo: string
  respondeAId: string | null
  enviadoEn: string
  editadoEn: string | null
  /** Archivos del mensaje, ya resueltos por el backend. */
  adjuntos: Archivo[]
}

export interface Notificacion {
  id: string
  tipo: string
  titulo: string
  cuerpo: string | null
  enlace: string | null
  leidaEn: string | null
  creadoEn: string
}

export interface PostResumen {
  id: string
  titulo: string
  cuerpo: string
  autorNombre: string
  /** Quien escribe es docente: se destaca con su rótulo. */
  autorEsDocente: boolean
  votos: number
  respuestas: number
  fijado: boolean
  creadoEn: string
  categorias: string[]
  /** Si quien pregunta ya votó; el botón sale marcado. */
  votado: boolean
  /** Si quien mira es el tutor del aula: puede fijar y borrar. */
  puedoModerar: boolean
}

export interface RespuestaDetalle {
  id: string
  /** La respuesta a la que contesta; nula si contesta al tema. */
  respondeAId: string | null
  autorNombre: string
  /** Quien escribe es docente: se destaca con su rótulo. */
  autorEsDocente: boolean
  cuerpo: string
  votos: number
  creadoEn: string
  votado: boolean
}

export interface PostDetalle extends PostResumen {
  autorId: string
  cerrado: boolean
  /** Plano y en orden de llegada; la pantalla lo arma en árbol. */
  hilo: RespuestaDetalle[]
}

export interface ForoCategoria {
  id: string
  nombre: string
  grupo: 'materia' | 'tipo'
  color: string | null
}

/** Página con cursor; el backend nunca pagina por desplazamiento. */
export interface PaginaCursor<T> {
  datos: T[]
  /** Null cuando no queda nada más que leer. */
  siguiente: string | null
}

// ── Contenido ───────────────────────────────────────────────

export type TipoBloque = 'texto' | 'video' | 'podcast' | 'imagen' | 'archivo' | 'enlace'

/**
 * Un bloque del cuerpo de una lección.
 *
 * `contenido` no tiene forma fija porque cambia por tipo —un texto lleva
 * cuerpo, un vídeo lleva dirección y duración—, y el backend valida que cada
 * uno traiga lo suyo. `archivo` viene ya resuelto cuando el bloque referencia
 * uno, para no tener que pedir su ficha aparte.
 */
export interface BloqueLeccion {
  id: string
  orden: number
  tipo: TipoBloque
  contenido: Record<string, unknown>
  archivo: Archivo | null
}

export interface LeccionTemario {
  id: string
  orden: number
  titulo: string
  estado: 'pendiente' | 'actual' | 'completada'
  /** Falso solo le llega al docente del curso: el alumno nunca ve borradores. */
  publicada: boolean
}

export interface TemarioUnidad {
  id: string
  numero: number
  titulo: string
  lecciones: LeccionTemario[]
}

/** Lo que un alumno mandó en una actividad. */
export interface EntregaPropia {
  id: string
  actividadId: string
  estado: EstadoEntrega
  texto: string | null
  entregadoEn: string | null
  archivos: Archivo[]
  /** Nota y devolución del docente; nulas mientras no esté corregida. */
  nota: number | null
  retroalimentacion: string | null
  criteriosCumplidos: string[]
  intentosMax: number
  intentosUsados: number
  grupo: { id: string; nombre: string; liderAlumnoId: string; miembros: { alumnoId: string; nombre: string }[] } | null
  presentadoPor: { alumnoId: string; nombre: string } | null
  presentoYo: boolean
  intentos: {
    id: string
    numero: number
    texto: string | null
    entregadoEn: string
    estado: EstadoEntrega
    archivos: Archivo[]
  }[]
}

/**
 * Un aviso del docente a su curso.
 *
 * `publicadoEn` nulo es borrador: solo lo ve su docente. `leido` es de quien
 * pregunta, no del aviso —treinta alumnos lo leen en momentos distintos—.
 */
export interface AnuncioCurso {
  id: string
  unidadId: string | null
  titulo: string
  cuerpo: unknown[]
  publicadoEn: string | null
  creadoEn: string
  leido: boolean
}

/** El aviso sin cuerpo, para el temario; el texto se pide al abrirlo. */
export type AnuncioResumen = Omit<AnuncioCurso, 'cuerpo'>

/** Un curso dictándose en un aula, con quién lo dicta. */
export interface RespuestasBienvenida {
  nivel: string
  horasSemanales: number
  formaAprender: string
  rama: string
  cursoFavoritoId: string | null
  perfilEstudio: string
}

export interface PreguntaBienvenida {
  clave: keyof RespuestasBienvenida
  titulo: string
  descripcion: string
  tipo: 'nivel' | 'horas' | 'opciones' | 'cursos'
  opciones: { valor: string; etiqueta: string; detalle?: string }[]
}

export interface EstadoBienvenidaAlumno {
  completada: boolean
  completadoEn: string | null
  paso: number
  respuestas: Partial<RespuestasBienvenida>
  preguntas: PreguntaBienvenida[]
}

export interface GuardarBienvenidaAlumno {
  respuestas: Partial<RespuestasBienvenida>
  paso: number
  finalizar?: boolean
}

export interface AsignacionDeAula {
  id: string
  cursoId: string
  curso: string
  area: string
  horasSemanales: number
  docenteId: string
  docente: string
}

/** Los cuatro papeles que puede tener una cuenta del colegio. */
export type PapelCuenta = 'alumno' | 'docente' | 'apoderado' | 'admin'

export interface CuentaCreada {
  usuarioId: string
  email: string
  papel: PapelCuenta
  /** El código del perfil —`A2026-0001`, `D-0007`—; nulo para administración. */
  codigo: string | null
  /**
   * Solo cuando la generó el sistema.
   *
   * Es la única vez que viaja en claro: después solo queda su resumen cifrado,
   * así que hay que enseñarla en el acto o se pierde.
   */
  contrasenaProvisional: string | null
}

/** Un área del plan de estudios: Matemática, Comunicación, Arte y Cultura… */
export interface AreaCurriculo {
  id: string
  nombre: string
  /** Color del área en hexadecimal (`#2D6EF0`); nulo si no se le puso ninguno. */
  codigoColor: string | null
  /** Su lugar en los selectores y en la libreta. */
  orden: number
  /** Cursos vigentes del área: con alguno, no se puede borrar. */
  cursos: number
}

/** El nombre, el logo y la libreta del colegio. */
export interface DatosInstitucionales {
  horaEntrada: string | null
  horaSalida: string | null
  zonaHoraria: string
  id: string
  nombre: string
  /** Nombre que firma las boletas como director o directora. */
  directorNombre: string | null
  codigoModular: string | null
  ruc: string | null
  direccionFiscal: string | null
  pais: string | null
  correoSoporte: string | null
  telefonoSoporte: string | null
  /** Se descarga con `descargarArchivo`; nulo es el escudo por defecto. */
  logoArchivoId: string | null
  /** Logo del menú en modo oscuro; nulo usa el logo claro en blanco. */
  logoOscuroArchivoId: string | null
  /** Marca horizontal del menú expandido, compartida entre portales. */
  marcaSidebarSvg: string | null
  /** Clave del diseño de libreta: por ahora siempre `base`. */
  plantillaBoleta: string
  /** El plan contratado. Solo lectura: lo fija Kooaly según el contrato. */
  plan: PlanInstitucion
  actualizadoEn: string
}

/** Los planes de Kooaly, los mismos que publica la landing. */
export type PlanInstitucion = 'mensual' | 'anual' | 'personalizado'

/** Un pago del colegio a Kooaly por su plan, con su comprobante en PDF. */
export interface ComprobantePlan {
  id: string
  /** Número del comprobante: `KO-000001`. */
  codigo: string
  plan: PlanInstitucion
  concepto: string
  /** `AAAA-MM-DD`: el periodo que cubre el pago. */
  periodoDesde: string
  periodoHasta: string
  /** Decimal como texto. */
  monto: string
  moneda: string
  medio: string
  referencia: string | null
  pagadoEn: string
  anulado: boolean
}

export interface ResumenFacturacion {
  /** Hasta cuándo cubre el último pago vigente; nulo si no hay ninguno. */
  vigenteHasta: string | null
  /** Del más reciente al más antiguo. */
  comprobantes: ComprobantePlan[]
}

export type TipoDocumento = 'DNI' | 'CE' | 'PASAPORTE'
export type CondicionDocente = 'nombrado' | 'contratado'
export type Parentesco = 'madre' | 'padre' | 'tutor' | 'otro'

/**
 * Una cuenta con lo que el colegio tiene registrado de ella.
 *
 * Lo del perfil va en su propia rama —`alumno`, `docente`, `apoderado`— y no
 * suelto en la raíz: así la pantalla de edición sabe qué campos pedir sin
 * deducirlo del papel, y los campos de un papel no pueden acabar en otro.
 */
export interface DetalleCuenta {
  usuarioId: string
  papel: PapelCuenta
  /** La fila de `alumnos`, `docentes` o `apoderados`; nula en administración. */
  perfilId: string | null
  codigo: string | null
  nombres: string
  apellidos: string
  email: string
  /** Foto privada, resuelta por el portal con una descarga autenticada. */
  avatarUrl: string | null
  docTipo: TipoDocumento | null
  docNumero: string | null
  telefono: string | null
  activa: boolean
  debeCambiarContrasena: boolean
  creadoEn: string
  ultimoAccesoEn: string | null
  alumno?: {
    fechaNacimiento: string | null
    sexo: 'M' | 'F' | null
    /** La que escribió en su perfil; nula si no puso ninguna. */
    direccion: string | null
    /** Nulos si no tiene matrícula activa este año. */
    matriculaId: string | null
    aulaId: string | null
    aula: string | null
    apoderados: {
      /** La fila de `apoderados`: con ella se desvincula. */
      apoderadoId: string
      /** Su cuenta, para abrirla desde la del alumno. */
      usuarioId: string
      nombre: string
      parentesco: string
      esPrincipal: boolean
    }[]
  }
  docente?: {
    especialidad: string | null
    condicion: CondicionDocente | null
    ingresoEn: string | null
    /* Los dos los puede cargar el propio docente desde su perfil. */
    fechaNacimiento: string | null
    direccion: string | null
    /** Cuántas asignaciones lleva; con alguna, la cuenta ya dicta. */
    clases: number
  }
  apoderado?: {
    ocupacion: string | null
    direccion: string | null
    distrito: string | null
    pupilos: {
      alumnoId: string
      nombre: string
      parentesco: string
      esPrincipal: boolean
    }[]
  }
}

/**
 * Lo que se puede cambiar de una cuenta ya creada.
 *
 * Omitir un campo es «déjalo como está»; mandarlo vacío o nulo es borrarlo. El
 * papel no está: cambiarlo movería el perfil de tabla y con él la matrícula,
 * las asignaciones o los vínculos que cuelgan de él.
 */
export interface CambiosDeCuenta {
  nombres?: string
  apellidos?: string
  email?: string
  docTipo?: TipoDocumento | null
  docNumero?: string | null
  telefono?: string | null
  especialidad?: string | null
  condicion?: CondicionDocente | null
  ocupacion?: string | null
  direccion?: string | null
  distrito?: string | null
  fechaNacimiento?: string | null
  sexo?: 'M' | 'F' | null
}

// ── Reseñas a los docentes ─────────────────────────────────

/** Los siete aspectos que el alumno califica del 1 al 10. */
export type CriterioResena =
  | 'dominio'
  | 'claridad'
  | 'metodologia'
  | 'trato'
  | 'organizacion'
  | 'evaluacion'
  | 'general'

export type PuntajesResena = Record<CriterioResena, number>

export type ModoEncuesta = 'auto' | 'abierta' | 'cerrada'

export interface EstadoEncuesta {
  modo: ModoEncuesta
  abierta: boolean
  /** Ventana automática: al cierre del último periodo. */
  abreEn: string | null
  cierraEn: string | null
  periodo: string | null
  /** Para un alumno: cuántos de sus docentes le faltan reseñar. */
  pendientes: number | null
}

export interface DocenteParaResenar {
  asignacionId: string
  curso: string
  area: string | null
  docenteId: string
  docente: string
  avatarUrl: string | null
  enviada: boolean
  resena:
    | (PuntajesResena & {
        fortalezas: string | null
        mejoras: string | null
        comentario: string | null
        actualizadaEn: string
      })
    | null
}

export interface ResumenResenasDocente {
  docenteId: string
  docente: string
  especialidad: string | null
  avatarUrl: string | null
  cursos: string[]
  resenas: number
  alumnos: number
  /** 0 a 100; nula sin reseñas. */
  satisfaccion: number | null
  promedios: Record<CriterioResena, number | null>
}

export interface ResenaAnonima {
  id: string
  curso: string
  aula: string
  fecha: string
  puntajes: PuntajesResena
  promedio: number
  fortalezas: string | null
  mejoras: string | null
  comentario: string | null
}

/* ── Nexa, la asistente ─────────────────────────────────────── */

/** Una conversación con Nexa, como aparece en el historial. */
export interface ConversacionNexa {
  id: string
  creadaEn: string
  actualizadaEn: string
  archivada: boolean
  /** El comienzo de la última respuesta de Nexa. */
  vistaPrevia: string
}

/** Una sección del portal a la que Nexa sugiere ir, con su botón. */
export interface SeccionNexa {
  id: string
  ruta: string
  titulo: string
  /** Dónde está en el menú. */
  ubicacion: string
  /** Qué se hace ahí. */
  descripcion: string
}

export interface MensajeNexa {
  id: string
  rol: 'usuario' | 'asistente'
  /** Markdown breve; los enlaces van a rutas del portal: [Notas](/notas). */
  contenido: string
  creadoEn: string
  /** Cuánto tardó Nexa en responder; nulo en las preguntas. */
  pensamientoMs: number | null
  /** Las secciones a las que conviene ir; vacío en las preguntas. */
  secciones: SeccionNexa[]
}

/** La pregunta y la respuesta guardadas, y la conversación al día. */
export interface RespuestaNexa {
  conversacion: ConversacionNexa
  mensajes: [MensajeNexa, MensajeNexa]
}

/* ── Seguridad de la cuenta, desde el perfil ── */

/**
 * Quién decide el segundo factor: la cuenta (`opcional`), o la regla del
 * colegio — siempre para el personal administrativo (`obligatoria`), nunca
 * para la cuenta principal de administración (`exenta`).
 */
export type PoliticaDosPasos = 'opcional' | 'obligatoria' | 'exenta'

export interface PreferenciasSeguridad {
  dosPasos: { activo: boolean; politica: PoliticaDosPasos }
  avisosInicioSesion: boolean
}

export type TipoDispositivo = 'computadora' | 'celular' | 'tablet' | 'otro'

/** Una sesión abierta de la cuenta: un dispositivo donde sigue dentro. */
export interface SesionAbierta {
  id: string
  /** La sesión desde la que se está mirando. */
  actual: boolean
  tipo: TipoDispositivo
  /** «Windows · Chrome». */
  dispositivo: string
  ip: string | null
  iniciadaEn: string
  ultimaActividadEn: string
}
