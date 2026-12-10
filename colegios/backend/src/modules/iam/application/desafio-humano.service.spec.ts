import { createHash } from 'node:crypto';
import type Redis from 'ioredis';
import type { AppConfig } from '../../../shared/config/config.module';
import { DesafioHumanoService, type Desafio } from './desafio-humano.service';

/** Redis en memoria, con el `SET ... NX` que usa el servicio. */
function redisFalso() {
  const claves = new Map<string, string>();
  return {
    claves,
    set: jest.fn((clave: string, valor: string, _ex: string, _ttl: number, nx: string) => {
      if (nx === 'NX' && claves.has(clave)) return Promise.resolve(null);
      claves.set(clave, valor);
      return Promise.resolve('OK');
    }),
  };
}

function servicio(opciones: { activo?: boolean; dificultad?: number } = {}) {
  const redis = redisFalso();
  const config = {
    get: (clave: string) =>
      ({
        BOTS_DESAFIO_ACTIVO: opciones.activo ?? true,
        BOTS_DESAFIO_DIFICULTAD: opciones.dificultad ?? 2_000,
        SECRETOS_CLAVE: 'clave-de-pruebas-suficientemente-larga-1234',
      })[clave],
  };
  return {
    redis,
    desafios: new DesafioHumanoService(redis as unknown as Redis, config as unknown as AppConfig),
  };
}

/** Lo que hace el navegador: probar números hasta dar con el hash. */
function resolver(d: Desafio): string {
  for (let numero = 0; numero <= d.maximo; numero++) {
    if (createHash('sha256').update(d.sal + numero).digest('hex') === d.desafio) {
      return Buffer.from(JSON.stringify({ desafio: d.desafio, numero, sal: d.sal, firma: d.firma })).toString('base64');
    }
  }
  throw new Error('sin solución');
}

const cambiar = (carga: string, cambios: Record<string, unknown>) =>
  Buffer.from(
    JSON.stringify({ ...JSON.parse(Buffer.from(carga, 'base64').toString()), ...cambios }),
  ).toString('base64');

describe('DesafioHumanoService', () => {
  it('acepta una solución correcta', async () => {
    const { desafios } = servicio();
    await expect(desafios.exigir(resolver(desafios.emitir()))).resolves.toBeUndefined();
  });

  it('cada desafío sirve una sola vez', async () => {
    const { desafios } = servicio();
    const solucion = resolver(desafios.emitir());
    await desafios.exigir(solucion);
    await expect(desafios.exigir(solucion)).rejects.toMatchObject({
      codigo: 'DATOS_INVALIDOS',
      detalles: { campo: 'desafio' },
    });
  });

  it('rechaza un número equivocado', async () => {
    const { desafios } = servicio();
    const solucion = resolver(desafios.emitir());
    const numero = (JSON.parse(Buffer.from(solucion, 'base64').toString()) as { numero: number }).numero;
    await expect(desafios.exigir(cambiar(solucion, { numero: numero + 1 }))).rejects.toMatchObject({
      codigo: 'DATOS_INVALIDOS',
    });
  });

  it('rechaza un desafío inventado: sin la firma del servidor no vale', async () => {
    const { desafios } = servicio();
    const sal = `abc?expira=${Math.floor(Date.now() / 1000) + 600}`;
    const desafio = createHash('sha256').update(sal + 7).digest('hex');
    const inventado = Buffer.from(JSON.stringify({ desafio, numero: 7, sal, firma: 'f'.repeat(64) })).toString('base64');
    await expect(desafios.exigir(inventado)).rejects.toMatchObject({ codigo: 'DATOS_INVALIDOS' });
  });

  it('rechaza alargar el vencimiento: la sal va firmada dentro del desafío', async () => {
    const { desafios } = servicio();
    const solucion = resolver(desafios.emitir());
    const sal = `xyz?expira=${Math.floor(Date.now() / 1000) + 99_999}`;
    await expect(desafios.exigir(cambiar(solucion, { sal }))).rejects.toMatchObject({ codigo: 'DATOS_INVALIDOS' });
  });

  it('rechaza uno vencido', async () => {
    const { desafios } = servicio();
    const emitido = desafios.emitir(Date.now() - 11 * 60 * 1000);
    await expect(desafios.exigir(resolver(emitido))).rejects.toMatchObject({
      message: expect.stringMatching(/venció/) as unknown,
    });
  });

  it.each([undefined, '', 'no-es-base64', Buffer.from('{"desafio":1}').toString('base64'), 'x'.repeat(5000)])(
    'rechaza cargas mal formadas sin lanzar otra cosa (%s)',
    async (carga) => {
      const { desafios } = servicio();
      await expect(desafios.exigir(carga)).rejects.toMatchObject({ codigo: 'DATOS_INVALIDOS' });
    },
  );

  it('apagado no exige nada', async () => {
    const { desafios, redis } = servicio({ activo: false });
    await expect(desafios.exigir(undefined)).resolves.toBeUndefined();
    expect(redis.set).not.toHaveBeenCalled();
  });

  it('el número buscado cae dentro del máximo anunciado', () => {
    const { desafios } = servicio({ dificultad: 1_000 });
    for (let i = 0; i < 20; i++) expect(() => resolver(desafios.emitir())).not.toThrow();
  });
});
