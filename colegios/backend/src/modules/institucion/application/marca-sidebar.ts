import sanitizeHtml from 'sanitize-html';
import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';

/** Solo geometría y texto SVG: sin scripts, estilos, imágenes ni referencias externas. */
export function sanearMarcaSidebar(svg: string): string {
  if (svg.length > 131072 || !/^\s*(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(svg)) {
    throw new ReglaViolada('La marca debe ser un archivo SVG de hasta 128 KB');
  }
  const limpio = sanitizeHtml(svg, {
    allowedTags: ['svg', 'g', 'mask', 'path', 'rect', 'circle', 'ellipse', 'line', 'polygon', 'polyline', 'text', 'tspan', 'title', 'desc'],
    allowedAttributes: {
      svg: ['xmlns', 'viewBox', 'width', 'height'],
      mask: ['id', 'maskUnits', 'maskContentUnits', 'x', 'y', 'width', 'height'],
      '*': ['mask', 'd', 'transform', 'fill', 'fill-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'points', 'font-size', 'font-family', 'font-weight', 'text-anchor'],
    },
    parser: { xmlMode: true, lowerCaseTags: false, lowerCaseAttributeNames: false },
    transformTags: {
      '*': (tagName, attribs) => {
        for (const [key, value] of Object.entries(attribs)) {
          const mascaraLocal = key === 'mask' && /^url\(#[a-zA-Z][\w-]*\)$/.test(value);
          if (!mascaraLocal && /url\s*\(|(?:https?|data|javascript):/i.test(value) && key !== 'xmlns') delete attribs[key];
        }
        return { tagName, attribs };
      },
    },
  });
  if (!/<(?:path|rect|circle|ellipse|line|polygon|polyline|text)[\s>]/.test(limpio)) {
    throw new ReglaViolada('El SVG no contiene una marca visible compatible');
  }
  return limpio;
}
