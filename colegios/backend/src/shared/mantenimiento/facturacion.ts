/**
 * Los pagos que un colegio le hace a Kooaly por su plan.
 *
 *   npm run facturacion -- registrar --plan anual --monto 4000 \
 *     --desde 2026-03-01 --hasta 2027-02-28 --medio Transferencia \
 *     [--referencia OP-1234] [--concepto "…"] [--pagado 2026-03-02] [--colegio <id>]
 *   npm run facturacion -- anular KO-000003
 *   npm run facturacion -- listar [--colegio <id>]
 *
 * Registrar un pago deja su comprobante en Facturación, en el panel del
 * colegio, y pone el plan del colegio en el que se pagó. Lo corre Kooaly a
 * mano: el colegio no registra sus propios pagos.
 *
 * Sin `--colegio`, usa el único colegio de la base; si hay varios, los lista
 * y pide elegir.
 */
import { parseArgs } from 'node:util';
import { config as cargarDotenv } from 'dotenv';
import { Client } from 'pg';
import { validarEnv } from '../config/env.schema';

cargarDotenv({ path: ['.env.local', '.env'], quiet: true });

const PLANES = ['mensual', 'anual', 'personalizado'] as const;
const NOMBRES: Record<(typeof PLANES)[number], string> = {
  mensual: 'Mensual',
  anual: 'Anual',
  personalizado: 'Personalizado',
};
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const CODIGO = `'KO-' || lpad(numero::text, 6, '0')`;

function fallar(mensaje: string): never {
  console.error(`✗ ${mensaje}`);
  process.exit(1);
}

function fecha(valor: string | undefined, nombre: string): string {
  if (!valor) fallar(`Falta --${nombre} (AAAA-MM-DD).`);
  if (!FECHA.test(valor) || Number.isNaN(Date.parse(`${valor}T00:00:00Z`)))
    fallar(`--${nombre} no es una fecha válida: ${valor} (AAAA-MM-DD).`);
  return valor;
}

async function colegio(
  bd: Client,
  id: string | undefined,
): Promise<{ id: string; nombre: string }> {
  const { rows } = await bd.query<{ id: string; nombre: string }>(
    `SELECT id, nombre FROM instituciones
      WHERE eliminado_en IS NULL AND ($1::uuid IS NULL OR id = $1::uuid)
      ORDER BY nombre`,
    [id ?? null],
  );
  if (rows.length === 1) return rows[0];
  if (!rows.length)
    fallar(
      id ? `No hay un colegio con id ${id}.` : 'No hay colegios en la base.',
    );
  console.error('Hay varios colegios; elige uno con --colegio <id>:');
  for (const fila of rows) console.error(`  ${fila.id}  ${fila.nombre}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      plan: { type: 'string' },
      monto: { type: 'string' },
      desde: { type: 'string' },
      hasta: { type: 'string' },
      medio: { type: 'string' },
      referencia: { type: 'string' },
      concepto: { type: 'string' },
      pagado: { type: 'string' },
      colegio: { type: 'string' },
    },
  });
  const [accion, argumento] = positionals;
  if (!['registrar', 'anular', 'listar'].includes(accion ?? '')) {
    fallar(
      'Indica una acción: registrar, anular o listar. Ver el encabezado de src/shared/mantenimiento/facturacion.ts.',
    );
  }

  const env = validarEnv(process.env);
  const bd = new Client({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_MIGRACION_USER ?? env.DB_USER,
    password: env.DB_MIGRACION_USER
      ? (env.DB_MIGRACION_PASSWORD ?? '')
      : env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: env.DB_SSL ? { rejectUnauthorized: true } : false,
  });
  await bd.connect();

  try {
    if (accion === 'listar') {
      const { id, nombre } = await colegio(bd, values.colegio);
      const { rows } = await bd.query<{
        codigo: string;
        plan: string;
        monto: string;
        moneda: string;
        desde: string;
        hasta: string;
        pagado: string;
        anulado: boolean;
      }>(
        `SELECT ${CODIGO} AS codigo, plan, monto::text AS monto, moneda,
                to_char(periodo_desde, 'YYYY-MM-DD') AS desde,
                to_char(periodo_hasta, 'YYYY-MM-DD') AS hasta,
                to_char(pagado_en AT TIME ZONE 'America/Lima', 'YYYY-MM-DD') AS pagado,
                anulado_en IS NOT NULL AS anulado
           FROM pagos_plan WHERE institucion_id = $1 AND eliminado_en IS NULL
          ORDER BY pagado_en DESC, numero DESC`,
        [id],
      );
      console.log(`${nombre}: ${rows.length} pago(s)`);
      for (const r of rows) {
        console.log(
          `  ${r.codigo}  ${r.pagado}  ${r.plan.padEnd(13)} ${r.moneda} ${r.monto.padStart(10)}  ${r.desde} → ${r.hasta}${r.anulado ? '  ANULADO' : ''}`,
        );
      }
      return;
    }

    if (accion === 'anular') {
      const numero = /^KO-(\d{1,9})$/i.exec(argumento ?? '')?.[1];
      if (!numero)
        fallar('Indica el comprobante a anular, por ejemplo: anular KO-000003');
      const { rowCount } = await bd.query(
        `UPDATE pagos_plan SET anulado_en = now(), actualizado_en = now()
          WHERE numero = $1 AND anulado_en IS NULL AND eliminado_en IS NULL`,
        [Number(numero)],
      );
      if (!rowCount) fallar(`No hay un comprobante vigente ${argumento}.`);
      console.log(
        `✓ ${argumento?.toUpperCase()} anulado. Sigue en Facturación, marcado como anulado.`,
      );
      return;
    }

    /* registrar */
    const plan = values.plan as (typeof PLANES)[number] | undefined;
    if (!plan || !PLANES.includes(plan))
      fallar(`--plan tiene que ser ${PLANES.join(', ')}.`);
    const monto = Number(values.monto);
    if (!values.monto || !Number.isFinite(monto) || monto <= 0)
      fallar(
        '--monto tiene que ser un número mayor que cero, sin «S/»: --monto 4000',
      );
    const desde = fecha(values.desde, 'desde');
    const hasta = fecha(values.hasta, 'hasta');
    if (hasta < desde) fallar('--hasta no puede ser anterior a --desde.');
    const medio = values.medio?.trim();
    if (!medio) fallar('Falta --medio: Transferencia, Yape, Tarjeta…');
    const pagado = values.pagado ? fecha(values.pagado, 'pagado') : null;
    const concepto =
      values.concepto?.trim() || `Suscripción a Kooaly · Plan ${NOMBRES[plan]}`;

    const elegido = await colegio(bd, values.colegio);
    await bd.query('BEGIN');
    const { rows } = await bd.query<{ codigo: string }>(
      `INSERT INTO pagos_plan
         (institucion_id, plan, concepto, periodo_desde, periodo_hasta, monto, medio, referencia, pagado_en)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8,
               COALESCE(($9::date + time '12:00') AT TIME ZONE 'America/Lima', now()))
       RETURNING ${CODIGO} AS codigo`,
      [
        elegido.id,
        plan,
        concepto.slice(0, 200),
        desde,
        hasta,
        monto.toFixed(2),
        medio.slice(0, 60),
        values.referencia?.trim().slice(0, 80) || null,
        pagado,
      ],
    );
    await bd.query(
      `UPDATE instituciones SET plan = $2, actualizado_en = now() WHERE id = $1`,
      [elegido.id, plan],
    );
    await bd.query('COMMIT');
    console.log(
      `✓ ${rows[0].codigo} registrado para ${elegido.nombre}: S/ ${monto.toFixed(2)}, plan ${NOMBRES[plan]}, del ${desde} al ${hasta}.`,
    );
    console.log(
      '  El comprobante ya aparece en Facturación y el plan del colegio quedó en',
      NOMBRES[plan] + '.',
    );
  } catch (error) {
    await bd.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    await bd.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
