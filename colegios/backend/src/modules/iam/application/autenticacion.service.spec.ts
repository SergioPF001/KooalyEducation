import type { JwtService } from '@nestjs/jwt';
import type { EntityManager } from 'typeorm';
import { AutenticacionService } from './autenticacion.service';
import type { ProteccionInicioSesionService } from './proteccion-inicio-sesion.service';
import type { MfaIpConfiableService } from './mfa-ip-confiable.service';
import type { SeguridadCuentaService } from './seguridad-cuenta.service';
import type { ServicioContrasenas } from './servicio-contrasenas';
import type { OtpService } from '../../../shared/correo/otp.service';
import type { Reloj } from '../../../shared/common/reloj';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { AppConfig } from '../../../shared/config/config.module';
import {
  NoAutorizado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import { Usuario } from '../infrastructure/entities/usuario.entity';
import { SesionAcceso } from '../infrastructure/entities/sesion-acceso.entity';

describe('AutenticacionService: segundo factor y rotación', () => {
  const ahora = new Date('2026-10-07T12:00:00Z');
  const datos = { ip: '192.0.2.1', agente: 'navegador-prueba' };
  const usuario = Object.assign(new Usuario(), {
    id: '00000000-0000-4000-8000-000000000001',
    institucionId: '00000000-0000-4000-8000-000000000002',
    email: 'ana@colegio.test',
    nombres: 'Ana',
    apellidos: 'Prueba',
    hashContrasena: 'hash-de-prueba',
    estado: 'activo',
    eliminadoEn: null,
    esSuperAdmin: false,
    debeCambiarContrasena: false,
    avatarUrl: null,
    dosPasosActivo: true,
    avisosInicioSesion: true,
  });
  const usuarioRepo = { findOne: jest.fn(), update: jest.fn() };
  const sesionRepo = { findOne: jest.fn(), save: jest.fn(), update: jest.fn() };
  const repo = (entidad: unknown) =>
    entidad === Usuario ? usuarioRepo : sesionRepo;
  const gestor = { getRepository: repo } as unknown as EntityManager;
  let confirmado = false;
  let revertido = false;
  const uow = {
    repositorio: repo,
    ejecutar: async <T>(
      trabajo: (valor: EntityManager) => Promise<T>,
    ): Promise<T> => {
      try {
        const resultado = await trabajo(gestor);
        confirmado = true;
        return resultado;
      } catch (error) {
        revertido = true;
        throw error;
      }
    },
  } as unknown as UnidadDeTrabajo;
  const consultar = jest.fn();
  const firmar = jest.fn();
  const comprobar = jest.fn();
  const proteccion = {
    exigirNoBloqueado: jest.fn(),
    registrarFallo: jest.fn(),
    limpiarFallos: jest.fn(),
  };
  const mfaIps = {
    estaVerificada: jest.fn(),
    recordar: jest.fn(),
    olvidarTodas: jest.fn(),
  };
  const otp = { estaHabilitado: true, emitir: jest.fn(), verificar: jest.fn() };
  const seguridad = { avisarSiIpNueva: jest.fn() };
  const opciones = { produccion: true, permitirLocal: false };
  const config = {
    get esProduccion() {
      return opciones.produccion;
    },
    get: (clave: string) =>
      ({
        MFA_PERMITIR_SIN_CORREO_LOCAL: opciones.permitirLocal,
        REFRESH_EXPIRA_DIAS: 7,
      })[clave],
  } as unknown as AppConfig;
  const servicio = new AutenticacionService(
    { ahora: () => ahora } as Reloj,
    { consultar } as unknown as BaseDeDatos,
    uow,
    { signAsync: firmar } as unknown as JwtService,
    config,
    {
      comprobar,
      huella: (valor: string) => `hash:${valor}`,
      generarTokenRefresco: () => 'refresh-opaco',
    } as unknown as ServicioContrasenas,
    proteccion as unknown as ProteccionInicioSesionService,
    mfaIps as unknown as MfaIpConfiableService,
    otp as unknown as OtpService,
    seguridad as unknown as SeguridadCuentaService,
  );
  const perfil = (rol: string) => [
    {
      rol,
      permiso: null,
      alumno_id: null,
      docente_id: null,
      apoderado_id: null,
    },
  ];

  beforeEach(() => {
    jest.resetAllMocks();
    confirmado = false;
    revertido = false;
    opciones.produccion = true;
    opciones.permitirLocal = false;
    usuario.esSuperAdmin = false;
    usuario.email = 'ana@colegio.test';
    usuario.dosPasosActivo = true;
    usuarioRepo.findOne.mockResolvedValue(usuario);
    comprobar.mockResolvedValue(true);
    firmar.mockResolvedValue('jwt-firmado');
    consultar.mockResolvedValue(perfil('docente'));
    otp.estaHabilitado = true;
    /* Por omisión, una IP que la cuenta nunca verificó. */
    mfaIps.estaVerificada.mockResolvedValue(false);
  });

  it.each(['docente', 'alumno', 'apoderado'])(
    'pide OTP a %s desde una IP que no verificó',
    async (rol) => {
      consultar.mockResolvedValue(perfil(rol));
      await expect(
        servicio.iniciarSesion(usuario.email, 'contrasena', datos),
      ).resolves.toEqual({ requiereMfa: true, desafioId: usuario.id });
      expect(mfaIps.estaVerificada).toHaveBeenCalledWith(usuario.id, datos.ip);
      expect(otp.emitir).toHaveBeenCalledWith(
        expect.objectContaining({
          sujeto: usuario.id,
          proposito: 'iniciar-sesion-mfa',
        }),
      );
      expect(firmar).not.toHaveBeenCalled();
    },
  );

  it.each(['docente', 'alumno', 'apoderado'])(
    'no pide OTP a %s desde una IP ya verificada',
    async (rol) => {
      consultar.mockResolvedValue(perfil(rol));
      mfaIps.estaVerificada.mockResolvedValue(true);
      await expect(
        servicio.iniciarSesion(usuario.email, 'contrasena', datos),
      ).resolves.toHaveProperty('tokenAcceso');
      expect(otp.emitir).not.toHaveBeenCalled();
    },
  );

  it.each(['docente', 'alumno', 'apoderado'])(
    '%s con la verificación apagada entra sin OTP aunque la IP sea nueva',
    async (rol) => {
      consultar.mockResolvedValue(perfil(rol));
      usuario.dosPasosActivo = false;
      await expect(
        servicio.iniciarSesion(usuario.email, 'contrasena', datos),
      ).resolves.toHaveProperty('tokenAcceso');
      expect(otp.emitir).not.toHaveBeenCalled();
      expect(mfaIps.estaVerificada).not.toHaveBeenCalled();
    },
  );

  it('con la verificación apagada no acepta un código: no hay desafío que completar', async () => {
    consultar.mockResolvedValue(perfil('alumno'));
    usuario.dosPasosActivo = false;
    await expect(
      servicio.verificarMfa(usuario.id, '123456', datos),
    ).rejects.toBeInstanceOf(NoAutorizado);
    expect(otp.verificar).not.toHaveBeenCalled();
    expect(firmar).not.toHaveBeenCalled();
  });

  it('el personal administrativo no puede saltarse el OTP apagando la preferencia', async () => {
    consultar.mockResolvedValue(perfil('admin_pagos'));
    usuario.dosPasosActivo = false;
    await expect(
      servicio.iniciarSesion(usuario.email, 'contrasena', datos),
    ).resolves.toEqual({ requiereMfa: true, desafioId: usuario.id });
  });

  it('avisa del inicio de sesión con la familia de la sesión que acaba de abrir', async () => {
    mfaIps.estaVerificada.mockResolvedValue(true);
    await servicio.iniciarSesion(usuario.email, 'contrasena', datos);
    const carga = (firmar.mock.calls as unknown[][])[0][0] as { fid: string };
    expect(seguridad.avisarSiIpNueva).toHaveBeenCalledWith(
      usuario,
      carga.fid,
      datos,
    );
  });

  it('no avisa de nada mientras falta el segundo paso', async () => {
    await servicio.iniciarSesion(usuario.email, 'contrasena', datos);
    expect(seguridad.avisarSiIpNueva).not.toHaveBeenCalled();
  });

  it('si no puede consultar las IP verificadas, pide OTP', async () => {
    mfaIps.estaVerificada.mockRejectedValue(new Error('Redis caído'));
    await expect(
      servicio.iniciarSesion(usuario.email, 'contrasena', datos),
    ).resolves.toEqual({ requiereMfa: true, desafioId: usuario.id });
  });

  it.each(['admin', 'admin_pagos', 'tesoreria'])(
    'exige OTP a %s incluso en IP conocida',
    async (rol) => {
      consultar.mockResolvedValue(perfil(rol));
      mfaIps.estaVerificada.mockResolvedValue(true);
      await expect(
        servicio.iniciarSesion(usuario.email, 'contrasena', datos),
      ).resolves.toEqual({ requiereMfa: true, desafioId: usuario.id });
      expect(otp.emitir).toHaveBeenCalled();
      expect(firmar).not.toHaveBeenCalled();
      expect(mfaIps.estaVerificada).not.toHaveBeenCalled();
    },
  );

  it('la cuenta admin@ con rol admin entra sin OTP y sin privilegio extra', async () => {
    usuario.email = 'admin@colegio.test';
    consultar.mockResolvedValue(perfil('admin'));
    const resultado = await servicio.iniciarSesion(
      usuario.email,
      'contrasena',
      datos,
    );
    expect(resultado).toHaveProperty('tokenAcceso');
    expect(otp.emitir).not.toHaveBeenCalled();
    expect(
      (resultado as { usuario: { superAdmin: boolean } }).usuario.superAdmin,
    ).toBe(false);
  });

  it.each([
    ['admin.pagos@colegio.test', 'admin'],
    ['admin@colegio.test', 'docente'],
  ])('%s con rol %s no queda exenta de OTP', async (email, rol) => {
    usuario.email = email;
    consultar.mockResolvedValue(perfil(rol));
    await expect(
      servicio.iniciarSesion(usuario.email, 'contrasena', datos),
    ).resolves.toEqual({ requiereMfa: true, desafioId: usuario.id });
  });

  it('rechaza MFA sin correo en producción incluso con excepción local activada', async () => {
    otp.estaHabilitado = false;
    opciones.permitirLocal = true;
    await expect(
      servicio.iniciarSesion(usuario.email, 'contrasena', datos),
    ).rejects.toThrow('Correo de verificación');
    expect(firmar).not.toHaveBeenCalled();
  });

  it('la excepción sin correo exige desarrollo y opt-in explícito', async () => {
    opciones.produccion = false;
    otp.estaHabilitado = false;
    await expect(
      servicio.iniciarSesion(usuario.email, 'contrasena', datos),
    ).rejects.toThrow();
    opciones.permitirLocal = true;
    await expect(
      servicio.iniciarSesion(usuario.email, 'contrasena', datos),
    ).resolves.toHaveProperty('tokenAcceso');
  });

  it('un fallo del OTP suma al bloqueo y no crea sesión', async () => {
    otp.verificar.mockRejectedValue(new ReglaViolada('Código inválido'));
    await expect(
      servicio.verificarMfa(usuario.id, '123456', datos),
    ).rejects.toThrow('Código inválido');
    expect(proteccion.registrarFallo).toHaveBeenCalledWith(
      usuario.email,
      datos.ip,
    );
    expect(firmar).not.toHaveBeenCalled();
  });

  it('solo emite sesión después de consumir OTP y recuerda la IP verificada', async () => {
    consultar.mockResolvedValue(perfil('admin'));
    const resultado = await servicio.verificarMfa(usuario.id, '123456', datos);
    expect(otp.verificar).toHaveBeenCalledWith(
      'iniciar-sesion-mfa',
      usuario.id,
      '123456',
    );
    expect(mfaIps.recordar).toHaveBeenCalledWith(usuario.id, datos.ip);
    expect(resultado.usuario.superAdmin).toBe(false);
    expect(firmar).toHaveBeenCalledWith(
      expect.objectContaining({
        sup: false,
        sid: expect.any(String) as unknown as string,
        fid: expect.any(String) as unknown as string,
      }),
      expect.objectContaining({
        algorithm: 'HS256',
        issuer: 'kooaly-api',
        audience: 'kooaly-portales',
      }),
    );
  });

  it('confirma revocación de familia por reutilización antes de lanzar 401', async () => {
    sesionRepo.findOne.mockResolvedValue(
      Object.assign(new SesionAcceso(), {
        id: 'sesion-anterior',
        familiaId: 'familia-1',
        usuarioId: usuario.id,
        revocadoEn: ahora,
        expiraEn: new Date('2026-10-14T12:00:00Z'),
      }),
    );
    await expect(
      servicio.refrescar('refresh-anterior', datos),
    ).rejects.toBeInstanceOf(NoAutorizado);
    expect(confirmado).toBe(true);
    expect(revertido).toBe(false);
    expect(sesionRepo.update).toHaveBeenCalledWith(
      expect.objectContaining({ familiaId: 'familia-1' }),
      expect.objectContaining({ motivoRevocacion: 'robo_detectado' }),
    );
    expect(sesionRepo.save).not.toHaveBeenCalled();
  });

  it('serializa rotaciones con row lock y conserva la familia', async () => {
    sesionRepo.findOne.mockResolvedValue(
      Object.assign(new SesionAcceso(), {
        id: 'sesion-1',
        familiaId: 'familia-1',
        usuarioId: usuario.id,
        revocadoEn: null,
        expiraEn: new Date('2026-10-14T12:00:00Z'),
      }),
    );
    await servicio.refrescar('refresh-anterior', datos);
    expect(sesionRepo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
    );
    expect(sesionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        familiaId: 'familia-1',
        usuarioId: usuario.id,
      }),
    );
    expect(confirmado).toBe(true);
  });
});
