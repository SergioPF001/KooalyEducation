import { Pool } from 'pg';
import { leerConfig, type Config } from '../config';
import { Bd, crearPoolDueno } from './bd.service';
import { comoSistema, conContexto, type Contexto } from './contexto';
import { migrar, prepararRolApi } from './migraciones';

/**
 * Opt-in: corre contra un PostgreSQL de usar y tirar, con los mismos dos roles
 * que producción (DB_USER sin privilegios y DB_DUENO_USUARIO dueño).
 *
 *   PRUEBAS_AISLAMIENTO=1 DB_NAME=… DB_USER=… DB_DUENO_USUARIO=… npx jest aislamiento
 */
/** «insufficient_privilege»: el código no cambia con el idioma del servidor. */
const PROHIBIDO = { code: '42501' };

const conBase = process.env.PRUEBAS_AISLAMIENTO ? describe : describe.skip;

conBase('Aislamiento por filas con PostgreSQL real', () => {
  let bd: Bd;
  let dueno: Pool;
  let config: Config;
  const ids: Record<string, string> = {};
  const como = (rol: Contexto['rol'], quien?: string) => ({ rol, usuarioId: quien ? ids[quien] : null });
  const cuenta = (c: Contexto, tabla: string) =>
    conContexto(c, () => bd.uno<{ n: number }>(`SELECT count(*)::int AS n FROM ${tabla}`)).then((r) => r!.n);

  beforeAll(async () => {
    config = leerConfig();
    dueno = crearPoolDueno(config);
    await migrar(dueno, () => undefined);
    await prepararRolApi(dueno, { ...config, esProduccion: true }, () => undefined);
    bd = new Bd(config);
    const marca = Date.now();
    await comoSistema(async () => {
      for (const [quien, rol] of [
        ['ana', 'cliente'],
        ['luis', 'cliente'],
        ['asesora', 'asesor'],
        ['jefa', 'admin'],
      ]) {
        ids[quien] = (await bd.uno<{ id: string }>(
          `INSERT INTO usuarios (email, nombre, hash_contrasena, rol) VALUES ($1, $2, 'x', $3) RETURNING id`,
          [`${quien}.${marca}@aislamiento.pe`, quien, rol],
        ))!.id;
      }
      for (const quien of ['ana', 'luis']) {
        const uno = async (sql: string, p: unknown[]) => (await bd.uno<{ id: string }>(sql, p))!.id;
        const so = await uno(
          `INSERT INTO solicitudes (cliente_id, estado) VALUES ($1, 'aprobada') RETURNING id`,
          [ids[quien]],
        );
        const su = await uno(
          `INSERT INTO suscripciones (solicitud_id, cliente_id, nombre_institucion, plan, ciclo, monto)
           VALUES ($1, $2, $3, 'mensual', 'mensual', 100) RETURNING id`,
          [so, ids[quien], `Colegio de ${quien}`],
        );
        ids[`cobro_${quien}`] = await uno(
          `INSERT INTO cobros (suscripcion_id, concepto, monto, vence_en) VALUES ($1, 'x', 100, CURRENT_DATE) RETURNING id`,
          [su],
        );
        ids[`suscripcion_${quien}`] = su;
        await bd.ejecutar(
          `INSERT INTO actividad (suscripcion_id, tipo, texto, visible_cliente) VALUES ($1, 'a', 'pública', true), ($1, 'nota', 'interna', false)`,
          [su],
        );
        await bd.ejecutar(
          `INSERT INTO metodos_pago (cliente_id, proveedor, token, token_huella, marca, ultimos4) VALUES ($1, 'simulado', 'x', $2, 'Visa', '1111')`,
          [ids[quien], `${quien}${marca}`],
        );
        await bd.ejecutar(
          `INSERT INTO sesiones (usuario_id, token_hash, expira_en) VALUES ($1, $2, now() + interval '1 day')`,
          [ids[quien], `${quien}${marca}`],
        );
      }
    });
  });

  afterAll(async () => {
    await bd?.onModuleDestroy();
    await dueno?.end();
  });

  it('sin identidad no se ve ni se escribe nada', async () => {
    for (const t of [
      'usuarios',
      'sesiones',
      'solicitudes',
      'suscripciones',
      'cobros',
      'metodos_pago',
      'correos',
      'ajustes',
    ])
      expect([t, await bd.uno<{ n: number }>(`SELECT count(*)::int AS n FROM ${t}`)]).toEqual([t, { n: 0 }]);
    await expect(
      bd.ejecutar(
        `INSERT INTO usuarios (email, nombre, hash_contrasena, rol) VALUES ('x@x.pe', 'x', 'x', 'admin')`,
      ),
    ).rejects.toMatchObject(PROHIBIDO);
  });

  it('un cliente solo tiene lo suyo aunque la consulta no filtre', async () => {
    const ana = como('cliente', 'ana');
    for (const t of ['solicitudes', 'suscripciones', 'cobros', 'metodos_pago', 'sesiones'])
      expect([t, await cuenta(ana, t)]).toEqual([t, 1]);
    const otros = await conContexto(ana, () =>
      bd.consultar(`SELECT 1 FROM usuarios WHERE rol = 'cliente' AND id <> $1`, [ids.ana]),
    );
    expect(otros).toHaveLength(0);
    const historial = await conContexto(ana, () =>
      bd.consultar<{ texto: string }>(`SELECT texto FROM actividad`),
    );
    expect(historial.map((h) => h.texto)).toEqual(['pública']);
  });

  it('un cliente no puede darse por pagado, aprobarse ni volverse administrador', async () => {
    const ana = como('cliente', 'ana');
    const n = (sql: string, p: unknown[] = []) => conContexto(ana, () => bd.ejecutar(sql, p));
    expect(await n(`UPDATE cobros SET estado = 'pagado'`)).toBe(0);
    expect(await n(`UPDATE suscripciones SET monto = 1`)).toBe(0);
    expect(await n(`UPDATE solicitudes SET estado = 'aprobada'`)).toBe(0);
    expect(await n(`DELETE FROM suscripciones`)).toBe(0);
    await expect(n(`UPDATE usuarios SET rol = 'admin' WHERE id = $1`, [ids.ana])).rejects.toMatchObject(
      PROHIBIDO,
    );
    expect(await n(`UPDATE usuarios SET nombre = 'x' WHERE id <> $1`, [ids.ana])).toBe(0);
    await expect(
      n(
        `INSERT INTO metodos_pago (cliente_id, proveedor, token, marca, ultimos4) VALUES ($1, 'simulado', 'y', 'V', '1')`,
        [ids.luis],
      ),
    ).rejects.toMatchObject(PROHIBIDO);
  });

  it('el equipo ve el negocio, pero no las tarjetas, y un asesor no crea administradores', async () => {
    const asesora = como('asesor', 'asesora');
    expect(await cuenta(asesora, 'suscripciones')).toBeGreaterThanOrEqual(2);
    expect(await cuenta(asesora, 'metodos_pago')).toBe(0);
    expect(await cuenta(asesora, 'sesiones')).toBe(0);
    await expect(
      conContexto(asesora, () =>
        bd.ejecutar(
          `INSERT INTO usuarios (email, nombre, hash_contrasena, rol) VALUES ('y@x.pe', 'y', 'x', 'admin')`,
        ),
      ),
    ).rejects.toMatchObject(PROHIBIDO);
    expect(
      await conContexto(asesora, () =>
        bd.ejecutar(`UPDATE usuarios SET activo = false WHERE id = $1`, [ids.jefa]),
      ),
    ).toBe(0);
  });

  it('cada petición usa su identidad aunque comparta conexiones y corra a la vez', async () => {
    const vueltas = Array.from({ length: 60 }, (_, i) => {
      const quien = i % 2 ? 'ana' : 'luis';
      return conContexto(como('cliente', quien), () =>
        bd.transaccion(async (tx) => {
          await tx.comoSistema((s) => s.uno(`SELECT count(*) FROM usuarios`));
          const filas = await tx.consultar<{ cliente_id: string }>(`SELECT cliente_id FROM suscripciones`);
          return filas.length === 1 && filas[0].cliente_id === ids[quien];
        }),
      );
    });
    expect((await Promise.all(vueltas)).every(Boolean)).toBe(true);
    expect(await bd.uno(`SELECT count(*)::int AS n FROM suscripciones`)).toEqual({ n: 0 });
  });

  it('la API no puede tocar la estructura ni apagar el aislamiento', async () => {
    const s = (sql: string) => comoSistema(() => bd.ejecutar(sql));
    await expect(s(`ALTER TABLE cobros DISABLE ROW LEVEL SECURITY`)).rejects.toMatchObject(PROHIBIDO);
    await expect(s(`DROP TABLE cobros`)).rejects.toMatchObject(PROHIBIDO);
    await expect(s(`SELECT * FROM migraciones`)).rejects.toMatchObject(PROHIBIDO);
  });
});
