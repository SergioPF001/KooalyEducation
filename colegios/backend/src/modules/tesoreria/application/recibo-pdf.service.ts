import { Inject, Injectable } from '@nestjs/common';
import fontkit from '@pdf-lib/fontkit';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { degrees, PDFDocument, rgb, type PDFFont, type RGB } from 'pdf-lib';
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

export type DatosRecibo = {
  codigo: string;
  tipo: 'boleta' | 'factura';
  emitidoEn: Date;
  pagadoEn: Date;
  monto: string;
  referencia: string | null;
  medio: string;
  alumno: string;
  alumnoEmail: string;
  alumnoTelefono: string | null;
  alumnoDocumento: string | null;
  alumnoDireccion: string | null;
  aula: string;
  ciclo: number;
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

export type LogoInstitucional = {
  contenido: Uint8Array;
  mime: 'image/png' | 'image/jpeg';
};

/* Plus Jakarta Sans, la tipografía de los portales y del comprobante de
   Kooaly (licencia SIL OFL, en assets/fuentes). Desde src/ y desde dist/ la
   carpeta assets queda cuatro niveles arriba. Se lee la primera vez que se
   compone un recibo, no al arrancar el servidor. */
const FUENTES = join(__dirname, '..', '..', '..', '..', 'assets', 'fuentes');
let tipografia: { normal: Buffer; negrita: Buffer } | null = null;
function fuentes() {
  tipografia ??= {
    normal: readFileSync(join(FUENTES, 'PlusJakartaSans_400Regular.ttf')),
    negrita: readFileSync(join(FUENTES, 'PlusJakartaSans_700Bold.ttf')),
  };
  return tipografia;
}

/**
 * Comprobante de un pago de la familia.
 *
 * Tiene el mismo diseño que el comprobante del panel de Kooaly
 * (empresa/api/src/facturas/facturas.ts): A4 blanco, Plus Jakarta Sans, el
 * logo y el número arriba, el emisor y el estudiante en bloques grises, el
 * detalle con su cabecera gris, el total a la derecha y los datos del pago
 * debajo. Aquí el emisor es la institución.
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

    return {
      nombre: `${datos.tipo}-${datos.codigo}.pdf`.replace(
        /[^a-zA-Z0-9._-]/g,
        '_',
      ),
      contenido: await componerRecibo(datos, await this.cargarLogo(datos)),
    };
  }

  private async datos(
    comprobanteId: string,
    institucionId: string,
  ): Promise<DatosRecibo | null> {
    const fila = await this.bd.uno<DatosRecibo>(
      `SELECT cp.serie || '-' || LPAD(cp.numero::text, 6, '0') AS codigo, cp.tipo,
              cp.emitido_en AS "emitidoEn", p.pagado_en AS "pagadoEn",
              p.monto, p.referencia, mp.nombre AS medio,
              concat_ws(' ', u.nombres, u.apellidos) AS alumno,
              u.email::text AS "alumnoEmail", u.telefono AS "alumnoTelefono",
              u.doc_numero AS "alumnoDocumento",
              COALESCE(al.direccion, ap.direccion) AS "alumnoDireccion",
              g.nombre || ' ' || au.letra AS aula, an.anio AS ciclo,
              i.nombre AS institucion,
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

/** Separado del servicio para poder probarlo sin base de datos. */
export async function componerRecibo(
  d: DatosRecibo,
  logo: LogoInstitucional | null,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Comprobante ${d.codigo}`);
  doc.setAuthor(d.institucion);
  doc.setSubject('Comprobante de pago escolar');
  doc.setCreator('Kooaly');
  const pagina = doc.addPage([595.28, 841.89]); // A4
  doc.registerFontkit(fontkit);
  // Solo se incrustan los glifos usados: el PDF sigue pesando unos KB.
  const normal = await doc.embedFont(fuentes().normal, { subset: true });
  const negrita = await doc.embedFont(fuentes().negrita, { subset: true });

  const negro = rgb(0.067, 0.067, 0.067);
  const gris = rgb(0.443, 0.443, 0.478);
  const linea = rgb(0.894, 0.894, 0.906);
  const M = 56; // margen
  const ancho = 595.28 - M * 2;
  const texto = (
    t: string,
    x: number,
    y: number,
    f: PDFFont,
    tam: number,
    color: RGB = negro,
  ) => pagina.drawText(t, { x, y, size: tam, font: f, color });
  const derecha = (
    t: string,
    xFin: number,
    y: number,
    f: PDFFont,
    tam: number,
    color: RGB = negro,
  ) => texto(t, xFin - f.widthOfTextAtSize(t, tam), y, f, tam, color);
  const raya = (y: number) =>
    pagina.drawLine({
      start: { x: M, y },
      end: { x: M + ancho, y },
      thickness: 1,
      color: linea,
    });

  const total = soles(d.monto);
  const documento = d.tipo === 'factura' ? 'Factura' : 'Boleta';

  // Cabecera: el logo de la institución —o su nombre— y el número.
  if (logo) {
    const imagen =
      logo.mime === 'image/png'
        ? await doc.embedPng(logo.contenido)
        : await doc.embedJpg(logo.contenido);
    const escala = Math.min(34 / imagen.height, 170 / imagen.width);
    pagina.drawImage(imagen, {
      x: M,
      y: 766,
      width: imagen.width * escala,
      height: imagen.height * escala,
    });
  } else {
    texto(recortar(d.institucion, negrita, 14, 280), M, 774, negrita, 14);
  }
  derecha('COMPROBANTE DE PAGO', M + ancho, 784, negrita, 13);
  derecha(`${documento} ${d.codigo}`, M + ancho, 766, normal, 11, gris);

  // Emisor: la institución.
  let y = 736;
  texto(recortar(d.institucion, negrita, 10, 300), M, y, negrita, 10);
  for (const l of [
    d.ruc ? `RUC ${d.ruc}` : null,
    d.codigoModular ? `Código modular ${d.codigoModular}` : null,
    d.direccionFiscal,
    d.correoSoporte,
    d.telefonoSoporte,
  ].filter((v): v is string => Boolean(v))) {
    y -= 14;
    texto(recortar(l, normal, 9, 300), M, y, normal, 9, gris);
  }
  derecha(
    `Emitido el ${fechaLarga(d.emitidoEn)}`,
    M + ancho,
    736,
    normal,
    9,
    gris,
  );

  y -= 26;
  raya(y);

  // Estudiante.
  y -= 24;
  texto('ESTUDIANTE', M, y, negrita, 8, gris);
  y -= 16;
  texto(recortar(d.alumno, negrita, 11, ancho), M, y, negrita, 11);
  for (const l of [
    d.alumnoDocumento ? `Documento ${d.alumnoDocumento}` : null,
    d.aula ? `Aula ${d.aula}` : null,
    d.alumnoEmail,
    d.alumnoDireccion,
  ].filter((v): v is string => Boolean(v))) {
    y -= 14;
    texto(recortar(l, normal, 9, ancho), M, y, normal, 9, gris);
  }

  // Detalle.
  y -= 34;
  pagina.drawRectangle({
    x: M,
    y: y - 6,
    width: ancho,
    height: 22,
    color: rgb(0.957, 0.957, 0.961),
  });
  texto('Descripción', M + 10, y, negrita, 9);
  texto('Ciclo', M + 255, y, negrita, 9);
  derecha('Importe', M + ancho - 10, y, negrita, 9);
  y -= 28;
  const lineas = partir(d.concepto ?? 'Pago recibido', normal, 10, 230);
  lineas.forEach((l, i) => texto(l, M + 10, y - i * 13, normal, 10));
  texto(
    recortar(`${d.alumno}${d.aula ? ` · ${d.aula}` : ''}`, normal, 8.5, 235),
    M + 10,
    y - lineas.length * 13,
    normal,
    8.5,
    gris,
  );
  texto(`Año escolar ${d.ciclo}`, M + 255, y, normal, 10);
  derecha(total, M + ancho - 10, y, normal, 10);
  y -= 18 + lineas.length * 13;
  raya(y);

  // Total.
  y -= 26;
  derecha('Total pagado', M + ancho - 110, y, normal, 10, gris);
  derecha(total, M + ancho - 10, y, negrita, 13);
  y -= 14;
  derecha('Montos en soles (PEN)', M + ancho - 10, y, normal, 8, gris);

  // Pago.
  y -= 40;
  texto('PAGO', M, y, negrita, 8, gris);
  const filas: [string, string][] = [
    ['Fecha de pago', fechaLarga(d.pagadoEn)],
    ['Medio de pago', d.medio],
    ...(d.referencia
      ? ([['N.º de operación', d.referencia]] as [string, string][])
      : []),
  ];
  for (const [k, v] of filas) {
    y -= 16;
    texto(k, M, y, normal, 9.5, gris);
    texto(recortar(v, normal, 9.5, ancho - 120), M + 120, y, normal, 9.5);
  }

  // Pie.
  pagina.drawLine({
    start: { x: M, y: 92 },
    end: { x: M + ancho, y: 92 },
    thickness: 1,
    color: linea,
  });
  texto(
    recortar(
      `Este documento acredita el pago realizado a ${d.institucion}.`,
      normal,
      8.5,
      ancho - 90,
    ),
    M,
    74,
    normal,
    8.5,
    gris,
  );
  const contacto = [d.correoSoporte, d.telefonoSoporte]
    .filter(Boolean)
    .join(' · ');
  texto(
    recortar(
      contacto
        ? `Para cualquier duda, escribe o llama a la institución: ${contacto}.`
        : 'Para cualquier duda, comunícate con la institución.',
      normal,
      8.5,
      ancho - 90,
    ),
    M,
    62,
    normal,
    8.5,
    gris,
  );
  derecha('kooalyedu.com', M + ancho, 62, negrita, 8.5);

  if (d.anulado) {
    pagina.drawText('ANULADO', {
      x: 150,
      y: 380,
      size: 56,
      font: negrita,
      color: rgb(0.82, 0.16, 0.2),
      opacity: 0.14,
      rotate: degrees(25),
    });
  }

  return doc.save();
}

/** `S/ 450.00`, con espacio común: el no separable no siempre está en la fuente. */
function soles(valor: string | number): string {
  return `S/ ${Number(valor).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** «14 de diciembre de 2026», en la hora de Lima. */
function fechaLarga(fecha: Date): string {
  return new Date(fecha).toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Lima',
  });
}

/** Recorta con «…» lo que no cabe en `ancho` puntos. */
function recortar(
  t: string,
  fuente: PDFFont,
  tam: number,
  ancho: number,
): string {
  const limpio = t.replace(/\s+/g, ' ').trim();
  if (fuente.widthOfTextAtSize(limpio, tam) <= ancho) return limpio;
  let corto = limpio;
  while (corto && fuente.widthOfTextAtSize(`${corto}…`, tam) > ancho)
    corto = corto.slice(0, -1);
  return `${corto.trimEnd()}…`;
}

/** Parte un texto en líneas que caben en `ancho` puntos; tres como mucho. */
function partir(
  t: string,
  fuente: PDFFont,
  tam: number,
  ancho: number,
): string[] {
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
