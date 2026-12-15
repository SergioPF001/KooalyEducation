import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { NoAutorizado, SinPermiso } from '../common/errores/errores-dominio';
import { GuardiaAutenticacion, type CargaToken } from './guardia-autenticacion';
import {
  CLAVE_PERMISOS,
  CLAVE_PERSONAL,
  CLAVE_PUBLICO,
  CLAVE_ROLES,
} from './decoradores';
import type { AppConfig } from '../config/config.module';
import { ServicioSesionSegura } from './servicio-sesion-segura';
import type { BaseDeDatos } from '../database/base-de-datos';

const SECRETO = 'un-secreto-de-pruebas-suficientemente-largo';

/** Contexto de ejecución mínimo, con las cabeceras que interesan. */
function contextoCon(cabeceras: Record<string, string> = {}): {
  ctx: ExecutionContext;
  peticion: Record<string, unknown>;
} {
  const peticion: Record<string, unknown> = { headers: cabeceras };
  const ctx = {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => peticion }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
  return { ctx, peticion };
}

/** Reflector que responde lo que se le indique por clave de metadato. */
function reflectorCon(metadatos: Record<string, unknown>): Reflector {
  return {
    getAllAndOverride: (clave: string) => metadatos[clave],
  } as unknown as Reflector;
}

describe('GuardiaAutenticacion', () => {
  const jwt = new JwtService({ secret: SECRETO });
  const config = { get: () => SECRETO } as unknown as AppConfig;

  const carga: CargaToken = {
    sub: '00000000-0000-4000-8000-000000000001',
    ins: '00000000-0000-4000-8000-000000000002',
    sid: '00000000-0000-4000-8000-000000000003',
    fid: '00000000-0000-4000-8000-000000000004',
    roles: ['docente'],
    permisos: ['nota:calificar', 'entrega:ver'],
    alu: null,
    doc: 'docente-1',
    apo: null,
  };

  const tokenValido = () =>
    jwt.sign(carga, {
      secret: SECRETO,
      expiresIn: 900,
      algorithm: 'HS256',
      issuer: 'kooaly-api',
      audience: 'kooaly-portales',
    });

  const crearGuardia = (
    reflector: Reflector,
    cuentaActiva = true,
    roles = ['docente'],
  ): GuardiaAutenticacion => {
    const bd = {
      consultar: jest.fn(() =>
        Promise.resolve(
          cuentaActiva
            ? roles.flatMap((rol) =>
                carga.permisos.map((permiso) => ({
                  es_super_admin: false,
                  rol,
                  permiso,
                  alumno_id: null,
                  docente_id: 'docente-1',
                  apoderado_id: null,
                })),
              )
            : [],
        ),
      ),
    } as unknown as BaseDeDatos;
    return new GuardiaAutenticacion(
      reflector,
      new ServicioSesionSegura(jwt, config, bd),
    );
  };

  it('deja pasar lo marcado como público sin pedir token', async () => {
    const guardia = crearGuardia(reflectorCon({ [CLAVE_PUBLICO]: true }));
    const { ctx } = contextoCon();

    await expect(guardia.canActivate(ctx)).resolves.toBe(true);
  });

  it('protege por defecto: sin token no pasa', async () => {
    // Es la decisión de fondo del guarda: lo que no se declara público queda
    // cerrado, para que un endpoint nuevo no nazca abierto por olvido.
    const guardia = crearGuardia(reflectorCon({}));
    const { ctx } = contextoCon();

    await expect(guardia.canActivate(ctx)).rejects.toBeInstanceOf(NoAutorizado);
  });

  it('rechaza un token firmado con otro secreto', async () => {
    const guardia = crearGuardia(reflectorCon({}));
    const ajeno = new JwtService({
      secret: 'otro-secreto-distinto-y-largo',
    }).sign(carga);
    const { ctx } = contextoCon({ authorization: `Bearer ${ajeno}` });

    await expect(guardia.canActivate(ctx)).rejects.toBeInstanceOf(NoAutorizado);
  });

  it('rechaza una cabecera mal formada', async () => {
    const guardia = crearGuardia(reflectorCon({}));
    const { ctx } = contextoCon({ authorization: tokenValido() });

    await expect(guardia.canActivate(ctx)).rejects.toBeInstanceOf(NoAutorizado);
  });

  it('resuelve el actor y lo deja en la petición', async () => {
    const guardia = crearGuardia(reflectorCon({}));
    const { ctx, peticion } = contextoCon({
      authorization: `Bearer ${tokenValido()}`,
    });

    await expect(guardia.canActivate(ctx)).resolves.toBe(true);

    const actor = peticion.actor as {
      usuarioId: string;
      docenteId: string | null;
    };
    expect(actor.usuarioId).toBe(carga.sub);
    expect(actor.docenteId).toBe('docente-1');
    // El interceptor de contexto lee de aquí para rellenar `creado_por`.
    expect(peticion.usuario).toEqual({
      id: carga.sub,
      institucionId: carga.ins,
    });
  });

  describe('permisos', () => {
    it('deja pasar cuando los tiene todos', async () => {
      const guardia = crearGuardia(
        reflectorCon({ [CLAVE_PERMISOS]: ['nota:calificar'] }),
      );
      const { ctx } = contextoCon({ authorization: `Bearer ${tokenValido()}` });

      await expect(guardia.canActivate(ctx)).resolves.toBe(true);
    });

    it('corta cuando le falta alguno', async () => {
      const guardia = crearGuardia(
        reflectorCon({
          [CLAVE_PERMISOS]: ['nota:calificar', 'pago:registrar'],
        }),
      );
      const { ctx } = contextoCon({ authorization: `Bearer ${tokenValido()}` });

      await expect(guardia.canActivate(ctx)).rejects.toBeInstanceOf(SinPermiso);
    });
  });

  describe('roles', () => {
    it('acepta si tiene alguno de los pedidos', async () => {
      const guardia = crearGuardia(
        reflectorCon({ [CLAVE_ROLES]: ['admin', 'docente'] }),
      );
      const { ctx } = contextoCon({ authorization: `Bearer ${tokenValido()}` });

      await expect(guardia.canActivate(ctx)).resolves.toBe(true);
    });

    it('corta si no tiene ninguno', async () => {
      const guardia = crearGuardia(reflectorCon({ [CLAVE_ROLES]: ['admin'] }));
      const { ctx } = contextoCon({ authorization: `Bearer ${tokenValido()}` });

      await expect(guardia.canActivate(ctx)).rejects.toBeInstanceOf(SinPermiso);
    });
  });

  describe('solo personal del colegio', () => {
    const conRoles = (roles: string[]) =>
      crearGuardia(reflectorCon({ [CLAVE_PERSONAL]: true }), true, roles);

    it.each([[['alumno']], [['apoderado']], [['alumno', 'apoderado']]])(
      'corta a %j',
      async (roles) => {
        const { ctx } = contextoCon({
          authorization: `Bearer ${tokenValido()}`,
        });
        await expect(conRoles(roles).canActivate(ctx)).rejects.toBeInstanceOf(
          SinPermiso,
        );
      },
    );

    it.each([
      [['admin']],
      [['docente']],
      [['tesoreria']],
      [['apoderado', 'admin_aulas']],
    ])('deja pasar a %j', async (roles) => {
      const { ctx } = contextoCon({ authorization: `Bearer ${tokenValido()}` });
      await expect(conRoles(roles).canActivate(ctx)).resolves.toBe(true);
    });
  });

  it('rechaza de inmediato una cuenta suspendida o eliminada', async () => {
    const guardia = crearGuardia(reflectorCon({}), false);
    const { ctx } = contextoCon({ authorization: `Bearer ${tokenValido()}` });

    await expect(guardia.canActivate(ctx)).rejects.toBeInstanceOf(NoAutorizado);
  });
});
