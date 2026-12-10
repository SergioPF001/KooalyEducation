import type { Request, Response } from 'express';
import type { AppConfig } from '../../../shared/config/config.module';
import type {
  AutenticacionService,
  ResultadoAcceso,
} from '../application/autenticacion.service';
import type { DesafioHumanoService } from '../application/desafio-humano.service';
import type { RecuperacionService } from '../application/recuperacion.service';
import type { SeguridadCuentaService } from '../application/seguridad-cuenta.service';
import { AuthController } from './auth.controller';

const ACCESO: ResultadoAcceso = {
  tokenAcceso: 'jwt-de-acceso',
  tokenRefresco: 'refresco-opaco',
  expiraRefrescoEn: new Date('2026-11-01T00:00:00.000Z'),
  usuario: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'ana@colegio.test',
    nombres: 'Ana',
    apellidos: 'García',
    avatarUrl: null,
    roles: ['alumno'],
    debeCambiarContrasena: false,
    superAdmin: false,
  },
};

function peticion(
  cabeceras: Record<string, string>,
  cookies: Record<string, string> = {},
): Request {
  const minusculas = Object.fromEntries(
    Object.entries(cabeceras).map(([clave, valor]) => [
      clave.toLowerCase(),
      valor,
    ]),
  );
  /* Como en producción: cookie-parser llena `cookies` desde esta cabecera. */
  const pares = Object.entries(cookies).map(
    ([clave, valor]) => `${clave}=${valor}`,
  );
  if (pares.length > 0) minusculas.cookie = pares.join('; ');
  return {
    ip: '10.0.0.1',
    cookies,
    headers: minusculas,
    get: (nombre: string) => minusculas[nombre.toLowerCase()],
  } as unknown as Request;
}

function respuesta(): Response & { cookie: jest.Mock; clearCookie: jest.Mock } {
  return {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
    status: jest.fn(),
  } as unknown as Response & { cookie: jest.Mock; clearCookie: jest.Mock };
}

function controlador() {
  const auth = {
    iniciarSesion: jest.fn().mockResolvedValue(ACCESO),
    refrescar: jest.fn().mockResolvedValue(ACCESO),
    cerrarSesion: jest.fn().mockResolvedValue(undefined),
  };
  const config = {
    esProduccion: false,
    get: (clave: string) => (clave === 'JWT_EXPIRA_SEGUNDOS' ? 900 : undefined),
  };
  const desafios = { exigir: jest.fn().mockResolvedValue(undefined) };
  return {
    auth,
    desafios,
    controlador: new AuthController(
      auth as unknown as AutenticacionService,
      {} as RecuperacionService,
      {} as SeguridadCuentaService,
      config as unknown as AppConfig,
      desafios as unknown as DesafioHumanoService,
    ),
  };
}

const MOVIL = { 'X-Cliente': 'movil', 'User-Agent': 'okhttp/4.12.0' };

describe('AuthController · cliente móvil', () => {
  it('entrega los tokens en el cuerpo y no pone cookies', async () => {
    const { controlador: c } = controlador();
    const res = respuesta();

    const cuerpo = await c.iniciarSesion(
      { email: 'ana@colegio.test', contrasena: 'x' },
      peticion(MOVIL),
      res,
    );

    expect(cuerpo).toEqual({
      usuario: ACCESO.usuario,
      tokenAcceso: 'jwt-de-acceso',
      expiraAccesoEn: 900,
      tokenRefresco: 'refresco-opaco',
      expiraRefrescoEn: '2026-11-01T00:00:00.000Z',
    });
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it('refresca con el token del cuerpo', async () => {
    const { auth, controlador: c } = controlador();

    await c.refrescar(
      { tokenRefresco: 'del-cuerpo' },
      peticion(MOVIL),
      respuesta(),
    );

    expect(auth.refrescar).toHaveBeenCalledWith(
      'del-cuerpo',
      expect.anything(),
    );
  });

  it('cierra la sesión con el token del cuerpo', async () => {
    const { auth, controlador: c } = controlador();
    const res = respuesta();

    await c.cerrarSesion({ tokenRefresco: 'del-cuerpo' }, peticion(MOVIL), res);

    expect(auth.cerrarSesion).toHaveBeenCalledWith('del-cuerpo');
    expect(res.clearCookie).not.toHaveBeenCalled();
  });
});

describe('AuthController · navegador', () => {
  it('sigue usando solo cookies HttpOnly', async () => {
    const { controlador: c } = controlador();
    const res = respuesta();

    const cuerpo = await c.iniciarSesion(
      { email: 'ana@colegio.test', contrasena: 'x' },
      peticion({ Origin: 'http://localhost:5173' }),
      res,
    );

    expect(cuerpo).toEqual({ usuario: ACCESO.usuario });
    expect(res.cookie).toHaveBeenCalledTimes(2);
  });

  it('no entrega tokens a una página que finge ser la app', async () => {
    const { controlador: c } = controlador();
    const res = respuesta();

    const cuerpo = await c.refrescar(
      {},
      peticion(
        { ...MOVIL, Origin: 'http://localhost:5173' },
        { kooaly_rt: 'de-la-cookie' },
      ),
      res,
    );

    expect(cuerpo).not.toHaveProperty('tokenRefresco');
    expect(cuerpo).not.toHaveProperty('tokenAcceso');
    expect(res.cookie).toHaveBeenCalledTimes(2);
  });

  it('con cookie de sesión no acepta el modo móvil aunque falte Origin', async () => {
    const { auth, controlador: c } = controlador();

    const cuerpo = await c.refrescar(
      { tokenRefresco: 'del-cuerpo' },
      peticion(MOVIL, { kooaly_rt: 'de-la-cookie' }),
      respuesta(),
    );

    expect(auth.refrescar).toHaveBeenCalledWith(
      'de-la-cookie',
      expect.anything(),
    );
    expect(cuerpo).not.toHaveProperty('tokenRefresco');
  });

  it('ignora un token en el cuerpo si la petición viene del navegador', async () => {
    const { auth, controlador: c } = controlador();

    await expect(
      c.refrescar(
        { tokenRefresco: 'robado' },
        peticion({ Origin: 'http://localhost:5173' }),
        respuesta(),
      ),
    ).rejects.toThrow('No hay sesión que refrescar');
    expect(auth.refrescar).not.toHaveBeenCalled();
  });
});

describe('AuthController · protección contra bots', () => {
  it('sin desafío válido no llega a comprobar la contraseña', async () => {
    const { controlador: c, auth, desafios } = controlador();
    desafios.exigir.mockRejectedValueOnce(new Error('desafío inválido'));

    await expect(
      c.iniciarSesion(
        { email: 'ana@colegio.test', contrasena: 'x', desafio: 'falso' },
        peticion({}),
        respuesta(),
      ),
    ).rejects.toThrow('desafío inválido');
    expect(desafios.exigir).toHaveBeenCalledWith('falso');
    expect(auth.iniciarSesion).not.toHaveBeenCalled();
  });
});
