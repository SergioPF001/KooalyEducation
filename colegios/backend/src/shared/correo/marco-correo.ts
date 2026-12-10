/**
 * El marco común de los correos transaccionales, con la composición de los
 * correos de Tebex: la marca del menú expandido centrada arriba, el título
 * centrado en negro, el cuerpo sobre una tarjeta blanca y, fuera de ella, la
 * marca en gris con las líneas del pie en gris.
 *
 * Deliberadamente sin imágenes remotas ni CSS externo: los clientes de correo
 * los eliminan con frecuencia. Las marcas viajan adjuntas (CID).
 *
 * Todo lo que entra como texto se escapa aquí; `bloque` es el único fragmento
 * HTML, y lo arma cada plantilla escapando sus propios datos.
 */
export interface ImagenEnlazada {
  cid: string;
  ancho: number;
  alto: number;
}

/** La marca del colegio tal como la usa una plantilla. */
export interface MarcaPlantilla {
  nombre: string;
  /** La marca del menú expandido, adjunta por CID; sin ella va el nombre. */
  cabecera?: ImagenEnlazada | null;
  /** La misma marca en gris para el pie. */
  pie?: ImagenEnlazada | null;
  /** Las líneas grises bajo la marca del pie. */
  lineasPie?: string[];
}

export interface PartesCorreo extends Omit<MarcaPlantilla, 'nombre'> {
  marca: string;
  titulo: string;
  /** A quién se saluda: su nombre, o su correo si no lo tiene. */
  saludo: string;
  descripcion: string;
  /** El contenido central, ya en HTML. */
  bloque: string;
  /** Párrafos bajo el bloque. */
  cierre: string[];
}

/** Los tonos del marco: negro para leer, grises para lo secundario. */
export const TONOS = {
  texto: '#111111',
  fondo: '#f4f4f4',
  tarjeta: '#ffffff',
  caja: '#f6f6f6',
  borde: '#dddddd',
  gris: '#9a9a9a',
} as const;

const FUENTE = 'Arial,Helvetica,sans-serif';

export function marcoCorreo(partes: PartesCorreo): string {
  const marcaHtml = escaparHtml(partes.marca);
  const cabecera = partes.cabecera
    ? imagen(partes.cabecera, marcaHtml)
    : `<div style="color:${TONOS.texto};font-size:24px;font-weight:700;letter-spacing:-.3px;">${marcaHtml}</div>`;
  const marcaPie = partes.pie
    ? `<tr><td align="center" style="padding:0 0 18px;">${imagen(partes.pie, marcaHtml)}</td></tr>`
    : '';
  const lineasPie = (
    partes.lineasPie ?? [`© ${new Date().getFullYear()} ${partes.marca}`]
  )
    .map(
      (linea) =>
        `<p style="margin:0 0 12px;color:${TONOS.gris};font-size:12px;line-height:18px;${linea.startsWith('©') ? 'font-weight:700;' : ''}">${escaparHtml(linea)}</p>`,
    )
    .join('\n            ');
  const parrafo = (texto: string) =>
    `<p style="margin:0 0 18px;color:${TONOS.texto};font-size:14px;line-height:22px;">${escaparHtml(texto)}</p>`;

  return `<!doctype html>
<html lang="es">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>
  <body style="margin:0;padding:0;background:${TONOS.fondo};color:${TONOS.texto};font-family:${FUENTE};-webkit-font-smoothing:antialiased;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${TONOS.fondo};font-family:${FUENTE};">
      <tr><td align="center" style="padding:32px 12px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;">
          <tr><td style="background:${TONOS.tarjeta};padding:44px 48px 30px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
              <tr><td align="center" style="padding:0 0 38px;">${cabecera}</td></tr>
              <tr><td align="center" style="padding:0 0 34px;">
                <h1 style="margin:0;color:${TONOS.texto};font-family:${FUENTE};font-size:22px;line-height:30px;font-weight:700;">${escaparHtml(partes.titulo)}</h1>
              </td></tr>
              <tr><td>
                ${parrafo(`Hola, ${partes.saludo}:`)}
                ${parrafo(partes.descripcion)}
                <div style="margin:0 0 22px;">${partes.bloque}</div>
                ${partes.cierre.map(parrafo).join('\n                ')}
              </td></tr>
            </table>
          </td></tr>
          <tr><td align="center" style="padding:34px 24px 8px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;">
              ${marcaPie}
              <tr><td align="center">
            ${lineasPie}
              </td></tr>
            </table>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

function imagen(img: ImagenEnlazada, alt: string): string {
  return `<img src="cid:${escaparHtml(img.cid)}" width="${img.ancho}" height="${img.alto}" alt="${alt}" style="display:block;width:${img.ancho}px;height:${img.alto}px;border:0;outline:none;text-decoration:none;" />`;
}

/** La caja del código: fondo gris claro y un filo negro a la izquierda. */
export function cajaCodigo(codigo: string): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${TONOS.caja};border-left:4px solid ${TONOS.texto};">
                  <tr><td style="padding:22px 26px;color:${TONOS.texto};font-family:${FUENTE};font-size:22px;line-height:28px;font-weight:700;letter-spacing:4px;">${escaparHtml(codigo)}</td></tr>
                </table>`;
}

/** Datos en dos columnas dentro de un recuadro fino, como el aviso de Tebex. */
export function cajaDatos(filas: [string, string][]): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid ${TONOS.borde};">
                  <tr><td style="padding:10px 20px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      ${filas
                        .map(
                          ([etiqueta, valor]) => `<tr>
                        <td valign="top" style="padding:8px 12px 8px 0;color:${TONOS.texto};font-size:13px;line-height:20px;font-weight:700;white-space:nowrap;">${escaparHtml(etiqueta)}:</td>
                        <td valign="top" align="right" style="padding:8px 0;color:${TONOS.texto};font-size:13px;line-height:20px;text-align:right;word-break:break-word;">${escaparHtml(valor)}</td>
                      </tr>`,
                        )
                        .join('\n                      ')}
                    </table>
                  </td></tr>
                </table>`;
}

/** El nombre del colegio para el correo, o la marca neutral si no hay uno. */
export function limpiarMarca(valor: string | undefined): string {
  const normalizado = valor?.replace(/\s+/g, ' ').trim();
  return normalizado || 'Kooaly';
}

export function escaparHtml(valor: string): string {
  return valor.replace(/[&<>'"]/g, (caracter) => {
    const entidades: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;',
    };
    return entidades[caracter] ?? caracter;
  });
}
