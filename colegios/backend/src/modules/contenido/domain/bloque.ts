import sanitizeHtml from 'sanitize-html';
import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';
import type { TipoBloqueContenido } from '../infrastructure/entities/contenido.entity';

/**
 * Qué lleva dentro cada tipo de bloque.
 *
 * El cuerpo va en `jsonb`, y eso significa que la base no comprueba nada: sin
 * una validación aquí, un bloque de vídeo puede acabar guardado sin dirección
 * y el fallo no aparece hasta que un alumno abre la lección. Estas reglas son
 * la única defensa, así que viven en el dominio y no repartidas por el DTO.
 *
 * `archivoId` es el puente con el almacén: un bloque de tipo «archivo» o
 * «imagen» no guarda bytes ni rutas, solo el identificador de la ficha. Es
 * también lo que lee el guardián para decidir quién puede descargarlo.
 */

export interface FormaDeBloque {
  /** Campos obligatorios del `contenido`. */
  obligatorios: readonly string[];
  /** Campos admitidos además de los obligatorios. */
  opcionales: readonly string[];
  /** El bloque referencia un archivo del almacén. */
  llevaArchivo: boolean;
}

export const FORMAS: Record<TipoBloqueContenido, FormaDeBloque> = {
  texto: {
    obligatorios: ['texto'],
    /* `formato` distingue el texto de antes —plano, se pinta detectando
       direcciones a mano— del que viene del editor con negrita, listas o
       enlace: ese ya es HTML, y se sanea acá abajo antes de guardarlo. */
    opcionales: ['titulo', 'formato'],
    llevaArchivo: false,
  },
  imagen: {
    obligatorios: ['archivoId'],
    opcionales: ['alt', 'pie'],
    llevaArchivo: true,
  },
  archivo: {
    obligatorios: ['archivoId'],
    opcionales: ['titulo', 'descripcion'],
    llevaArchivo: true,
  },
  video: {
    obligatorios: ['url'],
    opcionales: ['titulo', 'duracion', 'miniatura'],
    llevaArchivo: false,
  },
  podcast: {
    obligatorios: ['url'],
    opcionales: ['titulo', 'episodio', 'duracion'],
    llevaArchivo: false,
  },
  enlace: {
    obligatorios: ['url'],
    opcionales: ['titulo'],
    llevaArchivo: false,
  },
};

/**
 * Comprueba el cuerpo de un bloque y devuelve solo lo que su forma admite.
 *
 * Devuelve una copia filtrada en vez de validar y dejar pasar el original: sin
 * eso, un cliente puede colar campos extra que nadie mira hoy y que mañana
 * alguien lee creyendo que los escribió el profesor.
 */
export function depurarContenido(
  tipo: TipoBloqueContenido,
  contenido: Record<string, unknown>,
): Record<string, unknown> {
  const forma = FORMAS[tipo];
  if (!forma) throw new ReglaViolada(`Tipo de bloque desconocido: ${tipo}`);

  const limpio: Record<string, unknown> = {};

  for (const campo of forma.obligatorios) {
    const valor = contenido[campo];
    if (valor === undefined || valor === null || valor === '') {
      throw new ReglaViolada(`Un bloque de ${tipo} necesita «${campo}»`);
    }
    limpio[campo] = valor;
  }

  for (const campo of forma.opcionales) {
    if (contenido[campo] !== undefined) limpio[campo] = contenido[campo];
  }

  /* El límite de confianza real está acá, no en el editor: da igual qué
     mande el cliente, nada con etiquetas fuera de esta lista —ni `<script>`,
     ni un `onclick`, ni un `javascript:` en un `href`— sobrevive al guardado. */
  if (
    tipo === 'texto' &&
    limpio.formato === 'html' &&
    typeof limpio.texto === 'string'
  ) {
    limpio.texto = sanearHtml(limpio.texto);
  }

  return limpio;
}

/* Solo estas etiquetas y, en el enlace, solo `href` con uno de estos
   protocolos: es lo que impide que un `<script>`, un `onclick` colado a mano
   o un `href="javascript:..."` sobrevivan al guardado. */
const SANEADO: sanitizeHtml.IOptions = {
  allowedTags: [
    'b',
    'strong',
    'i',
    'em',
    'u',
    'ul',
    'ol',
    'li',
    'br',
    'p',
    'div',
    'a',
  ],
  allowedAttributes: { a: ['href'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  disallowedTagsMode: 'discard',
};

function sanearHtml(html: string): string {
  return sanitizeHtml(html, SANEADO);
}

/** El archivo que referencia el bloque, si es de los que llevan uno. */
export function archivoDe(
  tipo: TipoBloqueContenido,
  contenido: Record<string, unknown>,
): string | null {
  if (!FORMAS[tipo]?.llevaArchivo) return null;
  const id = contenido.archivoId;
  return typeof id === 'string' ? id : null;
}
