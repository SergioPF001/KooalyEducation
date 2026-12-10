import { Platform, type ImageURISource } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as FileSystemLegacy from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { API_URL } from './config';
import { ErrorApi } from './errores';
import { pedirCrudo, renovarSesion } from './cliente';
import { accesoPorVencer, tokenAcceso } from './tokens';

/**
 * Archivos: subir, ver y abrir. Hermano de `packages/api/src/archivos.ts`.
 *
 * La web los pide con la cookie de sesión y los enseña desde un `blob:`. En
 * el teléfono no hay cookie: la imagen y la descarga llevan el mismo
 * `Authorization: Bearer` que el resto de peticiones.
 */

/** Un archivo ya guardado, tal como lo devuelve el backend. */
export interface Archivo {
  id: string;
  nombre: string;
  mime: string;
  bytes: number;
  subidoEn: string;
  url: string;
}

export type AmbitoArchivo = 'mensajes' | 'entregas' | 'contenido' | 'avatares';

/** Lo que devuelven los selectores del teléfono, antes de subirlo. */
export interface ArchivoLocal {
  uri: string;
  nombre: string;
  mime: string;
  bytes: number;
}

const EXTENSIONES_IMAGEN = ['.jpg', '.jpeg', '.png', '.webp'];
const EXTENSIONES_DOCUMENTO = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.zip'];

/** Los tipos que ofrece el selector de documentos, según el destino. */
export function tiposAceptados(ambito: AmbitoArchivo): string[] {
  const documentos = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip',
  ];
  const imagenes = ['image/jpeg', 'image/png', 'image/webp'];
  if (ambito === 'avatares') return imagenes;
  if (ambito === 'mensajes') return [...imagenes, 'image/gif', ...documentos];
  if (ambito === 'contenido') return [...imagenes, ...documentos];
  return documentos;
}

/** 50 MB lo de trabajo —tareas, mensajes, material— y 5 MB las fotos de perfil. */
export function limiteDeSubida(ambito: AmbitoArchivo): number {
  return ambito === 'avatares' ? 5 * 1024 * 1024 : 50 * 1024 * 1024;
}

export function formatoPeso(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

/**
 * Las mismas reglas que la web antes de subir. El backend vuelve a validar
 * extensión, MIME y firma binaria; esto solo ahorra subir para nada.
 */
export function validarArchivoParaSubir(ambito: AmbitoArchivo, archivo: ArchivoLocal): void {
  if (archivo.bytes === 0) throw new Error('El archivo está vacío.');
  const limite = limiteDeSubida(ambito);
  if (archivo.bytes > limite) {
    throw new Error(
      `«${archivo.nombre}» pesa ${formatoPeso(archivo.bytes)} y supera el límite de ${
        limite / 1024 / 1024
      } MB. No se subió.`,
    );
  }
  if (
    archivo.nombre.length > 260 ||
    /[/\\:]/.test(archivo.nombre) ||
    /\.(?:exe|dll|com|scr|msi|bat|cmd|ps1|sh|php\d*|js|mjs|jar|py|html?|svg|lnk|docm|xlsm|pptm)(?:\.|$)/i.test(
      archivo.nombre,
    )
  ) {
    throw new Error('El nombre del archivo contiene una extensión o caracteres no permitidos.');
  }
  const extension = /\.[a-z0-9]+$/i.exec(archivo.nombre)?.[0].toLowerCase() ?? '';
  const esImagen = EXTENSIONES_IMAGEN.includes(extension);
  const esDocumento = EXTENSIONES_DOCUMENTO.includes(extension);
  if (extension === '.gif' && ambito === 'mensajes') return;
  const admiteImagen = ambito !== 'entregas';
  const admiteDocumento = ambito !== 'avatares';
  if ((esImagen && admiteImagen) || (esDocumento && admiteDocumento)) return;
  if (ambito === 'avatares') throw new Error('Solo se permiten imágenes JPG, PNG o WebP.');
  if (ambito === 'mensajes') throw new Error('Solo se permiten imágenes, PDF, Word, Excel, PowerPoint o ZIP.');
  throw new Error('Solo se permiten PDF, Word, Excel, PowerPoint o ZIP.');
}

/**
 * Sube un archivo y devuelve su ficha.
 *
 * Con `XMLHttpRequest` y no `fetch` por el progreso, como en la web: una
 * entrega de veinte megas sin barra parece colgada.
 */
export async function subirArchivo(
  ambito: AmbitoArchivo,
  archivo: ArchivoLocal,
  opciones: { alAvanzar?: (porcentaje: number) => void; senal?: AbortSignal } = {},
): Promise<Archivo> {
  validarArchivoParaSubir(ambito, archivo);
  /* Una subida larga puede empezar con un token a punto de vencer. */
  if (accesoPorVencer(120_000)) await renovarSesion();
  const primera = await enviar(ambito, archivo, opciones);
  if (primera.estado === 401 && (await renovarSesion())) {
    return interpretar(await enviar(ambito, archivo, opciones));
  }
  return interpretar(primera);
}

function enviar(
  ambito: AmbitoArchivo,
  archivo: ArchivoLocal,
  opciones: { alAvanzar?: (porcentaje: number) => void; senal?: AbortSignal },
): Promise<{ estado: number; cuerpo: string }> {
  return new Promise((resolver, rechazar) => {
    const peticion = new XMLHttpRequest();
    peticion.open('POST', `${API_URL}/archivos/${ambito}`);
    peticion.setRequestHeader('Accept', 'application/json');
    peticion.setRequestHeader('X-Cliente', 'movil');
    const token = tokenAcceso();
    if (token) peticion.setRequestHeader('Authorization', `Bearer ${token}`);

    peticion.upload.onprogress = (evento) => {
      if (evento.lengthComputable && opciones.alAvanzar) {
        opciones.alAvanzar(Math.round((evento.loaded / evento.total) * 100));
      }
    };
    peticion.onload = () => resolver({ estado: peticion.status, cuerpo: peticion.responseText });
    peticion.onerror = () => rechazar(ErrorApi.sinConexion());
    peticion.onabort = () => {
      const error = new Error('Subida cancelada');
      error.name = 'AbortError';
      rechazar(error);
    };
    opciones.senal?.addEventListener('abort', () => peticion.abort());

    const formulario = new FormData();
    /* React Native arma la parte del archivo a partir de `uri`, `name` y
       `type`; en la web hace falta el `Blob` de verdad. */
    if (Platform.OS === 'web') {
      void fetch(archivo.uri)
        .then((r) => r.blob())
        .then((blob) => {
          formulario.append('archivo', blob, archivo.nombre);
          peticion.send(formulario);
        })
        .catch(() => rechazar(ErrorApi.sinConexion()));
      return;
    }
    formulario.append('archivo', {
      uri: archivo.uri,
      name: archivo.nombre,
      type: archivo.mime,
    } as unknown as Blob);
    peticion.send(formulario);
  });
}

function interpretar({ estado, cuerpo }: { estado: number; cuerpo: string }): Archivo {
  if (estado >= 200 && estado < 300) {
    try {
      return JSON.parse(cuerpo) as Archivo;
    } catch {
      throw ErrorApi.ilegible(estado, null);
    }
  }
  try {
    throw new ErrorApi(JSON.parse(cuerpo), estado);
  } catch (error) {
    if (error instanceof ErrorApi) throw error;
    throw new ErrorApi(
      {
        codigo: estado >= 500 ? 'ERROR_INTERNO' : 'CONFLICTO',
        mensaje: `El servidor respondió ${estado}`,
        peticionId: null,
      },
      estado,
    );
  }
}

/* ── Ver y abrir ───────────────────────────────────────────────────── */

/** El id de un archivo a partir de su ruta de la API (`/archivos/<uuid>`). */
export function idDeRuta(ruta: string | null | undefined): string | null {
  return /\/archivos\/([0-9a-f-]{36})$/i.exec(ruta ?? '')?.[1] ?? null;
}

/**
 * Fuente para `<Image>` de un archivo del servidor, con la sesión en la
 * cabecera. Acepta el id o la ruta `/archivos/<id>`; una URL absoluta de otro
 * sitio (un avatar externo) va tal cual.
 */
export function fuenteArchivo(idORuta: string): ImageURISource {
  if (/^https?:\/\//.test(idORuta)) return { uri: idORuta };
  const id = idDeRuta(idORuta) ?? idORuta;
  const token = tokenAcceso();
  return {
    uri: `${API_URL}/archivos/${id}`,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: 'force-cache',
  };
}

/** Descarga autenticada al caché, comprobando los permisos en cada apertura. */
export function prepararArchivo(id: string, nombre: string): Promise<string> {
  return descargarAlCache(`/archivos/${id}`, ['archivos', id], nombre);
}

/** Cualquier ruta de la API que responda un archivo, guardada en el caché. */
async function descargarAlCache(ruta: string, carpetas: string[], nombre: string): Promise<string> {
  if (accesoPorVencer() && !(await renovarSesion())) {
    throw new Error('Tu sesión expiró. Vuelve a ingresar.');
  }
  const carpeta = new Directory(Paths.cache, ...carpetas);
  if (!carpeta.exists) carpeta.create({ intermediates: true });
  const destino = new File(carpeta, nombreSeguro(nombre));
  const descargar = () => FileSystemLegacy.downloadAsync(`${API_URL}${ruta}`, destino.uri, {
    headers: { Authorization: `Bearer ${tokenAcceso() ?? ''}`, 'X-Cliente': 'movil' },
  });
  let resultado = await descargar();
  if (resultado.status === 401 && await renovarSesion()) resultado = await descargar();
  if (resultado.status < 200 || resultado.status >= 300) {
    if (destino.exists) destino.delete();
    throw new Error('No se pudo acceder al archivo. Comprueba tu conexión y permisos.');
  }
  return resultado.uri;
}

/**
 * La boleta de un pago: el servidor la genera al pedirla y solo la entrega a
 * quien puede ver ese estado de cuenta. Se abre en la hoja de compartir, que
 * es donde el teléfono ofrece guardarla o imprimirla.
 */
export async function compartirComprobante(comprobanteId: string, nombre: string): Promise<void> {
  const ruta = `/tesoreria/comprobantes/${comprobanteId}/descargar`;
  const archivo = `${nombre}.pdf`;
  if (Platform.OS === 'web') {
    const respuesta = await pedirCrudo(ruta);
    const url = URL.createObjectURL(await respuesta.blob());
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = archivo;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const uri = await descargarAlCache(ruta, ['comprobantes', comprobanteId], archivo);
  if (!(await Sharing.isAvailableAsync())) throw new Error('No está disponible la opción de compartir.');
  await Sharing.shareAsync(uri, { dialogTitle: archivo, mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}

/** En Android abre el archivo con un visor, no con el menú de compartir. */
export async function visualizarEnAndroid(uri: string, nombre: string): Promise<void> {
  const tipos: Record<string, string> = {
    pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  };
  const tipo = tipos[nombre.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';
  const contenido = await FileSystemLegacy.getContentUriAsync(uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: contenido, flags: 1, type: tipo });
}

/** Guardar o compartir es una acción separada de la vista previa. */
export async function compartirArchivo(id: string, nombre: string): Promise<void> {
  if (Platform.OS === 'web') {
    const respuesta = await pedirCrudo(`/archivos/${id}`);
    const url = URL.createObjectURL(await respuesta.blob());
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const uri = await prepararArchivo(id, nombre);
  if (!(await Sharing.isAvailableAsync())) throw new Error('No está disponible la opción de compartir.');
  await Sharing.shareAsync(uri, { dialogTitle: nombre });
}

/** Sin barras ni caracteres raros: el nombre va a ser un archivo del teléfono. */
function nombreSeguro(nombre: string): string {
  const limpio = nombre.replace(/[/\\:*?"<>|]/g, '_');
  const extension = /\.[a-z0-9]{1,10}$/i.exec(limpio)?.[0] ?? '';
  return limpio.slice(0, 120 - extension.length).replace(/\.[a-z0-9]{1,10}$/i, '') + extension || 'archivo';
}
