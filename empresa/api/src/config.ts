import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

/**
 * Configuración de la API de la empresa.
 *
 * Es un servicio aparte del backend de los colegios: su propia base de datos,
 * su propio puerto y su propio `.env`. Nada de aquí viaja al VPS de un colegio.
 */
const booleano = z.enum(['true', 'false']).transform((v) => v === 'true');

const esquema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PUERTO: z.coerce.number().int().positive().default(3100),
    /** En qué interfaz escucha. Sin valor: solo `127.0.0.1` en producción, todas en desarrollo. */
    API_HOST: z.string().min(1).optional(),
    /**
     * `true` solo dentro de un contenedor. Ahí la API escucha en todas las
     * interfaces —si no, Docker no podría publicarla— y nginx le llega por la red
     * privada de Docker. Quien la protege es el `127.0.0.1:` del puerto publicado.
     */
    EN_CONTENEDOR: booleano.default(false),
    /** Dónde vive el panel web: se usa en los enlaces de los correos. */
    URL_WEB: z.url().default('http://localhost:5178'),
    /** Raíz pública de esta API: con ella se calcula la URL de la IPN de Izipay. */
    URL_API_PUBLICA: z.url().default('http://localhost:3100'),
    /** Orígenes que pueden hacer peticiones con cookie (separados por coma). */
    ORIGENES_PERMITIDOS: z.string().optional(),

    DB_HOST: z.string().default('localhost'),
    DB_PORT: z.coerce.number().int().positive().default(5432),
    DB_USER: z.string().min(1),
    DB_PASSWORD: z.string().min(1),
    DB_NAME: z.string().default('kooaly_empresa'),
    DB_SSL: booleano.default(false),

    SESION_DIAS: z.coerce.number().int().min(1).max(60).default(7),

    RESEND_API_KEY: z.string().optional(),
    CORREO_REMITENTE: z.string().default('Kooaly <soporte@kooalyedu.com>'),
    CORREO_RESPONDER_A: z.string().optional(),
    /** Buzón del equipo que recibe avisos de solicitudes y tickets nuevos. */
    CORREO_EQUIPO: z.string().optional(),

    /** Quién emite los comprobantes de pago (aparece en los PDF). */
    EMPRESA_RAZON_SOCIAL: z.string().default('Kooaly Educación'),
    EMPRESA_RUC: z.string().optional(),
    EMPRESA_DIRECCION: z.string().optional(),
    EMPRESA_CORREO: z.string().default('soporte@kooalyedu.com'),

    /** ID de cliente OAuth de Google (tipo «Aplicación web»). Sin él no se ofrece «Continuar con Google». */
    GOOGLE_CLIENT_ID: z.string().optional(),

    /**
     * `izipay` cobra de verdad. `inactivo` es producción sin credenciales todavía:
     * no se cobra en línea y el cliente paga por transferencia. `simulado` solo
     * existe para desarrollo: un botón confirma el pago sin cobrar.
     */
    PAGOS_MODO: z.enum(['izipay', 'inactivo', 'simulado']).default('simulado'),
    IZIPAY_USUARIO: z.string().optional(),
    IZIPAY_CONTRASENA: z.string().optional(),
    IZIPAY_CLAVE_PUBLICA: z.string().optional(),
    IZIPAY_CLAVE_HMAC: z.string().optional(),
  })
  .superRefine((c, ctx) => {
    if (
      c.NODE_ENV === 'production' &&
      !c.EN_CONTENEDOR &&
      c.API_HOST &&
      !['127.0.0.1', '::1', 'localhost'].includes(c.API_HOST)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['API_HOST'],
        message: 'En producción la API solo escucha en el propio servidor (127.0.0.1); publícala con nginx',
      });
    }
    if (c.NODE_ENV === 'production' && c.PAGOS_MODO === 'simulado') {
      ctx.addIssue({
        code: 'custom',
        path: ['PAGOS_MODO'],
        message: 'En producción los pagos van por Izipay (o `inactivo` mientras no haya credenciales)',
      });
    }
    if (c.PAGOS_MODO === 'izipay') {
      for (const clave of [
        'IZIPAY_USUARIO',
        'IZIPAY_CONTRASENA',
        'IZIPAY_CLAVE_PUBLICA',
        'IZIPAY_CLAVE_HMAC',
      ] as const) {
        if (!c[clave]) {
          ctx.addIssue({
            code: 'custom',
            path: [clave],
            message: 'Obligatoria con PAGOS_MODO=izipay',
          });
        }
      }
    }
  });

export type Config = z.infer<typeof esquema> & {
  esProduccion: boolean;
  origenes: string[];
};

let cache: Config | null = null;

/** Lee `.env` de la carpeta de la API (si existe) y valida todo una sola vez. */
export function leerConfig(): Config {
  if (cache) return cache;
  const archivo = resolve(process.cwd(), '.env');
  if (existsSync(archivo)) process.loadEnvFile(archivo);
  const resultado = esquema.safeParse(process.env);
  if (!resultado.success) {
    const detalle = resultado.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configuración inválida de empresa-api:\n${detalle}`);
  }
  const c = resultado.data;
  cache = {
    ...c,
    esProduccion: c.NODE_ENV === 'production',
    origenes: (c.ORIGENES_PERMITIDOS ?? c.URL_WEB)
      .split(',')
      .map((o) => o.trim().replace(/\/$/, ''))
      .filter(Boolean),
  };
  return cache;
}

export const CONFIG = Symbol('CONFIG');
