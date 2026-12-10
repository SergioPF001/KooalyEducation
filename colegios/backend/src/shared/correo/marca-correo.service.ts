import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Resvg } from '@resvg/resvg-js';
import { BASE_DE_DATOS, type BaseDeDatos } from '../database/base-de-datos';
import { limpiarMarca } from './marco-correo';

/** Una imagen adjunta al correo y enlazada por CID, con su tamaño en pantalla. */
export interface ImagenCorreo {
  cid: string;
  archivo: string;
  /** PNG en base64, como lo espera Resend. */
  png: string;
  ancho: number;
  alto: number;
}

/** Lo que el correo necesita del colegio, leído en el momento de enviarlo. */
export interface MarcaCorreo {
  nombre: string;
  /** La marca del menú expandido, tal cual la configuró el colegio. */
  cabecera: ImagenCorreo | null;
  /** La misma marca, en gris, para el pie. */
  pie: ImagenCorreo | null;
  /** Las líneas grises del pie: dirección, contacto, derechos. */
  lineasPie: string[];
}

interface FilaInstitucion {
  nombre: string;
  marca_sidebar_svg: string | null;
  direccion_fiscal: string | null;
  pais: string | null;
  ruc: string | null;
  correo_soporte: string | null;
  telefono_soporte: string | null;
}

/* Alto en pantalla de cada marca y ancho máximo; se rasteriza al triple para
   que se vea nítida en pantallas de alta densidad. */
const CABECERA = { alto: 34, anchoMaximo: 230, cid: 'marca-cabecera' };
const PIE = { alto: 24, anchoMaximo: 160, cid: 'marca-pie' };
const DENSIDAD = 3;
const GRIS = '#a3a3a3';
const MAXIMO_EN_MEMORIA = 24;

/**
 * La marca del colegio para los correos.
 *
 * Se lee de la base en cada envío —el trabajador de la cola lo hace segundos
 * después de pedirse el correo—, así que el correo sale con la marca que el
 * colegio tenga configurada en ese momento, sin reiniciar nada. Lo único que
 * se guarda es el PNG ya rasterizado, indexado por el contenido del SVG: si
 * la marca cambia, cambia la clave.
 *
 * Los clientes de correo (Gmail, Outlook) no muestran SVG, por eso se
 * convierte a PNG y viaja adjunto con CID en vez de enlazarse.
 */
@Injectable()
export class MarcaCorreoService {
  private readonly log = new Logger('MarcaCorreo');
  private readonly rasterizadas = new Map<string, ImagenCorreo | null>();
  private predeterminada: Promise<string | null> | null = null;

  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async de(
    institucionId: string | undefined,
    nombreRespaldo?: string,
  ): Promise<MarcaCorreo> {
    const fila = await this.institucion(institucionId);
    const nombre = limpiarMarca(fila?.nombre ?? nombreRespaldo);
    const svg = fila?.marca_sidebar_svg ?? (await this.marcaPredeterminada());
    return {
      nombre,
      cabecera: svg ? this.rasterizar(svg, CABECERA, null) : null,
      pie: svg ? this.rasterizar(svg, PIE, GRIS) : null,
      lineasPie: lineasDelPie(nombre, fila),
    };
  }

  /** La marca nunca frena un correo de seguridad: sin base, va la neutral. */
  private async institucion(
    institucionId: string | undefined,
  ): Promise<FilaInstitucion | null> {
    if (!institucionId) return null;
    try {
      return await this.bd.uno<FilaInstitucion>(
        `SELECT nombre, marca_sidebar_svg, direccion_fiscal, pais, ruc,
                correo_soporte, telefono_soporte
           FROM instituciones WHERE id = $1 AND eliminado_en IS NULL`,
        [institucionId],
      );
    } catch (error) {
      this.log.warn(
        `No se pudo leer la marca del colegio: ${(error as Error).message}`,
      );
      return null;
    }
  }

  /** «Kooaly Educación», la misma que muestran los portales sin marca propia. */
  private marcaPredeterminada(): Promise<string | null> {
    this.predeterminada ??= readFile(
      join(
        process.cwd(),
        '..',
        'packages',
        'api',
        'assets',
        'kooaly-educacion.svg',
      ),
      'utf8',
    ).catch(() => null);
    return this.predeterminada;
  }

  private rasterizar(
    svg: string,
    medida: typeof CABECERA,
    gris: string | null,
  ): ImagenCorreo | null {
    const clave = createHash('sha256')
      .update(`${medida.cid}\n${gris ?? ''}\n${svg}`)
      .digest('hex');
    if (this.rasterizadas.has(clave))
      return this.rasterizadas.get(clave) ?? null;

    let imagen: ImagenCorreo | null = null;
    try {
      const fuente = gris ? enSilueta(svg, gris) : svg;
      const proporcion = proporcionDe(svg);
      const alto = Math.min(medida.alto, medida.anchoMaximo / proporcion);
      const ancho = Math.round(alto * proporcion);
      const render = new Resvg(fuente, {
        fitTo: { mode: 'height', value: Math.round(alto * DENSIDAD) },
        font: { loadSystemFonts: true },
      }).render();
      imagen = {
        cid: medida.cid,
        archivo: `${medida.cid}.png`,
        png: Buffer.from(render.asPng()).toString('base64'),
        ancho,
        alto: Math.round(alto),
      };
    } catch (error) {
      this.log.warn(
        `No se pudo convertir la marca a PNG: ${(error as Error).message}`,
      );
    }
    if (this.rasterizadas.size >= MAXIMO_EN_MEMORIA) {
      const masAntigua = this.rasterizadas.keys().next().value;
      if (masAntigua) this.rasterizadas.delete(masAntigua);
    }
    this.rasterizadas.set(clave, imagen);
    return imagen;
  }
}

/** Ancho / alto según el viewBox, o el tamaño declarado si no lo hay. */
export function proporcionDe(svg: string): number {
  const apertura = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? '';
  const caja =
    /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(
      apertura,
    );
  const ancho = Number(
    caja?.[1] ?? /\bwidth\s*=\s*["']([\d.]+)/i.exec(apertura)?.[1],
  );
  const alto = Number(
    caja?.[2] ?? /\bheight\s*=\s*["']([\d.]+)/i.exec(apertura)?.[1],
  );
  return ancho > 0 && alto > 0 ? ancho / alto : 4;
}

/**
 * La marca como silueta de un solo color, para el pie: se pinta el color
 * dentro de la forma de la marca y se conservan sus calados (la cara del
 * koala, el birrete).
 */
export function enSilueta(svg: string, color: string): string {
  const filtro = `<defs><filter id="kooaly-silueta" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feFlood flood-color="${color}"/><feComposite in2="SourceAlpha" operator="in"/></filter></defs><g filter="url(#kooaly-silueta)">`;
  return svg
    .replace(/(<svg\b[^>]*>)/i, `$1${filtro}`)
    .replace(/<\/svg>\s*$/i, '</g></svg>');
}

/** Lo que va en gris bajo la marca del pie, como el pie de Tebex. */
export function lineasDelPie(
  nombre: string,
  fila: FilaInstitucion | null,
  ahora = new Date(),
): string[] {
  const anio = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    year: 'numeric',
  }).format(ahora);
  const lugar = [fila?.direccion_fiscal, fila?.pais].filter(Boolean).join(', ');
  const contacto = [fila?.correo_soporte, fila?.telefono_soporte]
    .filter(Boolean)
    .join(' · ');
  return [
    [nombre, lugar].filter(Boolean).join(', ') +
      (fila?.ruc ? `. RUC ${fila.ruc}.` : ''),
    contacto ? `Soporte: ${contacto}` : '',
    `© ${anio} ${nombre}. Todos los derechos reservados.`,
    `Recibes este correo porque tienes una cuenta en el portal de ${nombre}.`,
  ].filter(Boolean);
}
