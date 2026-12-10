import { Inject, Injectable } from '@nestjs/common';
import { degrees, PDFDocument, PDFPage, PDFFont, rgb, type RGB } from 'pdf-lib';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { NoEncontrado } from '../../../shared/common/errores/errores-dominio';
import { descifrarDato } from '../../../shared/seguridad/cifrado-datos';
import {
  ALMACEN_ARCHIVOS,
  type AlmacenArchivos,
} from '../../archivos/domain/almacen';

type DatosRecibo = {
  codigo: string;
  tipo: 'boleta' | 'factura';
  emitidoEn: Date;
  monto: string;
  referencia: string | null;
  medio: string;
  alumno: string;
  alumnoEmail: string;
  alumnoTelefono: string | null;
  alumnoDocumento: string | null;
  alumnoDireccion: string | null;
  aula: string;
  institucion: string;
  codigoModular: string | null;
  ruc: string | null;
  direccionFiscal: string | null;
  pais: string | null;
  correoSoporte: string | null;
  telefonoSoporte: string | null;
  concepto: string | null;
  anulado: boolean;
  logoClave: string | null;
  logoMime: 'image/png' | 'image/jpeg' | null;
};

type LogoInstitucional = {
  contenido: Uint8Array;
  mime: 'image/png' | 'image/jpeg';
};

/**
 * Factura de un comprobante individual.
 *
 * El documento se compone al descargarlo: toma la identidad vigente de la
 * institución, por lo que un cambio de logo, soporte o domicilio del panel
 * se refleja inmediatamente sin conservar copias antiguas del PDF.
 */
@Injectable()
export class ReciboPdfService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    @Inject(ALMACEN_ARCHIVOS) private readonly almacen: AlmacenArchivos,
  ) {}

  async crear(
    comprobanteId: string,
    institucionId: string,
  ): Promise<{ nombre: string; contenido: Uint8Array }> {
    const datos = await this.datos(comprobanteId, institucionId);
    if (!datos) throw new NoEncontrado('el comprobante', comprobanteId);

    const pdf = await PDFDocument.create();
    pdf.setTitle(`Invoice ${datos.codigo}`);
    pdf.setAuthor(datos.institucion);
    pdf.setSubject('Comprobante de pago escolar');
    pdf.setCreator('Kooaly');

    const pagina = pdf.addPage([612, 792]);
    const regular = await pdf.embedFont('Helvetica');
    const negrita = await pdf.embedFont('Helvetica-Bold');
    const color = rgb(0.12, 0.36, 0.86);
    const tinta = rgb(0.16, 0.24, 0.39);
    const secundaria = rgb(0.4, 0.47, 0.61);
    const etiquetaClara = rgb(0.62, 0.68, 0.78);
    const tenue = rgb(0.92, 0.94, 0.97);
    const blanco = rgb(1, 1, 1);
    const dinero = formatoMoneda(datos.monto);
    const fecha = new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'America/Lima',
    }).format(datos.emitidoEn);

    /* El blanco no es plano: dos veladuras del color institucional enmarcan
       la hoja sin competir con la lectura, como la factura de referencia. */
    pagina.drawRectangle({
      x: 0,
      y: 0,
      width: 612,
      height: 792,
      color: blanco,
    });
    dibujarMancha(pagina, 644, 818, color);
    dibujarMancha(pagina, -42, -46, color);

    await this.dibujarEncabezado(
      pdf,
      pagina,
      datos,
      regular,
      negrita,
      color,
      tinta,
      secundaria,
      etiquetaClara,
      fecha,
    );

    const tablaY = 336;
    etiqueta(pagina, 'DESCRIPCIÓN', 72, tablaY + 10, negrita, etiquetaClara);
    textoDerecha(
      pagina,
      'IMPORTE',
      540,
      tablaY + 10,
      negrita,
      etiquetaClara,
      8,
    );
    linea(pagina, 72, tablaY - 2, 540, tablaY - 2, tenue);

    const itemY = tablaY - 24;
    texto(
      pagina,
      limitar(datos.concepto ?? 'Pago recibido', 58),
      72,
      itemY,
      regular,
      secundaria,
      10.5,
    );
    if (datos.referencia) {
      texto(
        pagina,
        limitar(datos.referencia, 72),
        72,
        itemY - 14,
        regular,
        secundaria,
        8.5,
      );
    }
    textoDerecha(pagina, dinero, 540, itemY, regular, secundaria, 10.5);
    const finalTablaY = datos.referencia ? itemY - 27 : itemY - 18;
    linea(pagina, 72, finalTablaY, 540, finalTablaY, tenue);

    const totalX = 315;
    const subtotalY = finalTablaY - 26;
    filaTotal(
      pagina,
      'Subtotal',
      dinero,
      totalX,
      subtotalY,
      regular,
      secundaria,
      tenue,
    );
    filaTotal(
      pagina,
      'Impuestos (0%)',
      formatoMoneda(0),
      totalX,
      subtotalY - 22,
      regular,
      secundaria,
      tenue,
    );
    filaTotal(
      pagina,
      'Total',
      dinero,
      totalX,
      subtotalY - 44,
      regular,
      secundaria,
      tenue,
    );

    if (datos.correoSoporte || datos.telefonoSoporte) {
      textoSegmentado(
        pagina,
        [
          {
            valor: datos.correoSoporte
              ? 'Para cualquier duda sobre esta factura, puede enviar un correo a '
              : 'Para cualquier duda sobre esta factura, puede llamar al ',
            color: tinta,
          },
          ...(datos.correoSoporte
            ? [{ valor: datos.correoSoporte, color }]
            : []),
          ...(datos.correoSoporte && datos.telefonoSoporte
            ? [{ valor: ' o llamar al ', color: tinta }]
            : []),
          ...(datos.telefonoSoporte
            ? [{ valor: datos.telefonoSoporte, color }]
            : []),
          { valor: '.', color: tinta },
        ],
        72,
        90,
        468,
        regular,
        10.2,
        15,
      );
    } else {
      textoEnvuelto(
        pagina,
        'Para cualquier duda sobre esta factura, comuníquese con la institución.',
        72,
        90,
        468,
        regular,
        tinta,
        10.2,
        15,
      );
    }

    if (datos.anulado) {
      pagina.drawText('ANULADO', {
        x: 164,
        y: 342,
        size: 48,
        font: negrita,
        color: rgb(0.82, 0.16, 0.2),
        opacity: 0.16,
        rotate: degrees(25),
      });
    }

    return {
      nombre: `${datos.tipo}-${datos.codigo}.pdf`.replace(
        /[^a-zA-Z0-9._-]/g,
        '_',
      ),
      contenido: await pdf.save(),
    };
  }

  private async dibujarEncabezado(
    pdf: PDFDocument,
    pagina: PDFPage,
    datos: DatosRecibo,
    regular: PDFFont,
    negrita: PDFFont,
    color: RGB,
    tinta: RGB,
    secundaria: RGB,
    etiquetaClara: RGB,
    fecha: string,
  ): Promise<void> {
    const logo = await this.cargarLogo(datos);
    if (logo) {
      const imagen =
        logo.mime === 'image/png'
          ? await pdf.embedPng(logo.contenido)
          : await pdf.embedJpg(logo.contenido);
      const escala = Math.min(66 / imagen.width, 66 / imagen.height);
      pagina.drawImage(imagen, {
        x: 72,
        y: 666,
        width: imagen.width * escala,
        height: imagen.height * escala,
      });
    } else {
      pagina.drawRectangle({ x: 72, y: 666, width: 60, height: 60, color });
      pagina.drawText(datos.institucion.slice(0, 1).toUpperCase(), {
        x: 91,
        y: 684,
        size: 28,
        font: negrita,
        color: rgb(1, 1, 1),
      });
    }

    const emisor = [
      datos.institucion,
      datos.codigoModular ? `Registro: ${datos.codigoModular}` : null,
      datos.ruc ? `RUC: ${datos.ruc}` : null,
      datos.correoSoporte,
      datos.telefonoSoporte,
      datos.direccionFiscal,
      datos.pais,
    ].filter((v): v is string => Boolean(v));
    let yEmisor = 645;
    emisor.forEach((valor, indice) => {
      texto(
        pagina,
        limitar(valor, 42),
        72,
        yEmisor,
        indice === 0 ? negrita : regular,
        indice === 0 ? tinta : tinta,
        indice === 0 ? 12.2 : 9.8,
      );
      yEmisor -= indice === 0 ? 20 : 14;
    });

    textoDerecha(pagina, 'Invoice', 540, 702, negrita, color, 30);
    textoDerecha(pagina, fecha, 540, 668, negrita, tinta, 14);
    textoDerecha(pagina, `#${datos.codigo}`, 540, 647, negrita, tinta, 13);
    textoDerecha(pagina, 'Facturado a:', 540, 610, regular, etiquetaClara, 8);

    const pagador = [
      datos.alumno,
      datos.alumnoDocumento ? `Documento: ${datos.alumnoDocumento}` : null,
      datos.alumnoTelefono ? `Teléfono: ${datos.alumnoTelefono}` : null,
      datos.alumnoEmail,
      datos.alumnoDireccion,
      datos.pais ?? 'Perú',
      datos.aula ? `Aula: ${datos.aula}` : null,
      `Medio de pago: ${datos.medio}`,
    ].filter((v): v is string => Boolean(v));
    let yPagador = 594;
    pagador.forEach((valor, indice) => {
      const lineas = dividirTexto(valor, indice === 0 ? 33 : 43);
      for (const lineaTexto of lineas) {
        textoDerecha(
          pagina,
          lineaTexto,
          540,
          yPagador,
          indice === 0 ? negrita : regular,
          indice === 0 ? tinta : secundaria,
          indice === 0 ? 10 : 9,
        );
        yPagador -= 13;
      }
    });
  }

  private async datos(
    comprobanteId: string,
    institucionId: string,
  ): Promise<DatosRecibo | null> {
    const fila = await this.bd.uno<DatosRecibo>(
      `SELECT cp.serie || '-' || LPAD(cp.numero::text, 6, '0') AS codigo, cp.tipo,
              cp.emitido_en AS "emitidoEn", p.monto, p.referencia, mp.nombre AS medio,
              concat_ws(' ', u.nombres, u.apellidos) AS alumno,
              u.email::text AS "alumnoEmail", u.telefono AS "alumnoTelefono",
              u.doc_numero AS "alumnoDocumento",
              COALESCE(al.direccion, ap.direccion) AS "alumnoDireccion",
              g.nombre || ' ' || au.letra AS aula, i.nombre AS institucion,
              i.codigo_modular AS "codigoModular", i.ruc,
              i.direccion_fiscal AS "direccionFiscal", i.pais,
              i.correo_soporte AS "correoSoporte", i.telefono_soporte AS "telefonoSoporte",
              (SELECT string_agg(DISTINCT cc.nombre, ', ')
                 FROM pago_aplicaciones pa JOIN cargos c ON c.id = pa.cargo_id
                 JOIN conceptos_cobrables cc ON cc.id = c.concepto_id
                WHERE pa.pago_id = p.id AND pa.eliminado_en IS NULL) AS concepto,
              (p.estado = 'anulado') AS anulado,
              logo.clave AS "logoClave", logo.mime AS "logoMime"
         FROM comprobantes cp
         JOIN pagos p ON p.id = cp.pago_id
         JOIN medios_pago mp ON mp.id = p.medio_pago_id
         JOIN matriculas m ON m.id = p.matricula_id
         JOIN alumnos al ON al.id = m.alumno_id
         JOIN usuarios u ON u.id = al.usuario_id
         JOIN aulas au ON au.id = m.aula_id
         JOIN grados g ON g.id = au.grado_id
         JOIN anios_lectivos an ON an.id = au.anio_lectivo_id
         JOIN instituciones i ON i.id = an.institucion_id
         LEFT JOIN LATERAL (
           SELECT ap.direccion FROM apoderado_alumno va
           JOIN apoderados ap ON ap.id = va.apoderado_id
           WHERE va.alumno_id = al.id AND va.eliminado_en IS NULL
             AND va.desde <= CURRENT_DATE AND (va.hasta IS NULL OR va.hasta >= CURRENT_DATE)
           ORDER BY va.es_principal DESC LIMIT 1
         ) ap ON true
         LEFT JOIN archivos logo ON logo.id = i.logo_archivo_id AND logo.eliminado_en IS NULL
        WHERE cp.id = $1 AND i.id = $2 AND cp.eliminado_en IS NULL LIMIT 1`,
      [comprobanteId, institucionId],
    );
    /* Teléfono, documento y dirección se guardan cifrados. */
    return (
      fila && {
        ...fila,
        alumnoTelefono: descifrarDato(fila.alumnoTelefono),
        alumnoDocumento: descifrarDato(fila.alumnoDocumento),
        alumnoDireccion: descifrarDato(fila.alumnoDireccion),
      }
    );
  }

  private async cargarLogo(
    datos: DatosRecibo,
  ): Promise<LogoInstitucional | null> {
    if (!datos.logoClave || !datos.logoMime) return null;
    try {
      const flujo = await this.almacen.leer(datos.logoClave);
      const trozos: Buffer[] = [];
      for await (const trozo of flujo)
        trozos.push(Buffer.isBuffer(trozo) ? trozo : Buffer.from(trozo));
      return { contenido: Buffer.concat(trozos), mime: datos.logoMime };
    } catch {
      return null;
    }
  }
}

function formatoMoneda(valor: string | number): string {
  return `S/ ${Number(valor).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function limitar(valor: string, maximo: number): string {
  const limpio = valor.replace(/\s+/g, ' ').trim();
  return limpio.length > maximo ? `${limpio.slice(0, maximo - 1)}…` : limpio;
}
function etiqueta(
  p: PDFPage,
  valor: string,
  x: number,
  y: number,
  fuente: PDFFont,
  color: RGB,
) {
  p.drawText(valor, { x, y, size: 8, font: fuente, color });
}
function texto(
  p: PDFPage,
  valor: string,
  x: number,
  y: number,
  fuente: PDFFont,
  color: RGB,
  size = 10,
) {
  p.drawText(valor, { x, y, size, font: fuente, color });
}
function textoDerecha(
  p: PDFPage,
  valor: string,
  x: number,
  y: number,
  fuente: PDFFont,
  color: RGB,
  size = 10,
) {
  p.drawText(valor, {
    x: x - fuente.widthOfTextAtSize(valor, size),
    y,
    size,
    font: fuente,
    color,
  });
}
function linea(
  p: PDFPage,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: RGB,
) {
  p.drawLine({
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    thickness: 0.8,
    color,
  });
}
function filaTotal(
  p: PDFPage,
  etiquetaTotal: string,
  valor: string,
  x: number,
  y: number,
  fuente: PDFFont,
  color: RGB,
  lineaColor: RGB,
) {
  texto(p, etiquetaTotal, x, y, fuente, color, 10.5);
  textoDerecha(p, valor, 540, y, fuente, color, 10.5);
  linea(p, x, y - 12, 540, y - 12, lineaColor);
}
function dividirTexto(valor: string, maximo: number): string[] {
  const palabras = valor.split(/\s+/);
  const lineas: string[] = [];
  let lineaActual = '';
  for (const palabra of palabras) {
    const candidata = lineaActual ? `${lineaActual} ${palabra}` : palabra;
    if (candidata.length > maximo && lineaActual) {
      lineas.push(lineaActual);
      lineaActual = palabra;
    } else lineaActual = candidata;
  }
  if (lineaActual) lineas.push(lineaActual);
  return lineas.slice(0, 3);
}
function textoEnvuelto(
  p: PDFPage,
  valor: string,
  x: number,
  y: number,
  ancho: number,
  fuente: PDFFont,
  color: RGB,
  size: number,
  alto: number,
) {
  const palabras = valor.split(/\s+/);
  let lineaActual = '';
  let fila = 0;
  for (const palabra of palabras) {
    const candidata = lineaActual ? `${lineaActual} ${palabra}` : palabra;
    if (fuente.widthOfTextAtSize(candidata, size) > ancho && lineaActual) {
      texto(p, lineaActual, x, y - fila * alto, fuente, color, size);
      fila += 1;
      lineaActual = palabra;
    } else lineaActual = candidata;
  }
  if (lineaActual)
    texto(p, lineaActual, x, y - fila * alto, fuente, color, size);
}
function textoSegmentado(
  p: PDFPage,
  segmentos: Array<{ valor: string; color: RGB }>,
  x: number,
  y: number,
  ancho: number,
  fuente: PDFFont,
  size: number,
  alto: number,
) {
  let cursorX = x;
  let cursorY = y;
  const limite = x + ancho;
  for (const segmento of segmentos) {
    const partes = segmento.valor.split(/(\s+)/).filter(Boolean);
    for (const parte of partes) {
      const medida = fuente.widthOfTextAtSize(parte, size);
      if (cursorX !== x && cursorX + medida > limite) {
        cursorX = x;
        cursorY -= alto;
      }
      texto(p, parte, cursorX, cursorY, fuente, segmento.color, size);
      cursorX += medida;
    }
  }
}
function dibujarMancha(p: PDFPage, x: number, y: number, color: RGB) {
  /* Muchas veladuras de opacidad mínima simulan una mancha radial sin que
     se perciba el borde de un círculo dibujado. */
  for (let paso = 0; paso < 30; paso += 1) {
    p.drawCircle({ x, y, size: 350 - paso * 8, color, opacity: 0.004 });
  }
}
