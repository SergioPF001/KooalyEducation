import type { Readable } from 'node:stream';
import type { Tramo } from './rango';

/**
 * El almacén de archivos, visto desde el dominio.
 *
 * Es un puerto: describe *qué* se necesita —guardar, leer, borrar— sin decir
 * dónde. Hoy detrás hay una carpeta del disco; mañana habrá S3 o MinIO. El
 * caso de uso depende de esta interfaz y de nada más, así que ese cambio es un
 * adaptador nuevo y una línea de configuración, no una reescritura.
 *
 * Dos cosas que la interfaz deja explícitas porque son las que diferencian a
 * un almacén de otro:
 *
 *  · `urlFirmada` es opcional. S3 la sabe emitir y entonces el archivo viaja
 *    del navegador al almacén sin pasar por Node; un disco local no, y ahí el
 *    backend tiene que servir el flujo. Quien llama pregunta si existe en vez
 *    de asumir una cosa u otra.
 *
 *  · Todo va por flujos, no por `Buffer`. Una entrega de veinte megas
 *    multiplicada por treinta alumnos a la vez es medio giga en memoria si se
 *    carga entera, y es justo lo que pasa a la hora de entregar.
 */

/** Token de inyección; la interfaz sola no existe en tiempo de ejecución. */
export const ALMACEN_ARCHIVOS = Symbol('ALMACEN_ARCHIVOS');

export interface ArchivoGuardado {
  /** Contenedor lógico: el bucket en S3, la carpeta raíz en disco. */
  bucket: string;
  /** Ruta dentro del contenedor. La genera el almacén, nunca el cliente. */
  clave: string;
  bytes: number;
  /** SHA-256 del contenido; sirve para no guardar dos veces lo mismo. */
  checksum: string;
}

export interface DatosParaGuardar {
  /** Carpeta lógica: «mensajes», «entregas», «contenido». */
  ambito: string;
  nombreOriginal: string;
  mime: string;
  contenido: Readable;
}

export interface AlmacenArchivos {
  /** Nombre del contenedor por defecto de este almacén. */
  readonly bucket: string;

  guardar(datos: DatosParaGuardar): Promise<ArchivoGuardado>;

  /**
   * Flujo de lectura del contenido. Lanza si la clave no existe.
   *
   * Con `tramo` lee solo esos bytes: es lo que usa la descarga por rangos con
   * la que el visor de PDF abre un documento grande sin bajarlo entero.
   */
  leer(clave: string, tramo?: Tramo): Promise<Readable>;

  /**
   * Borra el contenido.
   *
   * Idempotente: borrar lo que ya no está no es un error. Quien limpia
   * huérfanos no debería tener que comprobar antes.
   */
  eliminar(clave: string): Promise<void>;

  /**
   * URL temporal para que el navegador vaya directo al almacén.
   *
   * `null` cuando el almacén no sabe emitirla —el disco local—, y entonces la
   * descarga la sirve el backend.
   */
  urlFirmada(clave: string, segundos: number): Promise<string | null>;
}
