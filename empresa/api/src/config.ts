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

/** Izipay nombra así sus contraseñas REST: `testpassword_…` y `prodpassword_…`. */
const esDePrueba = (contrasena: string) => contrasena.startsWith('testpassword_');

const lista = (texto: string | undefined) =>
  (texto ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

export const esquema = z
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
    /**
     * Dueño de las tablas, solo para migrar. `DB_USER` es otro rol, sin más
     * permiso que leer y escribir filas, y con RLS. En desarrollo puede faltar.
     */
    DB_DUENO_USUARIO: z.string().min(1).optional(),
    DB_DUENO_CONTRASENA: z.string().min(1).optional(),

    /** Cifra los tokens de las tarjetas guardadas. Cambiarla los deja ilegibles. */
    CIFRADO_CLAVE: z.string().min(32).optional(),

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
    /**
     * Con claves de TEST en producción, las únicas cuentas que ven el formulario
     * (correos separados por coma). Las tarjetas de prueba son públicas: sin esto,
     * cualquier cliente daría su suscripción por pagada sin pagar.
     */
    IZIPAY_CUENTAS_PRUEBA: z.string().optional(),
    /**
     * `true` cuando Izipay active en la tienda el pago con token. Sin ese permiso
     * deja guardar la tarjeta pero rechaza cobrarla (PSP_610), así que no se ofrece.
     */
    IZIPAY_TARJETAS_GUARDADAS: booleano.default(false),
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
    if (c.NODE_ENV === 'production') {
      for (const clave of ['DB_DUENO_USUARIO', 'DB_DUENO_CONTRASENA', 'CIFRADO_CLAVE'] as const) {
        if (!c[clave]) ctx.addIssue({ code: 'custom', path: [clave], message: 'Obligatoria en producción' });
      }
      if (c.DB_DUENO_USUARIO === c.DB_USER) {
        ctx.addIssue({
          code: 'custom',
          path: ['DB_USER'],
          message: 'La API no puede entrar a la base como dueña de las tablas',
        });
      }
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
      /* Las claves de TEST y las de producción se ven parecidas en el Back Office:
         mezcladas, el formulario abre pero ningún pago se confirma. */
      if (c.IZIPAY_CONTRASENA && c.IZIPAY_CLAVE_PUBLICA) {
        if (esDePrueba(c.IZIPAY_CONTRASENA) !== c.IZIPAY_CLAVE_PUBLICA.includes(':testpublickey_')) {
          ctx.addIssue({
            code: 'custom',
            path: ['IZIPAY_CLAVE_PUBLICA'],
            message: 'La contraseña y la clave pública son de modos distintos (TEST y PRODUCCIÓN)',
          });
        }
        if (c.IZIPAY_USUARIO && !c.IZIPAY_CLAVE_PUBLICA.startsWith(`${c.IZIPAY_USUARIO}:`)) {
          ctx.addIssue({
            code: 'custom',
            path: ['IZIPAY_CLAVE_PUBLICA'],
            message: 'La clave pública no es de la tienda IZIPAY_USUARIO',
          });
        }
      }
    }
  });

export type Config = z.infer<typeof esquema> & {
  esProduccion: boolean;
  origenes: string[];
  /** Las claves cargadas son las de TEST: las tarjetas de prueba pagan y no se cobra nada. */
  izipayEnPrueba: boolean;
  claveCifrado: string;
  cuentasPrueba: string[];
  /** Los clientes pueden guardar su tarjeta y pagar con ella. */
  tarjetasGuardadas: boolean;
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
    origenes: lista(c.ORIGENES_PERMITIDOS ?? c.URL_WEB).map((o) => o.replace(/\/$/, '')),
    claveCifrado: c.CIFRADO_CLAVE ?? 'solo-para-desarrollo-sin-datos-reales',
    izipayEnPrueba: c.PAGOS_MODO === 'izipay' && esDePrueba(c.IZIPAY_CONTRASENA ?? ''),
    cuentasPrueba: lista(c.IZIPAY_CUENTAS_PRUEBA).map((x) => x.toLowerCase()),
    tarjetasGuardadas:
      c.PAGOS_MODO === 'simulado' || (c.PAGOS_MODO === 'izipay' && c.IZIPAY_TARJETAS_GUARDADAS),
  };
  return cache;
}

export const CONFIG = Symbol('CONFIG');
