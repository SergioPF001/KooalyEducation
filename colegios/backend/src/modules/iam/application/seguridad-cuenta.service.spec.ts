import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { Actor } from '../../../shared/autorizacion/actor';
import type { CorreoOtpColaService } from '../../../shared/correo/correo-otp-cola.service';
import {
  NoAutorizado,
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import { plantillaAvisoInicioSesion } from '../../../shared/correo/plantilla-aviso-inicio';
import { Usuario } from '../infrastructure/entities/usuario.entity';
import type { ServicioContrasenas } from './servicio-contrasenas';
import type { ProteccionInicioSesionService } from './proteccion-inicio-sesion.service';
import { SeguridadCuentaService } from './seguridad-cuenta.service';
import { politicaDosPasos } from './politica-dos-pasos';
import { describirAgente, normalizarIp } from './agente-usuario';

const CHROME_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';

/** Los argumentos de una llamada a un doble, sin `any` de por medio. */
const argumentos = (doble: jest.Mock, llamada = 0): unknown[] =>
  (doble.mock.calls as unknown[][])[llamada];

describe('politicaDosPasos', () => {
  it.each([
    [['alumno'], 'opcional'],
    [['docente', 'apoderado'], 'opcional'],
    [['apoderado'], 'opcional'],
    [['admin'], 'obligatoria'],
    [['docente', 'admin_aulas'], 'obligatoria'],
    [['tesoreria'], 'obligatoria'],
  ])('%j → %s', (roles, esperada) => {
    expect(politicaDosPasos('ana@colegio.test', roles)).toBe(esperada);
  });

  it('solo la cuenta admin@ con rol admin queda exenta', () => {
    expect(politicaDosPasos('Admin@colegio.test', ['admin'])).toBe('exenta');
    expect(politicaDosPasos('admin.pagos@colegio.test', ['admin'])).toBe(
      'obligatoria',
    );
    expect(politicaDosPasos('admin@colegio.test', ['docente'])).toBe(
      'opcional',
    );
  });
});

describe('describirAgente', () => {
  it.each([
    [CHROME_WINDOWS, 'computadora', 'Windows · Chrome'],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0',
      'computadora',
      'Windows · Edge',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      'celular',
      'iPhone · Safari',
    ],
    [
      'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
      'celular',
      'Android · Chrome',
    ],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.6; rv:131.0) Gecko/20100101 Firefox/131.0',
      'computadora',
      'macOS · Firefox',
    ],
    ['curl/8.9.1', 'otro', 'Dispositivo desconocido'],
    [null, 'otro', 'Dispositivo desconocido'],
  ])('%s', (agente, tipo, descripcion) => {
    expect(describirAgente(agente)).toEqual({ tipo, descripcion });
  });

  it('normaliza la IPv4 que llega por un socket IPv6', () => {
    expect(normalizarIp('::ffff:190.12.4.8')).toBe('190.12.4.8');
    expect(normalizarIp('  ')).toBeNull();
  });
});

describe('plantillaAvisoInicioSesion', () => {
  it('escapa lo que viene del cliente y dice qué hacer si no fue la persona', () => {
    const correo = plantillaAvisoInicioSesion({
      destinatario: 'ana@colegio.test',
      nombre: 'Ana',
      marca: { nombre: 'Colegio <San José>' },
      cuando: Date.UTC(2026, 9, 10, 19, 5),
      dispositivo: '<script>alert(1)</script>',
      ip: '190.12.4.8',
    });
    expect(correo.asunto).toBe(
      'Nuevo inicio de sesión en tu cuenta de Colegio <San José>',
    );
    expect(correo.html).not.toContain('<script>');
    expect(correo.html).toContain('&lt;script&gt;');
    expect(correo.html).toContain('Colegio &lt;San José&gt;');
    expect(correo.texto).toContain('Dirección IP: 190.12.4.8');
    /* 19:05 UTC son las 2:05 p. m. en Lima. */
    expect(correo.texto).toMatch(/10 de octubre de 2026, 2:05\sp/);
    expect(correo.texto).toContain('Si no fuiste tú');
  });
});

describe('SeguridadCuentaService', () => {
  const usuario = () =>
    Object.assign(new Usuario(), {
      id: '00000000-0000-4000-8000-000000000001',
      institucionId: '00000000-0000-4000-8000-000000000002',
      email: 'ana@colegio.test',
      nombres: 'Ana',
      apellidos: 'Prueba',
      hashContrasena: 'hash-de-prueba',
      estado: 'activo',
      eliminadoEn: null,
      dosPasosActivo: true,
      avisosInicioSesion: true,
    });
  const actor = (roles: string[] = ['alumno']): Actor => ({
    usuarioId: '00000000-0000-4000-8000-000000000001',
    institucionId: '00000000-0000-4000-8000-000000000002',
    roles,
    permisos: new Set(),
    alumnoId: null,
    docenteId: null,
    apoderadoId: null,
    superAdmin: false,
    familiaSesionId: 'familia-actual',
  });

  const usuarioRepo = { findOne: jest.fn(), update: jest.fn() };
  const uow = {
    repositorio: () => usuarioRepo,
  } as unknown as UnidadDeTrabajo;
  const bd = { consultar: jest.fn(), uno: jest.fn(), ejecutar: jest.fn() };
  const comprobar = jest.fn();
  const proteccion = {
    exigirNoBloqueado: jest.fn(),
    registrarFallo: jest.fn(),
  };
  const cola = { estaHabilitado: true, encolarAvisoInicioSesion: jest.fn() };
  const servicio = new SeguridadCuentaService(
    bd as unknown as BaseDeDatos,
    uow,
    { comprobar } as unknown as ServicioContrasenas,
    proteccion as unknown as ProteccionInicioSesionService,
    cola as unknown as CorreoOtpColaService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    cola.estaHabilitado = true;
    usuarioRepo.findOne.mockResolvedValue(usuario());
  });

  describe('verificación en dos pasos', () => {
    it('la describe encendida por omisión y decidida por la cuenta', async () => {
      await expect(servicio.preferencias(actor())).resolves.toEqual({
        dosPasos: { activo: true, politica: 'opcional' },
        avisosInicioSesion: true,
      });
    });

    it('apagarla sin contraseña no toca nada', async () => {
      await expect(
        servicio.cambiarDosPasos(actor(), false, undefined, '190.12.4.8'),
      ).rejects.toMatchObject({
        detalles: { causa: 'contrasena_requerida' },
      });
      expect(usuarioRepo.update).not.toHaveBeenCalled();
    });

    it('una contraseña incorrecta suma al bloqueo y responde 422, no 401', async () => {
      comprobar.mockResolvedValue(false);
      const intento = servicio.cambiarDosPasos(
        actor(),
        false,
        'otra',
        '190.12.4.8',
      );
      await expect(intento).rejects.toBeInstanceOf(ReglaViolada);
      await expect(intento).rejects.toMatchObject({
        detalles: { causa: 'contrasena_incorrecta' },
      });
      expect(proteccion.registrarFallo).toHaveBeenCalledWith(
        'ana@colegio.test',
        '190.12.4.8',
      );
      expect(usuarioRepo.update).not.toHaveBeenCalled();
    });

    it('con el bloqueo activo no llega a comparar la contraseña', async () => {
      proteccion.exigirNoBloqueado.mockRejectedValue(new NoAutorizado());
      await expect(
        servicio.cambiarDosPasos(actor(), false, 'clave', null),
      ).rejects.toMatchObject({ detalles: { causa: 'bloqueado' } });
      expect(comprobar).not.toHaveBeenCalled();
    });

    it('con la contraseña correcta la apaga', async () => {
      comprobar.mockResolvedValue(true);
      await expect(
        servicio.cambiarDosPasos(actor(), false, 'clave', null),
      ).resolves.toMatchObject({ dosPasos: { activo: false } });
      expect(usuarioRepo.update).toHaveBeenCalledWith(
        { id: usuario().id },
        { dosPasosActivo: false },
      );
    });

    it('encenderla no pide contraseña', async () => {
      usuarioRepo.findOne.mockResolvedValue(
        Object.assign(usuario(), { dosPasosActivo: false }),
      );
      await expect(
        servicio.cambiarDosPasos(actor(), true, undefined, null),
      ).resolves.toMatchObject({ dosPasos: { activo: true } });
      expect(comprobar).not.toHaveBeenCalled();
    });

    it('el personal administrativo no la puede apagar ni con contraseña', async () => {
      comprobar.mockResolvedValue(true);
      await expect(
        servicio.cambiarDosPasos(actor(['admin_pagos']), false, 'clave', null),
      ).rejects.toBeInstanceOf(ReglaViolada);
      expect(usuarioRepo.update).not.toHaveBeenCalled();
    });
  });

  describe('sesiones', () => {
    it('pone primero la actual y describe cada dispositivo', async () => {
      bd.consultar.mockResolvedValue([
        {
          familia_id: 'otra',
          ip: '::ffff:190.12.4.8',
          agente: CHROME_WINDOWS,
          ultima_actividad_en: new Date('2026-10-10T15:00:00Z'),
          iniciada_en: new Date('2026-10-01T15:00:00Z'),
        },
        {
          familia_id: 'familia-actual',
          ip: '::1',
          agente: null,
          ultima_actividad_en: new Date('2026-10-10T14:00:00Z'),
          iniciada_en: new Date('2026-10-10T13:00:00Z'),
        },
      ]);
      const sesiones = await servicio.sesiones(actor());
      expect(sesiones.map((s) => [s.id, s.actual])).toEqual([
        ['familia-actual', true],
        ['otra', false],
      ]);
      expect(sesiones[1]).toMatchObject({
        tipo: 'computadora',
        dispositivo: 'Windows · Chrome',
        ip: '190.12.4.8',
      });
      /* Solo las de quien pregunta. */
      expect(argumentos(bd.consultar)[1]).toEqual([actor().usuarioId]);
    });

    it('cerrar una que no es de la cuenta responde como si no existiera', async () => {
      bd.ejecutar.mockResolvedValue(0);
      await expect(
        servicio.cerrarSesion(actor(), 'ajena'),
      ).rejects.toBeInstanceOf(NoEncontrado);
      expect(argumentos(bd.ejecutar)[1]).toEqual(['ajena', actor().usuarioId]);
    });

    it('avisa cuando la sesión cerrada era la actual', async () => {
      bd.ejecutar.mockResolvedValue(1);
      await expect(servicio.cerrarSesion(actor(), 'otra')).resolves.toBe(false);
      await expect(
        servicio.cerrarSesion(actor(), 'familia-actual'),
      ).resolves.toBe(true);
    });

    it('cerrar las demás respeta la actual', async () => {
      bd.consultar.mockResolvedValue([
        { familia_id: 'a' },
        { familia_id: 'b' },
      ]);
      await expect(servicio.cerrarLasDemas(actor())).resolves.toBe(2);
      expect(argumentos(bd.consultar)[1]).toEqual([
        actor().usuarioId,
        'familia-actual',
      ]);
    });
  });

  describe('aviso de inicio de sesión', () => {
    const datos = { ip: '::ffff:190.12.4.8', agente: CHROME_WINDOWS };

    it('desde una IP nueva encola el aviso con el dispositivo descrito', async () => {
      bd.uno
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ nombre: 'Colegio San José' });
      await servicio.avisarSiIpNueva(usuario(), 'familia-nueva', datos);
      expect(argumentos(bd.uno)[1]).toEqual([
        usuario().id,
        ['190.12.4.8', '::ffff:190.12.4.8'],
        'familia-nueva',
      ]);
      expect(cola.encolarAvisoInicioSesion).toHaveBeenCalledWith(
        expect.objectContaining({
          destinatario: 'ana@colegio.test',
          /* La marca vigente se lee al enviar con este id. */
          institucionId: usuario().institucionId,
          nombreInstitucion: 'Colegio San José',
          dispositivo: 'Windows · Chrome',
          ip: '190.12.4.8',
        }),
      );
    });

    it('desde una IP conocida no avisa', async () => {
      bd.uno.mockResolvedValueOnce({ si: 1 });
      await servicio.avisarSiIpNueva(usuario(), 'familia-nueva', datos);
      expect(cola.encolarAvisoInicioSesion).not.toHaveBeenCalled();
    });

    it('con los avisos apagados ni siquiera consulta', async () => {
      await servicio.avisarSiIpNueva(
        Object.assign(usuario(), { avisosInicioSesion: false }),
        'familia-nueva',
        datos,
      );
      expect(bd.uno).not.toHaveBeenCalled();
    });

    it('una cola caída no impide entrar', async () => {
      bd.uno.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
      cola.encolarAvisoInicioSesion.mockRejectedValue(new Error('Redis'));
      await expect(
        servicio.avisarSiIpNueva(usuario(), 'familia-nueva', datos),
      ).resolves.toBeUndefined();
    });
  });
});
