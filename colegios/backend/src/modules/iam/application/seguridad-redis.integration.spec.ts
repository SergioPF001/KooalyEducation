import { randomUUID } from 'node:crypto';
import Redis from 'ioredis';
import { ProteccionInicioSesionService } from './proteccion-inicio-sesion.service';
import { OtpService } from '../../../shared/correo/otp.service';
import type { AppConfig } from '../../../shared/config/config.module';
import type {
  CorreoTransaccionalService,
  EnvioOtp,
} from '../../../shared/correo/correo-transaccional.service';
import type { CorreoOtpColaService } from '../../../shared/correo/correo-otp-cola.service';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';

// Opt-in: ejecuta los scripts Lua reales contra un Redis efímero/aislado.
const urlRedis = process.env.SEGURIDAD_REDIS_PRUEBAS_URL;
const conRedis = urlRedis ? describe : describe.skip;

conRedis('Autenticación/OTP con Redis real', () => {
  const prefijo = `prueba-seguridad:${randomUUID()}:`;
  let redis: Redis;
  let proteccion: ProteccionInicioSesionService;
  let otp: OtpService;
  const enviados: EnvioOtp[] = [];
  const config = {
    get: (clave: string) =>
      ({
        JWT_SECRETO: 'secreto-de-pruebas-redis-aislado-mayor-a-32',
        OTP_SECRETO: 'secreto-de-pruebas-otp-aislado-mayor-a-32',
        LOGIN_INTENTOS_MAXIMOS: 10,
        LOGIN_INTENTOS_IP: 20,
        LOGIN_VENTANA_SEGUNDOS: 900,
        LOGIN_BLOQUEO_SEGUNDOS: 2,
        OTP_EXPIRA_SEGUNDOS: 600,
        OTP_REENVIO_SEGUNDOS: 60,
        OTP_INTENTOS_MAXIMOS: 5,
        OTP_MAX_SOLICITUDES_HORA: 100,
        OTP_MAX_SOLICITUDES_IP_HORA: 30,
      })[clave],
  } as unknown as AppConfig;

  const claves = async (patron = '*') =>
    (await redis.keys(`${prefijo}${patron}`))
      .filter((clave) => clave.startsWith(prefijo))
      .map((clave) => clave.slice(prefijo.length));

  beforeAll(async () => {
    redis = new Redis(urlRedis!, {
      keyPrefix: prefijo,
      maxRetriesPerRequest: 0,
      lazyConnect: true,
    });
    await redis.connect();
    proteccion = new ProteccionInicioSesionService(redis, config);
    otp = new OtpService(
      redis,
      config,
      { estaHabilitado: true } as CorreoTransaccionalService,
      {
        encolar: (datos: EnvioOtp) => {
          enviados.push(datos);
          return Promise.resolve();
        },
      } as CorreoOtpColaService,
      { uno: () => Promise.resolve(null) } as unknown as BaseDeDatos,
    );
  });
  beforeEach(async () => {
    const anteriores = await claves();
    if (anteriores.length) await redis.del(...anteriores);
    enviados.length = 0;
  });
  afterAll(async () => {
    if (!redis) return;
    try {
      const temporales = await claves();
      if (temporales.length) await redis.del(...temporales);
    } finally {
      redis.disconnect();
    }
  });

  it('bloquea al quinto fallo esa cuenta desde esa IP y normaliza el correo', async () => {
    for (let i = 1; i <= 4; i++)
      await proteccion.registrarFallo('Ana@colegio.test', '192.0.2.1');
    await expect(
      proteccion.exigirNoBloqueado('ana@colegio.test', '192.0.2.1'),
    ).resolves.toBeUndefined();
    await proteccion.registrarFallo(' ANA@colegio.test ', '::ffff:192.0.2.1');
    await expect(
      proteccion.exigirNoBloqueado('ana@colegio.test', '192.0.2.1'),
    ).rejects.toThrow('Demasiados intentos fallidos');
  });

  it('el bloqueo no alcanza a la misma cuenta desde otra IP ni a otras de la misma red', async () => {
    for (let i = 1; i <= 5; i++)
      await proteccion.registrarFallo('ana@colegio.test', '192.0.2.1');
    await expect(
      proteccion.exigirNoBloqueado('ana@colegio.test', '192.0.2.99'),
    ).resolves.toBeUndefined();
    await expect(
      proteccion.exigirNoBloqueado('luis@colegio.test', '192.0.2.1'),
    ).resolves.toBeUndefined();
  });

  it('entrar bien borra los fallos de esa cuenta desde esa IP', async () => {
    for (let i = 1; i <= 4; i++)
      await proteccion.registrarFallo('ana@colegio.test', '192.0.2.1');
    await proteccion.limpiarFallos('ana@colegio.test', '192.0.2.1');
    await proteccion.registrarFallo('ana@colegio.test', '192.0.2.1');
    await expect(
      proteccion.exigirNoBloqueado('ana@colegio.test', '192.0.2.1'),
    ).resolves.toBeUndefined();
  });

  it('bloquea una IP que recorre muchas cuentas, incluso tras un login válido', async () => {
    for (let i = 1; i <= 20; i++)
      await proteccion.registrarFallo(
        `cuenta${i}@colegio.test`,
        '::ffff:192.0.2.1',
      );
    await proteccion.limpiarFallos('cuenta-valida@colegio.test', '192.0.2.1');
    await expect(
      proteccion.exigirNoBloqueado('otra@colegio.test', '192.0.2.1'),
    ).rejects.toThrow('Demasiados intentos fallidos');
  });

  it('cuenta fallos concurrentes atómicamente y duplica el bloqueo al reincidir', async () => {
    const fallar = () =>
      Promise.all(
        Array.from({ length: 5 }, () =>
          proteccion.registrarFallo('ana@colegio.test', '192.0.2.1'),
        ),
      );
    await fallar();
    const bloqueos = await claves('*:bloqueo');
    expect(bloqueos).toHaveLength(1); // La pareja; a la IP le faltan quince fallos.
    for (const clave of bloqueos)
      expect(await redis.ttl(clave)).toBeGreaterThan(0);
    // Simula fin del bloqueo, conserva el historial que debe escalar 2 -> 4 s.
    await redis.del(...bloqueos);
    await fallar();
    for (const clave of bloqueos)
      expect(await redis.ttl(clave)).toBeGreaterThan(2);
    expect(await claves('*pareja:*:intentos')).toHaveLength(0);
  });

  it('OTP caduca en máximo 300s y dos consumos concurrentes no pueden ganar', async () => {
    await otp.emitir({
      destinatario: 'ana@colegio.test',
      nombre: 'Ana',
      sujeto: 'usuario-a',
      proposito: 'confirmar-notas',
    });
    expect(enviados[0]?.expiraEnSegundos).toBe(300);
    const clave = (await claves('otp:v1:confirmar-notas:*')).find(
      (item) =>
        !item.endsWith(':reenvio') && !item.endsWith(':solicitudes-hora'),
    )!;
    expect(await redis.ttl(clave)).toBeLessThanOrEqual(300);
    const resultados = await Promise.allSettled([
      otp.verificar('confirmar-notas', 'usuario-a', enviados[0].codigo),
      otp.verificar('confirmar-notas', 'usuario-a', enviados[0].codigo),
    ]);
    expect(
      resultados.filter((resultado) => resultado.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(await redis.exists(clave)).toBe(0);
  });

  it('un OTP no sirve para otra cuenta ni otro propósito y expirar lo invalida', async () => {
    await otp.emitir({
      destinatario: 'ana@colegio.test',
      nombre: 'Ana',
      sujeto: 'usuario-a',
      proposito: 'confirmar-notas',
    });
    await expect(
      otp.verificar('confirmar-notas', 'usuario-b', enviados[0].codigo),
    ).rejects.toThrow();
    await expect(
      otp.verificar('iniciar-sesion-mfa', 'usuario-a', enviados[0].codigo),
    ).rejects.toThrow();
    const clave = (await claves('otp:v1:confirmar-notas:*')).find(
      (item) =>
        !item.endsWith(':reenvio') && !item.endsWith(':solicitudes-hora'),
    )!;
    await redis.pexpire(clave, 1);
    await new Promise((resolver) => setTimeout(resolver, 5));
    await expect(
      otp.verificar('confirmar-notas', 'usuario-a', enviados[0].codigo),
    ).rejects.toThrow();
  });

  it('borra el OTP al quinto fallo y no revive con el código correcto', async () => {
    await otp.emitir({
      destinatario: 'ana@colegio.test',
      nombre: 'Ana',
      sujeto: 'usuario-a',
      proposito: 'confirmar-notas',
    });
    const incorrecto = enviados[0].codigo === '000000' ? '000001' : '000000';
    for (let i = 0; i < 5; i++)
      await expect(
        otp.verificar('confirmar-notas', 'usuario-a', incorrecto),
      ).rejects.toThrow();
    await expect(
      otp.verificar('confirmar-notas', 'usuario-a', enviados[0].codigo),
    ).rejects.toThrow();
  });
});
