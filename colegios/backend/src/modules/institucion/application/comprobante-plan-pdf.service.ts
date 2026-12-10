import { Inject, Injectable } from '@nestjs/common';
import {
  degrees,
  PDFDocument,
  rgb,
  type PDFFont,
  type PDFPage,
  type RGB,
} from 'pdf-lib';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { NoEncontrado } from '../../../shared/common/errores/errores-dominio';
import { CODIGO_PAGO_PLAN } from './facturacion.service';

/**
 * Quien cobra: Kooaly.
 *
 * Fijo en el código porque es uno solo para todos los colegios. El RUC y el
 * domicilio fiscal todavía no están definidos (ver los términos de la
 * landing); cuando lo estén, van acá y salen en cada comprobante.
 */
const EMISOR = {
  nombre: 'Kooaly',
  razonSocial: 'KooalyEdu',
  ruc: null as string | null,
  correo: 'soporte@kooalyedu.com',
  telefono: '+51 955 248 473',
  pais: 'Perú',
};

const NOMBRES_PLAN: Record<string, string> = {
  mensual: 'Mensual',
  anual: 'Anual',
  personalizado: 'Personalizado',
};

type DatosComprobante = {
  codigo: string;
  plan: string;
  concepto: string;
  periodoDesde: string;
  periodoHasta: string;
  monto: string;
  moneda: string;
  medio: string;
  referencia: string | null;
  pagadoEn: Date;
  anulado: boolean;
  colegio: string;
  ruc: string | null;
  direccionFiscal: string | null;
  pais: string | null;
};

/**
 * El comprobante en PDF de un pago del colegio a Kooaly.
 *
 * Se compone al descargarlo, como los recibos de tesorería: los datos del
 * colegio —nombre, RUC, domicilio— son los vigentes en Configuración, así
 * que corregirlos ahí corrige también los comprobantes ya emitidos.
 */
@Injectable()
export class ComprobantePlanPdfService {
  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async crear(
    pagoId: string,
    institucionId: string,
  ): Promise<{ nombre: string; contenido: Uint8Array }> {
    const datos = await this.bd.uno<DatosComprobante>(
      `SELECT ${CODIGO_PAGO_PLAN} AS codigo, pp.plan, pp.concepto,
              to_char(pp.periodo_desde, 'DD/MM/YYYY') AS "periodoDesde",
              to_char(pp.periodo_hasta, 'DD/MM/YYYY') AS "periodoHasta",
              pp.monto::text AS monto, pp.moneda, pp.medio, pp.referencia,
              pp.pagado_en AS "pagadoEn", pp.anulado_en IS NOT NULL AS anulado,
              i.nombre AS colegio, i.ruc, i.direccion_fiscal AS "direccionFiscal", i.pais
         FROM pagos_plan pp
         JOIN instituciones i ON i.id = pp.institucion_id
        WHERE pp.id = $1 AND pp.institucion_id = $2 AND pp.eliminado_en IS NULL`,
      [pagoId, institucionId],
    );
    if (!datos) throw new NoEncontrado('el comprobante', pagoId);

    return {
      nombre: `comprobante-${datos.codigo}.pdf`.replace(
        /[^a-zA-Z0-9._-]/g,
        '_',
      ),
      contenido: await componer(datos),
    };
  }
}

/** Separado del servicio para poder probarlo sin base de datos. */
export async function componer(datos: DatosComprobante): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Comprobante ${datos.codigo}`);
  pdf.setAuthor(EMISOR.razonSocial);
  pdf.setSubject(
    `Pago del plan ${NOMBRES_PLAN[datos.plan] ?? datos.plan} de Kooaly`,
  );
  pdf.setCreator('Kooaly');

  const p = pdf.addPage([612, 792]);
  const regular = await pdf.embedFont('Helvetica');
  const negrita = await pdf.embedFont('Helvetica-Bold');
  const azul = rgb(0.18, 0.43, 0.94);
  const tinta = rgb(0.1, 0.12, 0.16);
  const secundaria = rgb(0.34, 0.37, 0.44);
  const tenue = rgb(0.6, 0.64, 0.7);
  const linea = rgb(0.89, 0.91, 0.94);

  const fecha = new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Lima',
  }).format(new Date(datos.pagadoEn));
  const total = formatoMoneda(datos.monto, datos.moneda);

  /* ── Emisor ─────────────────────────────────────────────── */
  p.drawRectangle({ x: 72, y: 680, width: 44, height: 44, color: azul });
  p.drawText('K', {
    x: 84.5,
    y: 692,
    size: 24,
    font: negrita,
    color: rgb(1, 1, 1),
  });
  p.drawText(EMISOR.nombre, {
    x: 126,
    y: 696,
    size: 20,
    font: negrita,
    color: tinta,
  });

  let y = 650;
  for (const [i, valor] of [
    EMISOR.razonSocial,
    EMISOR.ruc ? `RUC: ${EMISOR.ruc}` : null,
    EMISOR.correo,
    EMISOR.telefono,
    EMISOR.pais,
  ]
    .filter((v): v is string => Boolean(v))
    .entries()) {
    texto(
      p,
      valor,
      72,
      y,
      i === 0 ? negrita : regular,
      i === 0 ? tinta : secundaria,
      i === 0 ? 11 : 9.5,
    );
    y -= 14;
  }

  /* ── Documento ──────────────────────────────────────────── */
  derecha(p, 'Comprobante de pago', 540, 700, negrita, azul, 20);
  derecha(p, `#${datos.codigo}`, 540, 676, negrita, tinta, 12);
  derecha(p, `Fecha de pago: ${fecha}`, 540, 660, regular, secundaria, 9.5);

  /* ── Cliente: el colegio ────────────────────────────────── */
  derecha(p, 'FACTURADO A', 540, 618, negrita, tenue, 7.5);
  y = 602;
  for (const [i, valor] of [
    datos.colegio,
    datos.ruc ? `RUC: ${datos.ruc}` : null,
    datos.direccionFiscal,
    datos.pais,
  ]
    .filter((v): v is string => Boolean(v))
    .entries()) {
    derecha(
      p,
      limitar(valor, 52),
      540,
      y,
      i === 0 ? negrita : regular,
      i === 0 ? tinta : secundaria,
      i === 0 ? 11 : 9.5,
    );
    y -= 14;
  }

  /* ── Detalle ────────────────────────────────────────────── */
  const tablaY = 500;
  texto(p, 'DESCRIPCIÓN', 72, tablaY, negrita, tenue, 7.5);
  derecha(p, 'IMPORTE', 540, tablaY, negrita, tenue, 7.5);
  raya(p, tablaY - 10, linea);

  texto(p, limitar(datos.concepto, 64), 72, tablaY - 32, negrita, tinta, 10.5);
  derecha(p, total, 540, tablaY - 32, regular, tinta, 10.5);
  texto(
    p,
    `Plan ${NOMBRES_PLAN[datos.plan] ?? datos.plan} · del ${datos.periodoDesde} al ${datos.periodoHasta}`,
    72,
    tablaY - 48,
    regular,
    secundaria,
    9.5,
  );
  texto(
    p,
    limitar(
      `Medio de pago: ${datos.medio}${datos.referencia ? ` · Ref. ${datos.referencia}` : ''}`,
      80,
    ),
    72,
    tablaY - 62,
    regular,
    secundaria,
    9.5,
  );
  raya(p, tablaY - 78, linea);

  /* ── Totales ────────────────────────────────────────────── */
  let ty = tablaY - 104;
  for (const [etiqueta, valor, fuerte] of [
    ['Subtotal', total, false],
    ['Total pagado', total, true],
  ] as const) {
    texto(
      p,
      etiqueta,
      340,
      ty,
      fuerte ? negrita : regular,
      fuerte ? tinta : secundaria,
      10.5,
    );
    derecha(
      p,
      valor,
      540,
      ty,
      fuerte ? negrita : regular,
      fuerte ? tinta : secundaria,
      10.5,
    );
    p.drawLine({
      start: { x: 340, y: ty - 10 },
      end: { x: 540, y: ty - 10 },
      thickness: 0.8,
      color: linea,
    });
    ty -= 26;
  }

  /* ── Pie ────────────────────────────────────────────────── */
  texto(p, 'Gracias por confiar en Kooaly.', 72, 110, negrita, tinta, 10);
  texto(
    p,
    `Para cualquier duda sobre este comprobante, escríbenos a ${EMISOR.correo} o llámanos al ${EMISOR.telefono}.`,
    72,
    94,
    regular,
    secundaria,
    9,
  );

  if (datos.anulado) {
    p.drawText('ANULADO', {
      x: 164,
      y: 330,
      size: 48,
      font: negrita,
      color: rgb(0.82, 0.16, 0.2),
      opacity: 0.16,
      rotate: degrees(25),
    });
  }

  return pdf.save();
}

/** `S/ 4,000.00`. Con espacio común: el no separable de ICU no siempre está en la fuente. */
function formatoMoneda(valor: string, moneda: string): string {
  const numero = Number(valor).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${moneda === 'PEN' ? 'S/' : moneda} ${numero}`;
}

function limitar(valor: string, maximo: number): string {
  const limpio = valor.replace(/\s+/g, ' ').trim();
  return limpio.length > maximo ? `${limpio.slice(0, maximo - 1)}…` : limpio;
}

function texto(
  p: PDFPage,
  valor: string,
  x: number,
  y: number,
  fuente: PDFFont,
  color: RGB,
  size: number,
) {
  p.drawText(valor, { x, y, size, font: fuente, color });
}

function derecha(
  p: PDFPage,
  valor: string,
  x: number,
  y: number,
  fuente: PDFFont,
  color: RGB,
  size: number,
) {
  texto(
    p,
    valor,
    x - fuente.widthOfTextAtSize(valor, size),
    y,
    fuente,
    color,
    size,
  );
}

function raya(p: PDFPage, y: number, color: RGB) {
  p.drawLine({
    start: { x: 72, y },
    end: { x: 540, y },
    thickness: 0.8,
    color,
  });
}
