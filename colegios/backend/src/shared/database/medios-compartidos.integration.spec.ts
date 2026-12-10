import { Client } from 'pg';
import { config } from 'dotenv';
import { COMPARTIR_MEDIOS_CONFLICTIVOS } from './migrations/1757004600000-MediosCompartidosConflictivos';

// Opt-in. Usa tablas TEMP de su conexión: jamás toca los datos reales.
const describeConBD =
  process.env.PROBAR_MIGRACION_CATALOGOS === '1' ? describe : describe.skip;

describeConBD('medios compartidos: condición SQL en PostgreSQL', () => {
  it('solo vuelve compartido el medio usado por otro colegio y conserva los IDs', async () => {
    // El setup unitario tiene credenciales ficticias en process.env. Esta
    // prueba opt-in usa la configuración local sin reemplazar ese entorno.
    const entorno: Record<string, string> = {};
    config({
      path: ['.env.local', '.env'],
      processEnv: entorno,
      quiet: true,
    });
    const cliente = new Client({
      host: entorno.DB_HOST,
      port: Number(entorno.DB_PORT ?? 5432),
      user: entorno.DB_USER,
      password: entorno.DB_PASSWORD,
      database: entorno.DB_NAME,
      ssl: entorno.DB_SSL === 'true' ? { rejectUnauthorized: true } : false,
      connectionTimeoutMillis: 5000,
    });
    await cliente.connect();
    try {
      await cliente.query('BEGIN');
      await cliente.query(`
        CREATE TEMP TABLE medios_pago(id int, institucion_id int) ON COMMIT DROP;
        CREATE TEMP TABLE pagos(medio_pago_id int, matricula_id int) ON COMMIT DROP;
        CREATE TEMP TABLE matriculas(id int, anio_lectivo_id int) ON COMMIT DROP;
        CREATE TEMP TABLE anios_lectivos(id int, institucion_id int) ON COMMIT DROP;
        INSERT INTO medios_pago VALUES (1,10),(2,10),(3,NULL),(4,10);
        INSERT INTO anios_lectivos VALUES (100,10),(200,20);
        INSERT INTO matriculas VALUES (1000,100),(2000,200);
        INSERT INTO pagos VALUES (1,1000),(1,2000),(2,1000),(3,2000);
      `);
      await cliente.query(COMPARTIR_MEDIOS_CONFLICTIVOS);
      const resultado = await cliente.query<{
        id: number;
        institucion_id: number | null;
      }>('SELECT id, institucion_id FROM medios_pago ORDER BY id');
      expect(resultado.rows).toEqual([
        { id: 1, institucion_id: null },
        { id: 2, institucion_id: 10 },
        { id: 3, institucion_id: null },
        { id: 4, institucion_id: 10 },
      ]);
      // Repetir la migración no altera el resultado.
      const repetida = await cliente.query(COMPARTIR_MEDIOS_CONFLICTIVOS);
      expect(repetida.rowCount).toBe(0);
    } finally {
      await cliente.query('ROLLBACK');
      await cliente.end();
    }
  });
});
