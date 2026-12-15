import { validarEnv } from './env.schema';
const base = {
  DB_HOST: 'localhost',
  DB_USER: 'test',
  DB_PASSWORD: 'test',
  DB_NAME: 'test',
  REDIS_HOST: 'localhost',
  JWT_SECRETO: 'a'.repeat(48),
};
describe('Configuración segura', () => {
  it('limita OTP y archivos por defecto', () => {
    const env = validarEnv(base);
    expect(env.OTP_EXPIRA_SEGUNDOS).toBe(300);
    expect(env.OTP_MAX_SOLICITUDES_HORA).toBe(3);
    expect(env.OTP_MAX_SOLICITUDES_IP_HORA).toBe(30);
    expect(env.ARCHIVOS_BYTES_MAXIMOS).toBe(5 * 1024 * 1024);
    expect(env.ARCHIVOS_TRABAJO_BYTES_MAXIMOS).toBe(50 * 1024 * 1024);
    expect(env.LOGIN_INTENTOS_MAXIMOS).toBe(5);
  });
  it.each([
    { OTP_EXPIRA_SEGUNDOS: 301 },
    { OTP_MAX_SOLICITUDES_HORA: 11 },
    { OTP_MAX_SOLICITUDES_IP_HORA: 0 },
    { OTP_MAX_SOLICITUDES_IP_HORA: 501 },
    { LOGIN_INTENTOS_MAXIMOS: 6 },
    { ARCHIVOS_BYTES_MAXIMOS: 5242881 },
    { ARCHIVOS_TRABAJO_BYTES_MAXIMOS: 52428801 },
    { CORS_ORIGINS: '*' },
    { CORS_ORIGINS: 'https://portal.example/ruta' },
  ])('rechaza configuración insegura %j', (cambios) => {
    expect(() => validarEnv({ ...base, ...cambios })).toThrow(
      'Configuración inválida',
    );
  });
  it('admite cuotas independientes hasta sus topes por cuenta e IP', () => {
    const env = validarEnv({
      ...base,
      OTP_MAX_SOLICITUDES_HORA: 10,
      OTP_MAX_SOLICITUDES_IP_HORA: 500,
    });
    expect(env.OTP_MAX_SOLICITUDES_HORA).toBe(10);
    expect(env.OTP_MAX_SOLICITUDES_IP_HORA).toBe(500);
  });
  const produccion = {
    ...base,
    NODE_ENV: 'production',
    CORS_ORIGINS: 'https://portal.example',
    OTP_SECRETO: 'o'.repeat(48),
    SECRETOS_CLAVE: 's'.repeat(48),
  };
  it.each(['0.0.0.0', '::', '203.0.113.7'])(
    'en producción no deja abrir la API al exterior (%s)',
    (API_HOST) => {
      expect(() => validarEnv({ ...produccion, API_HOST })).toThrow('API_HOST');
      /* En desarrollo sí: la app móvil entra desde un teléfono por el Wi-Fi. */
      expect(validarEnv({ ...base, API_HOST }).API_HOST).toBe(API_HOST);
    },
  );
  it('en producción admite solo el propio servidor', () => {
    expect(validarEnv({ ...produccion, API_HOST: '127.0.0.1' }).API_HOST).toBe(
      '127.0.0.1',
    );
    expect(validarEnv(produccion).API_HOST).toBeUndefined();
  });
  it('no permite HTTP ni excepción MFA en producción', () => {
    expect(() =>
      validarEnv({ ...produccion, CORS_ORIGINS: 'http://portal.example' }),
    ).toThrow();
    expect(() =>
      validarEnv({ ...produccion, MFA_PERMITIR_SIN_CORREO_LOCAL: true }),
    ).toThrow();
    expect(validarEnv(produccion).NODE_ENV).toBe('production');
  });
  it.each([
    { OTP_SECRETO: undefined },
    { SECRETOS_CLAVE: undefined },
    { OTP_SECRETO: 'a'.repeat(48) },
    { SECRETOS_CLAVE: 'a'.repeat(48) },
  ])(
    'en producción cada secreto es propio y distinto del JWT %j',
    (cambios) => {
      expect(() => validarEnv({ ...produccion, ...cambios })).toThrow(
        /OTP_SECRETO|SECRETOS_CLAVE/,
      );
    },
  );
  it('en producción la app no se conecta como superusuario', () => {
    expect(() => validarEnv({ ...produccion, DB_USER: 'postgres' })).toThrow(
      /superusuario/,
    );
  });
  it('fuera de producción los secretos propios siguen siendo opcionales', () => {
    expect(() => validarEnv({ ...base, DB_USER: 'postgres' })).not.toThrow();
  });
});
