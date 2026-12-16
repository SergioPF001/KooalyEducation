import { Controller, Get, Inject, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import fontkit from '@pdf-lib/fontkit';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { esEquipo, UsuarioActual, type Usuario } from '../auth/sesion';
import { Bd } from '../bd/bd.service';
import { exigirAcceso, exigirUuid, NOMBRE_PLAN } from '../comun/comun';
import { CONFIG, type Config } from '../config';
import { fechaLarga, soles } from '../correo/plantillas';
import { LOGO_PNG } from './logo';

/* Plus Jakarta Sans, la tipografía de los portales, la landing y el panel
   (licencia SIL OFL, en assets/fuentes). Desde src/ y desde dist/ la carpeta
   assets queda dos niveles arriba. */
const FUENTES = join(__dirname, '..', '..', 'assets', 'fuentes');
const JAKARTA = readFileSync(join(FUENTES, 'PlusJakartaSans_400Regular.ttf'));
const JAKARTA_NEGRITA = readFileSync(join(FUENTES, 'PlusJakartaSans_700Bold.ttf'));

export interface Facturacion {
  razonSocial?: string;
  ruc?: string;
  direccion?: string;
  correo?: string;
}

interface Comprobante {
  id: string;
  comprobante: number;
  concepto: string;
  periodo_inicio: string | null;
  periodo_fin: string | null;
  monto: number;
  pagado_en: Date;
  metodo: string | null;
  referencia: string | null;
  suscripcion_id: string;
  nombre_institucion: string;
  plan: string;
  facturacion: Facturacion;
  cliente_id: string;
  cliente_nombre: string;
  cliente_email: string;
}

const METODO: Record<string, string> = {
  izipay: 'Pago en línea (Izipay)',
  simulado: 'Pago de prueba',
  transferencia: 'Transferencia bancaria',
  deposito: 'Depósito',
  yape: 'Yape',
  plin: 'Plin',
  efectivo: 'Efectivo',
  otro: 'Otro',
};

/** «K001-000123»: serie y correlativo, como se acostumbra en Perú. */
export const numeroComprobante = (n: number) => `K001-${String(n).padStart(6, '0')}`;

const SELECT = `SELECT c.id, c.comprobante, c.concepto, c.periodo_inicio, c.periodo_fin, c.monto, c.pagado_en,
                       c.metodo, c.referencia, s.id AS suscripcion_id, s.nombre_institucion, s.plan, s.facturacion,
                       u.id AS cliente_id, u.nombre AS cliente_nombre, u.email AS cliente_email
                  FROM cobros c
                  JOIN suscripciones s ON s.id = c.suscripcion_id
                  JOIN usuarios u ON u.id = s.cliente_id
                 WHERE c.estado = 'pagado' AND c.comprobante IS NOT NULL`;

/**
 * Comprobantes de pago: uno por cada cobro pagado, con su PDF. Acreditan el
 * pago ante el cliente; el comprobante electrónico ante SUNAT se emite aparte.
 */
@Controller('facturas')
export class FacturasController {
  constructor(
    private readonly bd: Bd,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Get()
  listar(@UsuarioActual() usuario: Usuario) {
    return esEquipo(usuario)
      ? this.bd.consultar<Comprobante>(`${SELECT} ORDER BY c.comprobante DESC LIMIT 1000`)
      : this.bd.consultar<Comprobante>(`${SELECT} AND s.cliente_id = $1 ORDER BY c.comprobante DESC`, [
          usuario.id,
        ]);
  }

  @Get(':id/pdf')
  async pdf(@Param('id') id: string, @UsuarioActual() usuario: Usuario, @Res() res: Response) {
    exigirUuid(id, 'el comprobante');
    const c = await this.bd.uno<Comprobante>(`${SELECT} AND c.id = $1`, [id]);
    if (!c) throw new NotFoundException('No encontramos el comprobante');
    exigirAcceso(c.cliente_id, usuario, 'el comprobante');
    const bytes = await this.dibujar(c);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Kooaly-${numeroComprobante(c.comprobante)}.pdf"`);
    res.send(Buffer.from(bytes));
  }

  private async dibujar(c: Comprobante): Promise<Uint8Array> {
    const doc = await PDFDocument.create();
    doc.setTitle(`Comprobante ${numeroComprobante(c.comprobante)}`);
    doc.setAuthor(this.config.EMPRESA_RAZON_SOCIAL);
    const pagina = doc.addPage([595.28, 841.89]); // A4
    doc.registerFontkit(fontkit);
    // Solo se incrustan los glifos usados: el PDF sigue pesando unos KB.
    const normal = await doc.embedFont(JAKARTA, { subset: true });
    const negrita = await doc.embedFont(JAKARTA_NEGRITA, { subset: true });
    const logo = await doc.embedPng(LOGO_PNG);

    const negro = rgb(0.067, 0.067, 0.067);
    const gris = rgb(0.443, 0.443, 0.478);
    const linea = rgb(0.894, 0.894, 0.906);
    const M = 56; // margen
    const ancho = 595.28 - M * 2;
    const texto = (p: PDFPage, t: string, x: number, y: number, f: PDFFont, tam: number, color = negro) =>
      p.drawText(t, { x, y, size: tam, font: f, color });
    const derecha = (t: string, xFin: number, y: number, f: PDFFont, tam: number, color = negro) =>
      texto(pagina, t, xFin - f.widthOfTextAtSize(t, tam), y, f, tam, color);

    // Cabecera: logo y número.
    const alto = 26;
    pagina.drawImage(logo, { x: M, y: 770, width: (logo.width / logo.height) * alto, height: alto });
    derecha('COMPROBANTE DE PAGO', M + ancho, 784, negrita, 13);
    derecha(numeroComprobante(c.comprobante), M + ancho, 766, normal, 11, gris);

    // Emisor.
    let y = 736;
    texto(pagina, this.config.EMPRESA_RAZON_SOCIAL, M, y, negrita, 10);
    for (const l of [
      this.config.EMPRESA_RUC ? `RUC ${this.config.EMPRESA_RUC}` : null,
      this.config.EMPRESA_DIRECCION,
      this.config.EMPRESA_CORREO,
    ].filter(Boolean) as string[]) {
      y -= 14;
      texto(pagina, l, M, y, normal, 9, gris);
    }
    derecha(`Emitido el ${fechaLarga(c.pagado_en.toISOString())}`, M + ancho, 736, normal, 9, gris);

    y -= 26;
    pagina.drawLine({ start: { x: M, y }, end: { x: M + ancho, y }, thickness: 1, color: linea });

    // Cliente.
    const f = c.facturacion ?? {};
    y -= 24;
    texto(pagina, 'CLIENTE', M, y, negrita, 8, gris);
    y -= 16;
    texto(pagina, f.razonSocial || c.nombre_institucion, M, y, negrita, 11);
    for (const l of [f.ruc ? `RUC ${f.ruc}` : null, f.direccion, f.correo || c.cliente_email].filter(
      Boolean,
    ) as string[]) {
      y -= 14;
      texto(pagina, l, M, y, normal, 9, gris);
    }

    // Detalle.
    y -= 34;
    pagina.drawRectangle({ x: M, y: y - 6, width: ancho, height: 22, color: rgb(0.957, 0.957, 0.961) });
    texto(pagina, 'Descripción', M + 10, y, negrita, 9);
    texto(pagina, 'Periodo', M + 255, y, negrita, 9);
    derecha('Importe', M + ancho - 10, y, negrita, 9);
    y -= 28;
    const lineas = partir(c.concepto, normal, 10, 230);
    lineas.forEach((l, i) => texto(pagina, l, M + 10, y - i * 13, normal, 10));
    texto(
      pagina,
      `${c.nombre_institucion} · Plan ${NOMBRE_PLAN[c.plan] ?? c.plan}`,
      M + 10,
      y - lineas.length * 13,
      normal,
      8.5,
      gris,
    );
    texto(
      pagina,
      c.periodo_inicio ? `${corta(c.periodo_inicio)} – ${corta(c.periodo_fin!)}` : 'Primer periodo',
      M + 255,
      y,
      normal,
      10,
    );
    derecha(soles(c.monto), M + ancho - 10, y, normal, 10);
    y -= 18 + lineas.length * 13;
    pagina.drawLine({ start: { x: M, y }, end: { x: M + ancho, y }, thickness: 1, color: linea });

    // Total.
    y -= 26;
    derecha('Total pagado', M + ancho - 110, y, normal, 10, gris);
    derecha(soles(c.monto), M + ancho - 10, y, negrita, 13);
    y -= 14;
    derecha('Montos en soles (PEN)', M + ancho - 10, y, normal, 8, gris);

    // Pago.
    y -= 40;
    texto(pagina, 'PAGO', M, y, negrita, 8, gris);
    const filas: [string, string][] = [
      ['Fecha de pago', fechaLarga(c.pagado_en.toISOString())],
      ['Medio de pago', METODO[c.metodo ?? ''] ?? c.metodo ?? '—'],
      ...(c.referencia ? ([['N.º de operación', c.referencia]] as [string, string][]) : []),
    ];
    for (const [k, v] of filas) {
      y -= 16;
      texto(pagina, k, M, y, normal, 9.5, gris);
      texto(pagina, v, M + 120, y, normal, 9.5);
    }

    // Pie.
    pagina.drawLine({ start: { x: M, y: 92 }, end: { x: M + ancho, y: 92 }, thickness: 1, color: linea });
    texto(pagina, 'Este documento acredita el pago de tu suscripción a Kooaly.', M, 74, normal, 8.5, gris);
    texto(pagina, 'No reemplaza al comprobante electrónico emitido ante SUNAT.', M, 62, normal, 8.5, gris);
    derecha('kooalyedu.com', M + ancho, 62, negrita, 8.5);
    return doc.save();
  }
}

const corta = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** Parte un texto en líneas que caben en `ancho` puntos. */
function partir(t: string, fuente: PDFFont, tam: number, ancho: number): string[] {
  const lineas: string[] = [];
  let actual = '';
  for (const palabra of t.split(/\s+/)) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (fuente.widthOfTextAtSize(prueba, tam) <= ancho) actual = prueba;
    else {
      if (actual) lineas.push(actual);
      actual = palabra;
    }
  }
  if (actual) lineas.push(actual);
  return lineas.slice(0, 3);
}
