import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../shared/config/config.module';
import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';
import {
  contieneControles,
  exigirOfficeOle,
  leerDirectorioZip,
  nombrePeligroso,
} from './seguridad-contenedores';

/** Imágenes de perfil, logo e imágenes de anuncios: solo se pintan en pantalla. */
export const MAXIMO_BYTES_ARCHIVO = 5 * 1024 * 1024;

/**
 * Archivos de trabajo —tareas, evaluaciones, material, mensajes—: un
 * proyecto en PowerPoint o un PDF escaneado pasan fácil de los cinco megas.
 */
export const MAXIMO_BYTES_TRABAJO = 50 * 1024 * 1024;

/** Los ámbitos de archivos de trabajo, con el tope de 50 MB. */
const AMBITOS_DE_TRABAJO: readonly string[] = [
  'entregas',
  'contenido',
  'mensajes',
];

/**
 * Qué se admite subir.
 *
 * Vive aparte del caso de uso porque es una regla, no un paso: cambia cuando
 * el colegio decide aceptar audio en las entregas de inglés, no cuando cambia
 * la forma de guardar. Teniéndola suelta se puede probar sin base de datos ni
 * disco, que es la prueba que de verdad interesa aquí.
 *
 * Lista blanca y no negra. Enumerar lo prohibido es una carrera que se pierde:
 * siempre queda una extensión ejecutable fuera de la lista.
 */

/** Ámbitos válidos. Es también la carpeta donde acaba el archivo. */
export const AMBITOS = [
  'mensajes',
  'entregas',
  'contenido',
  'avatares',
  'institucion',
  'anuncios',
] as const;
export type Ambito = (typeof AMBITOS)[number];

/** SVG queda fuera siempre: puede llevar script. El GIF solo entra en los
 * anuncios y los mensajes; no es adecuado para un retrato ni para un adjunto
 * institucional. */
const IMAGENES = ['image/jpeg', 'image/png', 'image/webp'] as const;

const DOCUMENTOS = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
] as const;

/**
 * Tipos admitidos por ámbito.
 *
 * Un avatar solo puede ser una imagen: dejar subir un PDF ahí no rompe nada
 * pero acaba en una foto de perfil que el navegador no sabe pintar. En cambio
 * una entrega admite casi todo, porque el trabajo de un alumno puede ser una
 * maqueta en vídeo.
 */
const PERMITIDOS: Record<Ambito, readonly string[]> = {
  avatares: IMAGENES,
  /* El logo del colegio va a la libreta en PDF, y react-pdf solo sabe pintar
     PNG y JPEG: un WebP pasaría acá y saldría en blanco en la boleta. */
  institucion: ['image/png', 'image/jpeg'],
  /* La imagen de un anuncio de la cartelera: solo se pinta en pantalla, y
     ahí un GIF animado sí tiene sentido —un personaje que saluda—. */
  anuncios: [...IMAGENES, 'image/gif'],
  /* Un chat también lleva fotos: la de la tarea en el cuaderno, la captura
     del error. El GIF entra como en los anuncios. */
  mensajes: [...DOCUMENTOS, 'application/zip', ...IMAGENES, 'image/gif'],
  entregas: [...DOCUMENTOS, 'application/zip'],
  /* El material puede incluir una imagen que se muestra dentro de la lección,
     pero sus adjuntos siguen usando la misma lista blanca documental. */
  contenido: [...IMAGENES, ...DOCUMENTOS, 'application/zip'],
};

const MIME_POR_EXTENSION: Record<string, readonly string[]> = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
  '.gif': ['image/gif'],
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
  '.ppt': ['application/vnd.ms-powerpoint'],
  '.pptx': [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ],
  '.zip': ['application/zip'],
};

@Injectable()
export class PoliticaArchivos {
  constructor(private readonly config: AppConfig) {}

  /**
   * El tope de un ámbito: 50 MB para archivos de trabajo y 5 MB para las
   * imágenes de perfil, el logo y los anuncios. El despliegue puede
   * reducirlos por configuración, nunca ampliarlos.
   */
  bytesMaximosDe(ambito: string): number {
    return AMBITOS_DE_TRABAJO.includes(ambito)
      ? Math.min(
          this.config.get('ARCHIVOS_TRABAJO_BYTES_MAXIMOS'),
          MAXIMO_BYTES_TRABAJO,
        )
      : Math.min(
          this.config.get('ARCHIVOS_BYTES_MAXIMOS'),
          MAXIMO_BYTES_ARCHIVO,
        );
  }

  esAmbito(valor: string): valor is Ambito {
    return (AMBITOS as readonly string[]).includes(valor);
  }

  /** Lanza si el archivo no cabe en lo que este ámbito acepta. */
  exigirAdmisible(ambito: string, mime: string, bytes: number): void {
    if (!this.esAmbito(ambito)) {
      throw new ReglaViolada(`Ámbito de archivo desconocido: ${ambito}`);
    }

    if (!PERMITIDOS[ambito].includes(mime)) {
      throw new ReglaViolada(`No se admiten archivos ${mime} en ${ambito}`, {
        ambito,
        mime,
      });
    }

    this.exigirTamano(bytes, ambito);
  }

  /**
   * Comprobación de tamaño suelta.
   *
   * Se vuelve a llamar con los bytes realmente escritos: la cabecera que manda
   * el navegador se puede falsear, el flujo no.
   */
  exigirTamano(bytes: number, ambito: string): void {
    if (!Number.isSafeInteger(bytes) || bytes < 0) {
      throw new ReglaViolada('El tamaño de archivo no es válido');
    }
    const maximo = this.bytesMaximosDe(ambito);
    if (bytes > maximo) {
      const megas = Math.round(maximo / 1024 / 1024);
      throw new ReglaViolada(`El archivo supera el límite de ${megas} MB`, {
        bytes,
        maximo,
      });
    }
  }

  exigirNombre(nombreOriginal: string): void {
    if (
      nombreOriginal.length === 0 ||
      nombreOriginal.length > 260 ||
      contieneControles(nombreOriginal) ||
      /[/\\:]/.test(nombreOriginal) ||
      nombrePeligroso(nombreOriginal)
    ) {
      throw new ReglaViolada(
        'El nombre del archivo contiene una extensión o caracteres no permitidos',
      );
    }
  }

  /**
   * El MIME de multipart lo escribe el cliente y no es una prueba de nada.
   * Esta segunda barrera compara sus primeros bytes con el formato declarado
   * y con la extensión permitida. No intenta "adivinar" formatos: si no se
   * reconoce de manera inequívoca, se rechaza.
   */
  exigirContenido(
    ambito: string,
    nombreOriginal: string,
    mime: string,
    muestra: Uint8Array,
    final: Uint8Array = muestra,
    bytesTotales: number = muestra.length,
  ): void {
    this.exigirAdmisible(ambito, mime, 0);
    this.exigirNombre(nombreOriginal);
    if (bytesTotales === 0) throw new ReglaViolada('El archivo está vacío');

    const extension = /\.[a-z0-9]+$/i.exec(nombreOriginal)?.[0].toLowerCase();
    const mimesDeExtension = extension
      ? MIME_POR_EXTENSION[extension]
      : undefined;
    if (!mimesDeExtension?.includes(mime)) {
      throw new ReglaViolada(
        'La extensión no corresponde al tipo de archivo permitido',
        {
          mime,
          extension: extension ?? null,
        },
      );
    }

    const detectado = detectarFormato(muestra);
    if (!detectado || !esFirmaCompatible(mime, detectado)) {
      throw new ReglaViolada(
        'El contenido no coincide con el tipo de archivo declarado',
        {
          mime,
          extension,
        },
      );
    }
    if (detectado === 'zip') {
      const entradas = leerDirectorioZip(
        Buffer.from(final),
        bytesTotales,
        muestra.length === bytesTotales ? Buffer.from(muestra) : undefined,
      );
      if (mime.includes('openxmlformats')) {
        const rutaOffice =
          extension === '.docx'
            ? 'word/document.xml'
            : extension === '.xlsx'
              ? 'xl/workbook.xml'
              : 'ppt/presentation.xml';
        if (!entradas.has('[Content_Types].xml') || !entradas.has(rutaOffice)) {
          throw new ReglaViolada(
            'El archivo no contiene un documento Office válido',
          );
        }
      }
    }
    if (detectado === 'ole') exigirOfficeOle(Buffer.from(muestra), extension!);
  }
}

type Firma = 'jpeg' | 'png' | 'webp' | 'gif' | 'pdf' | 'zip' | 'ole';

function empiezaPor(datos: Uint8Array, firma: readonly number[]): boolean {
  return firma.every((byte, indice) => datos[indice] === byte);
}

function detectarFormato(datos: Uint8Array): Firma | null {
  if (empiezaPor(datos, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (empiezaPor(datos, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return 'png';
  if (
    empiezaPor(datos, [0x52, 0x49, 0x46, 0x46]) &&
    datos[8] === 0x57 &&
    datos[9] === 0x45 &&
    datos[10] === 0x42 &&
    datos[11] === 0x50
  )
    return 'webp';
  /* «GIF87a» o «GIF89a». */
  if (
    empiezaPor(datos, [0x47, 0x49, 0x46, 0x38]) &&
    (datos[4] === 0x37 || datos[4] === 0x39) &&
    datos[5] === 0x61
  )
    return 'gif';
  if (empiezaPor(datos, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'pdf';
  if (
    empiezaPor(datos, [0x50, 0x4b, 0x03, 0x04]) ||
    empiezaPor(datos, [0x50, 0x4b, 0x05, 0x06]) ||
    empiezaPor(datos, [0x50, 0x4b, 0x07, 0x08])
  )
    return 'zip';
  if (empiezaPor(datos, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
    return 'ole';
  return null;
}

function esFirmaCompatible(mime: string, firma: Firma): boolean {
  if (mime === 'image/jpeg') return firma === 'jpeg';
  if (mime === 'image/png') return firma === 'png';
  if (mime === 'image/webp') return firma === 'webp';
  if (mime === 'image/gif') return firma === 'gif';
  if (mime === 'application/pdf') return firma === 'pdf';
  if (mime === 'application/zip' || mime.includes('openxmlformats'))
    return firma === 'zip';
  if (
    [
      'application/msword',
      'application/vnd.ms-excel',
      'application/vnd.ms-powerpoint',
    ].includes(mime)
  ) {
    return firma === 'ole';
  }
  return false;
}
