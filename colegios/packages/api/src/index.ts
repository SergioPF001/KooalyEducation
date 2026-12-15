export { ErrorApi, mensajeAmable, type CodigoError } from './errores'
export { alReportarFallo, reportarFallo } from './fallos'
export { FalloDeRuta, LimiteErrores, LimiteRuta } from './LimiteErrores'
export {
  alCambiarSesion,
  BASE as BASE_API,
  cerrarSesion,
  iniciarSesion,
  pedir,
  refrescar,
  renovarSesion,
  verificarMfa,
  type DesafioMfa,
  type ResultadoInicioSesion,
  type UsuarioSesion,
} from './cliente'
export { useSesion, type Actor, type EstadoSesion } from './sesion'
export {
  useAccion,
  useConsulta,
  type Accion,
  type Consulta,
  type OpcionesConsulta,
} from './consulta'
export { api } from './endpoints'
export { CarruselAnuncios, CarteleraDelPortal, ENLACE_NEXA, TarjetaAnuncio } from './cartelera/Cartelera'
export type { EdicionTarjeta, PiezaAnuncio } from './cartelera/Cartelera'
export { SeccionNexa } from './nexa/Nexa'
export { aplicarFaviconGuardado, FaviconInstitucional } from './favicon'
export { PanelNexa } from './nexa/PanelNexa'
export { MenuCuentaPortal, type OpcionCuentaPortal } from './MenuCuentaPortal'
export { OrbeNexa } from './nexa/OrbeNexa'
export { abrirNexa, cerrarNexa } from './nexa/estado'
export { PanelFlotante } from './selectores/PanelFlotante'
export { recurso, baseDelEnrutador } from './recursos'
export { SelectorMes, mesLegible } from './selectores/SelectorMes'
export { MenuOpciones, type OpcionMenu } from './selectores/MenuOpciones'
export { SelectorBimestre } from './selectores/SelectorBimestre'
export { useMensajeria, type MensajeVivo, type OpcionesMensajeria } from './mensajeria'
export { autorDelUltimo, PildoraAdjunto, rotuloAdjunto } from './AdelantoChat'
export { usePantallaAncha, usePestanaVisible } from './pantalla'
export { ProveedorSesion } from './ProveedorSesion'
export {
  ProveedorTiempoReal,
  useSalaAsignacion,
  useSalaUsuario,
  useSalaConversacion,
  useSalaAula,
  type CambioMaterial,
  type CambioNota,
  type CambioChats,
  type CambioForo,
  type AvisoSincronizacion,
  type TemaSincronizacion,
  temaDe,
} from './tiempo-real'
export {
  avanceDelCalendario,
  periodoVigente,
  romano,
  ROTULO_PERIODO,
  TIPOS_PERIODO,
  usePeriodoTemario,
  useRotuloPeriodo,
  useTipoPeriodo,
} from './periodos'
export { normalizarPausasSemanales } from './horario'
export {
  CalendarioHorarioSemanal,
  type BloqueCalendarioHorario,
  type ColorHorario,
  type ModalidadHorario,
} from './CalendarioHorario'
export { SelectorSemana } from './SelectorSemana'
export { AgendaHorario, type EntregaAgenda } from './AgendaHorario'
export { PantallaAcceso, MarcoAcceso, type EnlacesDelPie } from './PantallaAcceso'
export { PantallaRecuperar } from './PantallaRecuperar'
export { Portal } from './Portal'
export { ExigeSesion, Comprobando } from './ExigeSesion'
export {
  Girador,
  PantallaCargando,
  VeloDeAcceso,
  useEsperaLarga,
  type TamanoGirador,
} from './Cargando'
export {
  portalDe,
  portalDeEstaApp,
  urlDelPortal,
  nombreDelPortal,
  destinoDeSesion,
  type RolPortal,
} from './portales'
export {
  MODULOS_ADMIN,
  esAdminCompleto,
  esSuperAdmin,
  moduloDeRuta,
  modulosDe,
  tieneAccesoAdministrativo,
  type DefinicionModulo,
  type ModuloAdmin,
} from './modulos'
export { ICONO_MODULO, useAccesosAlPanel, type AccesoAlPanel } from './accesos-panel'
export { PerfilGeneral } from './perfil/PerfilGeneral'
export { AvatarPerfil } from './perfil/AvatarPerfil'
export { FormularioCambioContrasena } from './perfil/FormularioCambioContrasena'
export { SeguridadDeCuenta, TarjetaSeguridad, TarjetaSesiones } from './perfil/SeguridadCuenta'
export { clavesCambiadas, distintos, useCamposActualizados, useDestello } from './destello'
export { EstadoCarga } from './EstadoCarga'
export { EstadoVacio } from './EstadoVacio'
export { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from './Esqueleto'
export { TARJETA, TARJETA_PULSABLE, TARJETA_ELEGIDA } from './superficies'
export { TITULO_PAGINA } from './tituloPagina'
export { ZonaRefresco, useRefrescoVisible, type RitmoRefresco } from './Refresco'

/* ── Editor de material ──────────────────────────────────────
   El mismo formulario en el portal del docente y en el panel del colegio.
   Está acá y no en uno de los dos porque administración edita exactamente lo
   mismo que el docente: con dos copias, un campo nuevo se añade en una y se
   olvida en la otra. */
export {
  claveDeBloque,
  ESTILO_ACTIVIDAD,
  ESTILO_CONTENIDO,
  type Actividad as ActividadMaterial,
  type ActividadTipo as ActividadTipoMaterial,
  type ArchivoAdjunto,
  type Bimestre,
  type BloqueEditable,
  type Contenido as ContenidoMaterial,
  type ContenidoTipo,
  type CursoAnuncio,
  type Opcion as OpcionPregunta,
  type Pregunta,
  type PreguntaTipo,
} from './material/tipos'
export {
  aCuestionario,
  aIsoFecha,
  conHuecosDeTexto,
  describirArchivo,
  esGuardable,
  esImagen,
  etiquetaFecha,
  inferirTipoDeContenido,
  OPCIONES_CONTENIDO,
} from './material/util'
export {
  BotonFila,
  BotonLector,
  CabeceraLector,
  Campo,
  CamposArchivos,
  CLASE_CAMPO,
  CLASE_SELECTOR,
  FilaAdjunto,
  Interruptor,
  SelectorProgramacion,
  SelectorTipo,
} from './material/piezas'
export { CuerpoMaterial, encajaEnTipo } from './material/cuerpos'
export { EditorContenido } from './material/EditorContenido'
export { aCamposDeEvaluacion, aPlanDeBimestres } from './material/plan'
export {
  agregarMaterialEn,
  guardarActividadEn,
  guardarAnuncioEn,
  guardarContenidoEn,
  type AccionesMaterial,
} from './material/guardado'
export {
  FormularioMaterial,
  type MaterialNuevo,
  type TipoNuevo,
} from './material/FormularioMaterial'
export { EditorTextoEnriquecido } from './material/EditorTextoEnriquecido'
export {
  useContenidoDe,
  useCuestionarioDe,
  useMaterialCurso,
  type ActividadMaterial as ActividadDeUnidad,
  type AnuncioMaterial,
  type ContenidoMaterial as ContenidoDeUnidad,
  type TipoContenido,
  type UnidadMaterial,
} from './material/datos'
export { EtiquetaDocente } from './EtiquetaDocente'
export { SelectorFecha, type ModoSelector, type SelectorFechaProps } from './SelectorFecha'
export { useAhora } from './reloj'
export {
  subirArchivo,
  descargarArchivo,
  descargarTramo,
  guardarArchivo,
  useArchivoLocal,
  useAdjuntos,
  formatoPeso,
  aceptaArchivos,
  validarArchivoParaSubir,
  limiteDeSubida,
  useUrlAvatar,
  type Archivo,
  type AmbitoArchivo,
  type AdjuntoEnCurso,
  type TramoArchivo,
} from './archivos'
export {
  VistaPreviaArchivo,
  formatoDe,
  esPrevisualizable,
  type ArchivoVista,
  type FormatoVista,
} from './VistaPreviaArchivo'
export { AdjuntoPrevisualizable } from './AdjuntoPrevisualizable'
export { VisorImagenes, ImagenesDelMensaje, type ImagenVisor } from './VisorImagenes'
export { textoDeConsigna, parrafosDeConsigna } from './consigna'
export { TextoConEnlaces } from './TextoConEnlaces'
export * from './tipos'
export { guardarTema, urlConTema, type TemaNavegador } from './tema'
export { CRITERIOS_RESENA, tonoSatisfaccion } from './resenas'

export { ContextoInstitucion, comoDataUrl, useInstitucion, type EstadoInstitucion } from './institucion/contexto'
export { ProveedorInstitucion } from './institucion/ProveedorInstitucion'
export { LogoSidebar } from './institucion/LogoSidebar'
export { MarcaSidebar, urlMarcaSidebar, MARCA_SIDEBAR_PREDETERMINADA } from './institucion/MarcaSidebar'
export { TooltipRail } from './TooltipRail'
export type { CampoCredencial, FuenteCredencial, PiezaCredencial, DisenoCredencialQr, ConfiguracionCredencialQr } from './credencial-qr'
