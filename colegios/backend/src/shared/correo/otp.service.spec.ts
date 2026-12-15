import type Redis from 'ioredis';
import type { AppConfig } from '../config/config.module';
import type {
  CorreoTransaccionalService,
  EnvioOtp,
} from './correo-transaccional.service';
import type { CorreoOtpColaService } from './correo-otp-cola.service';
import type { BaseDeDatos } from '../database/base-de-datos';
import { OtpService } from './otp.service';

class RedisFalso {
  readonly valores = new Map<string, string>();
  readonly ttls = new Map<string, number>();

  set(
    clave: string,
    valor: string,
    _modo: string,
    _ttl: number,
    nx?: string,
  ): Promise<'OK' | null> {
    if (nx === 'NX' && this.valores.has(clave)) return Promise.resolve(null);
    this.valores.set(clave, valor);
    this.ttls.set(clave, _ttl);
    return Promise.resolve('OK');
  }

  del(clave: string): Promise<number> {
    return Promise.resolve(this.valores.delete(clave) ? 1 : 0);
  }

  incr(clave: string): Promise<number> {
    const siguiente = Number(this.valores.get(clave) ?? '0') + 1;
    this.valores.set(clave, String(siguiente));
    return Promise.resolve(siguiente);
  }

  async eval(
    script: string,
    _claves: number,
    clave: string,
    ...argumentos: string[]
  ): Promise<number | string | null> {
    if (script.includes('local total =')) {
      return this.incr(clave);
    }
    if (script.includes('local valor =')) {
      const valor = this.valores.get(clave) ?? null;
      this.valores.delete(clave);
      return valor;
    }
    const [hash, limite] = argumentos;
    const crudo = this.valores.get(clave);
    if (!crudo) return 0;
    const otp = JSON.parse(crudo) as { hash: string; intentos: number };
    if (otp.hash === hash) {
      this.valores.delete(clave);
      return 1;
    }
    otp.intentos += 1;
    if (otp.intentos >= Number(limite)) {
      this.valores.delete(clave);
      return 2;
    }
    this.valores.set(clave, JSON.stringify(otp));
    return 0;
  }
}

describe('OtpService', () => {
  const enviados: EnvioOtp[] = [];
  const correo = {
    enviarOtp: jest.fn((datos: EnvioOtp) => {
      enviados.push(datos);
      return Promise.resolve();
    }),
  } as unknown as CorreoTransaccionalService;
  const cola = {
    encolar: jest.fn((datos: EnvioOtp) => {
      enviados.push(datos);
      return Promise.resolve();
    }),
  } as unknown as CorreoOtpColaService;
  const config = {
    get: jest.fn((clave: string) => {
      const valores: Record<string, string | number | undefined> = {
        OTP_REENVIO_SEGUNDOS: 60,
        OTP_EXPIRA_SEGUNDOS: 600,
        OTP_INTENTOS_MAXIMOS: 5,
        OTP_MAX_SOLICITUDES_HORA: 3,
        OTP_MAX_SOLICITUDES_IP_HORA: 30,
        OTP_SECRETO: 'un-secreto-independiente-de-otp-con-32-caracteres',
        JWT_SECRETO: 'un-secreto-jwt-tambien-de-mas-de-32-caracteres',
      };
      return valores[clave];
    }),
  } as unknown as AppConfig;
  const bd = {
    uno: jest.fn(() => Promise.resolve(null)),
  } as unknown as BaseDeDatos;

  beforeEach(() => {
    enviados.length = 0;
    jest.clearAllMocks();
  });

  it('consume el código correcto y no permite reutilizarlo', async () => {
    const redis = new RedisFalso();
    const servicio = new OtpService(
      redis as unknown as Redis,
      config,
      correo,
      cola,
      bd,
    );

    await servicio.emitir({
      destinatario: 'docente@colegio.edu.pe',
      nombre: 'Ana',
      proposito: 'confirmar-notas',
      sujeto: 'usuario-123',
    });

    expect(enviados).toHaveLength(1);
    const codigo = enviados[0]?.codigo;
    expect(codigo).toMatch(/^\d{6}$/);
    expect(enviados[0]?.expiraEnSegundos).toBe(300);
    const claveCodigo = [...redis.valores].find(([, valor]) =>
      valor.includes('"hash"'),
    )?.[0];
    expect(redis.ttls.get(claveCodigo ?? '')).toBe(300);

    await expect(
      servicio.verificar('confirmar-notas', 'usuario-123', codigo ?? ''),
    ).resolves.toBeUndefined();
    await expect(
      servicio.verificar('confirmar-notas', 'usuario-123', codigo ?? ''),
    ).rejects.toThrow('inválido o ya venció');
  });

  it('un código ya usado no obliga a esperar para pedir el siguiente; uno pendiente sí', async () => {
    const servicio = new OtpService(
      new RedisFalso() as unknown as Redis,
      config,
      correo,
      cola,
      bd,
    );
    const solicitud = {
      destinatario: 'alumno@colegio.edu.pe',
      nombre: 'Ana',
      proposito: 'iniciar-sesion-mfa' as const,
      sujeto: 'usuario-789',
    };

    await servicio.emitir(solicitud);
    await expect(servicio.emitir(solicitud)).rejects.toThrow(
      'Espera un momento',
    );
    await servicio.verificar(
      'iniciar-sesion-mfa',
      'usuario-789',
      enviados[0]?.codigo ?? '',
    );

    await expect(servicio.emitir(solicitud)).resolves.toBeUndefined();
    expect(enviados).toHaveLength(2);
  });

  it('elimina el OTP al quinto intento incorrecto', async () => {
    const redis = new RedisFalso();
    const servicio = new OtpService(
      redis as unknown as Redis,
      config,
      correo,
      cola,
      bd,
    );
    await servicio.emitir({
      destinatario: 'docente@colegio.edu.pe',
      nombre: 'Ana',
      proposito: 'confirmar-notas',
      sujeto: 'usuario-456',
    });
    const incorrecto = enviados[0]?.codigo === '000000' ? '000001' : '000000';

    for (let intento = 1; intento <= 5; intento += 1) {
      await expect(
        servicio.verificar('confirmar-notas', 'usuario-456', incorrecto),
      ).rejects.toThrow(intento === 5 ? 'incorrecto' : 'inválido o ya venció');
    }
  });

  it('canjea un OTP de recuperación por una autorización que solo se usa una vez', async () => {
    const redis = new RedisFalso();
    const servicio = new OtpService(
      redis as unknown as Redis,
      config,
      correo,
      cola,
      bd,
    );
    await servicio.emitir({
      destinatario: 'familia@colegio.edu.pe',
      nombre: 'Lucía',
      proposito: 'restablecer-contrasena',
      sujeto: 'usuario-recuperacion',
    });

    const autorizacion = await servicio.autorizarRestablecimientoContrasena(
      'usuario-recuperacion',
      enviados[0]?.codigo ?? '',
    );

    await expect(
      servicio.consumirAutorizacionRestablecimiento(autorizacion),
    ).resolves.toBe('usuario-recuperacion');
    await expect(
      servicio.consumirAutorizacionRestablecimiento(autorizacion),
    ).rejects.toThrow('venció');
  });

  it('varias cuentas en una IP conservan cada una su cuota de tres solicitudes', async () => {
    const redis = new RedisFalso();
    const servicio = new OtpService(
      redis as unknown as Redis,
      config,
      correo,
      cola,
      bd,
    );
    for (let ronda = 0; ronda < 3; ronda++) {
      // Transcurrió el enfriamiento entre rondas, pero no la ventana horaria.
      for (const clave of redis.valores.keys()) {
        if (clave.endsWith(':reenvio')) redis.valores.delete(clave);
      }
      for (const sujeto of ['alumno-a', 'alumno-b', 'alumno-c', 'alumno-d']) {
        await expect(
          servicio.emitir({
            destinatario: `${sujeto}@colegio.test`,
            nombre: sujeto,
            sujeto,
            proposito: 'iniciar-sesion-mfa',
            ip: '192.0.2.1',
          }),
        ).resolves.toBeUndefined();
      }
    }
    expect(enviados).toHaveLength(12);
    await expect(
      servicio.emitir({
        destinatario: 'alumno-a@colegio.test',
        nombre: 'Alumno A',
        sujeto: 'alumno-a',
        proposito: 'iniciar-sesion-mfa',
        ip: '192.0.2.1',
      }),
    ).rejects.toThrow('límite de solicitudes');
    await expect(
      servicio.emitir({
        destinatario: 'alumno-e@colegio.test',
        nombre: 'Alumno E',
        sujeto: 'alumno-e',
        proposito: 'iniciar-sesion-mfa',
        ip: '192.0.2.1',
      }),
    ).resolves.toBeUndefined();
    expect(enviados).toHaveLength(13);
  });

  it('bloquea la solicitud 31 de una IP sin bloquear otra red', async () => {
    const redis = new RedisFalso();
    const servicio = new OtpService(
      redis as unknown as Redis,
      config,
      correo,
      cola,
      bd,
    );
    for (let i = 0; i < 30; i++) {
      await servicio.emitir({
        destinatario: `alumno${i}@colegio.test`,
        nombre: 'Alumno',
        sujeto: `alumno-${i}`,
        proposito: 'iniciar-sesion-mfa',
        ip: '192.0.2.1',
      });
    }
    const siguiente = {
      destinatario: 'siguiente@colegio.test',
      nombre: 'Siguiente',
      sujeto: 'alumno-siguiente',
      proposito: 'iniciar-sesion-mfa' as const,
    };
    await expect(
      servicio.emitir({ ...siguiente, ip: '192.0.2.1' }),
    ).rejects.toThrow('límite de solicitudes');
    expect(enviados).toHaveLength(30);
    await expect(
      servicio.emitir({ ...siguiente, ip: '192.0.2.2' }),
    ).resolves.toBeUndefined();
    expect(enviados).toHaveLength(31);
  });
});
