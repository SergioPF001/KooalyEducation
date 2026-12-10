import { JwtService } from '@nestjs/jwt';
import type { JwtSignOptions } from '@nestjs/jwt';
import { ServicioSesionSegura } from './servicio-sesion-segura';
import type { AppConfig } from '../config/config.module';
import type { BaseDeDatos } from '../database/base-de-datos';
import { NoAutorizado } from '../common/errores/errores-dominio';

describe('ServicioSesionSegura', () => {
  const secreto = 'clave-de-prueba-suficientemente-larga-y-aleatoria';
  const jwt = new JwtService({ secret: secreto });
  const carga = {
    sub: '00000000-0000-4000-8000-000000000001',
    ins: '00000000-0000-4000-8000-000000000002',
    sid: '00000000-0000-4000-8000-000000000003',
    fid: '00000000-0000-4000-8000-000000000004',
    roles: ['admin'],
    permisos: ['usuario:gestionar'],
    sup: true,
  };
  const opciones: JwtSignOptions = {
    algorithm: 'HS256',
    issuer: 'kooaly-api',
    audience: 'kooaly-portales',
    expiresIn: 900,
  };
  const filas = [
    {
      es_super_admin: false,
      rol: 'docente',
      permiso: 'nota:calificar',
      alumno_id: null,
      docente_id: 'docente-actual',
      apoderado_id: null,
    },
  ];
  const consultar = jest.fn();
  const servicio = new ServicioSesionSegura(
    jwt,
    { get: () => secreto } as unknown as AppConfig,
    { consultar } as unknown as BaseDeDatos,
  );

  beforeEach(() => {
    consultar.mockReset().mockResolvedValue(filas);
  });

  it('usa permisos y privilegios vigentes, no los antiguos del JWT', async () => {
    const actor = await servicio.verificar(jwt.sign(carga, opciones));
    expect(actor.roles).toEqual(['docente']);
    expect([...actor.permisos]).toEqual(['nota:calificar']);
    expect(actor.superAdmin).toBe(false);
    expect(consultar).toHaveBeenCalledWith(expect.any(String), [
      carga.sid,
      carga.fid,
      carga.sub,
      carga.ins,
    ]);
  });

  it('rechaza inmediatamente sesiones cerradas y cuentas inactivas', async () => {
    consultar.mockResolvedValue([]);
    await expect(
      servicio.verificar(jwt.sign(carga, opciones)),
    ).rejects.toBeInstanceOf(NoAutorizado);
  });

  it.each([
    { algorithm: 'HS384' },
    { issuer: 'otro-servicio' },
    { audience: 'otra-aplicacion' },
    { expiresIn: -1 },
  ] as JwtSignOptions[])(
    'rechaza algoritmo, emisor, audiencia o vigencia no permitidos: %j',
    async (cambio) => {
      await expect(
        servicio.verificar(jwt.sign(carga, { ...opciones, ...cambio })),
      ).rejects.toBeInstanceOf(NoAutorizado);
      expect(consultar).not.toHaveBeenCalled();
    },
  );

  it('rechaza tokens sin vínculo a una sesión o sin vencimiento', async () => {
    await expect(
      servicio.verificar(jwt.sign({ ...carga, sid: undefined }, opciones)),
    ).rejects.toBeInstanceOf(NoAutorizado);
    const sinExpirar = { ...opciones };
    delete sinExpirar.expiresIn;
    await expect(
      servicio.verificar(jwt.sign(carga, sinExpirar)),
    ).rejects.toBeInstanceOf(NoAutorizado);
    expect(consultar).not.toHaveBeenCalled();
  });

  it('un admin ordinario sigue sin privilegio aunque su JWT diga superadmin', async () => {
    consultar.mockResolvedValue([{ ...filas[0], rol: 'admin' }]);
    expect(
      (await servicio.verificar(jwt.sign(carga, opciones))).superAdmin,
    ).toBe(false);
    consultar.mockResolvedValue([
      { ...filas[0], rol: 'admin', es_super_admin: true },
    ]);
    expect(
      (await servicio.verificar(jwt.sign(carga, opciones))).superAdmin,
    ).toBe(true);
  });
});
