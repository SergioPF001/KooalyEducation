import { z } from 'zod';

/**
 * Esquema del entorno.
 *
 * Se valida al arrancar y el proceso no levanta si algo falta. Es deliberado:
 * es mucho mejor no arrancar que descubrir a las tres de la tarde que el
 * secreto del token venía vacío y llevamos horas firmando con `undefined`.
 */

const puerto = z.coerce.number().int().min(1).max(65535);

/**
 * Booleano de variable de entorno.
 *
 * No se usa `z.coerce.boolean()`: eso aplica `Boolean(valor)`, y del entorno
 * todo llega como cadena, de modo que `"false"` —que no es vacía— daría
 * `true`. Aquí se leen las palabras, que es lo que escribe quien edita el
 * archivo, y cualquier otra cosa es un error de configuración, no un `false`
 * silencioso.
 */
const booleano = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((valor) => valor === true || valor === 'true' || valor === '1');

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: puerto.default(3000),
    /**
     * En qué interfaz escucha. Sin valor: en producción solo `127.0.0.1` —al
     * backend le habla nginx, desde el mismo servidor— y en desarrollo todas,
     * que es como entra la app móvil desde un teléfono en el Wi-Fi.
     */
    API_HOST: z.string().min(1).optional(),

    /** Orígenes de los cuatro portales, separados por coma. */
    CORS_ORIGINS: z
      .string()
      .min(1)
      .default(
        'http://localhost,http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5176',
      ),

    // ── PostgreSQL ────────────────────────────────────────────
    DB_HOST: z.string().min(1),
    DB_PORT: puerto.default(5432),
    DB_USER: z.string().min(1),
    DB_PASSWORD: z.string(),
    DB_NAME: z.string().min(1),
    /**
     * Dueño de las tablas, solo para migraciones y semillas (`data-source.ts`).
     * La aplicación se conecta con DB_USER, un rol sin superusuario que no
     * puede saltarse RLS ni tocar el esquema: si alguna vez se colara una
     * inyección SQL, no tendría la base entera. Sin estas dos, la CLI usa DB_USER.
     */
    DB_MIGRACION_USER: z.string().min(1).optional(),
    DB_MIGRACION_PASSWORD: z.string().optional(),
    /** Tamaño del pool por instancia; con PgBouncer delante, se queda corto a propósito. */
    DB_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(20),
    DB_SSL: booleano.default(false),
    /** Registra cada consulta. Solo en desarrollo: en producción inunda. */
    DB_LOGGING: booleano.default(false),

    // ── Redis ─────────────────────────────────────────────────
    REDIS_HOST: z.string().min(1),
    REDIS_PORT: puerto.default(6379),
    REDIS_PASSWORD: z.string().optional(),
    /** Prefijo de todas las claves; permite compartir instancia entre entornos. */
    REDIS_PREFIJO: z.string().default('kooaly'),
    /** Base de datos lógica; las colas usan la siguiente para no mezclarse. */
    REDIS_DB: z.coerce.number().int().min(0).max(15).default(0),
    /**
     * Monta las colas de trabajo.
     *
     * Se puede apagar porque BullMQ exige Redis 5 o superior, y el port de
     * Redis para Windows se quedó en la 3.0.504: sin esto, la aplicación
     * arranca igual pero repite el error de versión cada pocos segundos hasta
     * dejar el registro inservible. En un despliegue real va en true.
     */
    COLAS_ACTIVAS: booleano.default(true),

    // ── Autenticación ─────────────────────────────────────────
    JWT_SECRETO: z
      .string()
      .min(32, 'El secreto del token debe tener al menos 32 caracteres'),
    /** Vida del token de acceso, en segundos. Corta: los permisos viajan dentro. */
    JWT_EXPIRA_SEGUNDOS: z.coerce.number().int().min(60).max(3600).default(900),
    REFRESH_EXPIRA_DIAS: z.coerce.number().int().min(1).default(30),
    /** Cinco errores en la ventana bloquean esa cuenta solo desde esa IP. */
    LOGIN_INTENTOS_MAXIMOS: z.coerce.number().int().min(1).max(5).default(5),
    /** Errores de una IP contra cualquier cuenta antes de frenar la IP entera.
     * Alto a propósito: todo un colegio sale a internet con la misma. */
    LOGIN_INTENTOS_IP: z.coerce.number().int().min(20).max(1000).default(100),
    LOGIN_VENTANA_SEGUNDOS: z.coerce
      .number()
      .int()
      .min(60)
      .max(86_400)
      .default(900),
    LOGIN_BLOQUEO_SEGUNDOS: z.coerce
      .number()
      .int()
      .min(60)
      .max(86_400)
      .default(900),
    /**
     * Prueba de trabajo contra bots en el acceso y la recuperación
     * (`DesafioHumanoService`). Apagarla solo tiene sentido para depurar.
     */
    BOTS_DESAFIO_ACTIVO: booleano.default(true),
    /**
     * Cuántos números puede tener que probar el cliente. 50 000 son ~0,3 s en
     * un navegador y menos de un segundo en un teléfono de gama baja.
     */
    BOTS_DESAFIO_DIFICULTAD: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(1_000_000)
      .default(50_000),

    // ── Correo transaccional y OTP ────────────────────────────
    /**
     * Interruptor operativo para pausar el proveedor sin borrar sus secretos.
     * Mientras está apagado, el inicio de sesión no solicita MFA por correo.
     */
    RESEND_ACTIVO: booleano.default(false),
    /** Excepción explícita SOLO para desarrollo sin un proveedor de correo. */
    MFA_PERMITIR_SIN_CORREO_LOCAL: booleano.default(false),
    /**
     * Clave privada de Resend. Se deja opcional fuera de producción para que
     * una instalación local pueda arrancar sin simular un proveedor de correo;
     * en producción se exige más abajo.
     */
    RESEND_API_KEY: z
      .string()
      .regex(/^re_/, 'La clave de Resend debe empezar por re_')
      .optional(),
    /** La dirección debe pertenecer a un dominio verificado en Resend. */
    RESEND_FROM_EMAIL: z.string().email().default('onboarding@resend.dev'),
    RESEND_FROM_NAME: z.string().trim().min(1).max(80).default('Kooaly'),
    RESEND_REPLY_TO_EMAIL: z.string().email().optional(),
    /**
     * Secreto independiente para la huella de los códigos. Si se omite, el
     * servicio deriva la clave de JWT_SECRETO con un dominio HMAC distinto;
     * desplegar uno propio sigue siendo recomendable para aislar credenciales.
     */
    OTP_SECRETO: z.string().min(32).optional(),
    /**
     * Clave con que se cifran en la base los secretos que el colegio carga
     * desde el panel —las llaves de la pasarela de pagos—. Si se omite se
     * deriva de JWT_SECRETO; conviene una propia, porque rotar el secreto del
     * token dejaría ilegibles las llaves guardadas.
     */
    SECRETOS_CLAVE: z.string().min(32).optional(),
    OTP_EXPIRA_SEGUNDOS: z.coerce.number().int().min(60).max(300).default(300),
    OTP_INTENTOS_MAXIMOS: z.coerce.number().int().min(1).max(5).default(5),
    OTP_REENVIO_SEGUNDOS: z.coerce.number().int().min(30).max(600).default(60),
    /** Límite anti-bombardeo por cuenta y propósito. */
    OTP_MAX_SOLICITUDES_HORA: z.coerce.number().int().min(1).max(10).default(3),
    /** Cuota independiente para redes compartidas; mantiene el límite por cuenta. */
    OTP_MAX_SOLICITUDES_IP_HORA: z.coerce
      .number()
      .int()
      .min(1)
      .max(500)
      .default(30),

    // ── Almacenamiento de archivos ────────────────────────────
    /**
     * Qué adaptador monta el almacén.
     *
     * `local` escribe en una carpeta y es lo que hay hoy; sirve en desarrollo y
     * en una instalación de un solo servidor, pero no con varias instancias
     * detrás de un balanceador, porque cada una vería su propio disco. Cuando
     * llegue el proveedor de objetos esto pasa a `s3` y no cambia nada más.
     */
    ALMACEN_DRIVER: z.enum(['local', 's3']).default('local'),
    /** Carpeta raíz del adaptador local. Relativa a donde arranca el proceso. */
    ARCHIVOS_RAIZ: z.string().default('./almacen'),
    /**
     * Imágenes de perfil, logo y anuncios: límite duro de cinco MiB; el
     * despliegue puede reducirlo, nunca ampliarlo.
     */
    ARCHIVOS_BYTES_MAXIMOS: z.coerce
      .number()
      .int()
      .min(1024)
      .max(5 * 1024 * 1024)
      .default(5 * 1024 * 1024),
    /**
     * Archivos de trabajo —tareas, evaluaciones, material, mensajes—: límite
     * duro de 50 MiB; el despliegue puede reducirlo, nunca ampliarlo.
     */
    ARCHIVOS_TRABAJO_BYTES_MAXIMOS: z.coerce
      .number()
      .int()
      .min(1024)
      .max(50 * 1024 * 1024)
      .default(50 * 1024 * 1024),

    S3_ENDPOINT: z.string().url().optional(),
    S3_BUCKET: z.string().default('kooaly'),
    S3_REGION: z.string().default('us-east-1'),
    S3_ACCESS_KEY: z.string().optional(),
    S3_SECRET_KEY: z.string().optional(),
    /** Vida de la URL firmada. Corta a propósito: se reutiliza vía caché. */
    S3_URL_FIRMADA_SEGUNDOS: z.coerce.number().int().min(60).default(900),

    // ── Google Calendar / Meet ───────────────────────────────
    /**
     * Credenciales OAuth2 de la cuenta de Google que organiza las clases en
     * vivo: el evento se crea en su calendario y Meet le genera el enlace.
     * Por ahora una cuenta @gmail de prueba; con Workspace será una cuenta
     * institucional. Sin las tres, «Crear clase» responde que no está
     * configurado en vez de impedir que arranque el backend. El refresh
     * token se obtiene con `npm run google:token`.
     */
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    GOOGLE_REFRESH_TOKEN: z.string().min(1).optional(),
    /** En qué calendario de esa cuenta se crean los eventos. */
    GOOGLE_CALENDAR_ID: z.string().min(1).default('primary'),
    /**
     * Cuenta de servicio de Kooaly para el Google Workspace de cada colegio
     * (delegación de todo el dominio). El administrador del colegio autoriza
     * su ID de cliente en la consola de Google; desde ahí la clase se crea en
     * el calendario del docente, que queda como anfitrión, con la licencia
     * del colegio. Sin ellas, todas las clases usan la cuenta de arriba.
     *
     *  · `GOOGLE_SA_EMAIL`: el correo de la cuenta de servicio.
     *  · `GOOGLE_SA_CLAVE_PRIVADA`: su clave privada (`private_key` del JSON),
     *    en una línea con los saltos escritos como `\n`.
     *  · `GOOGLE_SA_CLIENT_ID`: su ID de cliente numérico, el que se le
     *    muestra al colegio para pegar en su consola.
     */
    GOOGLE_SA_EMAIL: z.string().email().optional(),
    GOOGLE_SA_CLAVE_PRIVADA: z.string().min(1).optional(),
    GOOGLE_SA_CLIENT_ID: z
      .string()
      .regex(
        /^\d{10,30}$/,
        'Tiene que ser el ID de cliente numérico de la cuenta de servicio',
      )
      .optional(),

    // ── Nexa (asistente con Gemini) ───────────────────────────
    /**
     * La clave de la API de Gemini (Google AI Studio). Opcional: sin ella
     * Nexa responde que no está configurada, en vez de impedir que arranque
     * el backend.
     */
    GEMINI_API_KEY: z.string().min(1).optional(),
    /** El modelo que responde: uno Flash-Lite entra en el nivel gratuito. */
    NEXA_MODELO: z.string().min(1).default('gemini-3.5-flash-lite'),
    /**
     * Los que se prueban, en orden, si el principal está ocupado, tarda o ya
     * no existe. Separados por comas.
     */
    NEXA_MODELOS_RESPALDO: z
      .string()
      .default('gemini-3.1-flash-lite,gemini-3.5-flash')
      .transform((lista) =>
        lista
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean),
      ),
    /**
     * Cuántas preguntas puede hacer cada cuenta por hora. El nivel gratuito
     * de Gemini tiene un cupo diario para todo el colegio: esto evita que una
     * sola cuenta lo agote.
     */
    NEXA_PREGUNTAS_POR_HORA: z.coerce
      .number()
      .int()
      .min(1)
      .max(500)
      .default(30),

    // ── Operación ─────────────────────────────────────────────
    /** Cada cuánto barre la bandeja de salida el despachador. */
    OUTBOX_INTERVALO_MS: z.coerce.number().int().min(200).default(2000),
    /** Cuántos eventos toma por barrido cada instancia. */
    OUTBOX_LOTE: z.coerce.number().int().min(1).max(500).default(50),
    /** Intentos antes de dar el evento por fallido y dejar de reintentarlo. */
    OUTBOX_INTENTOS_MAX: z.coerce.number().int().min(1).default(10),

    THROTTLE_TTL_MS: z.coerce.number().int().min(1000).default(60_000),
    /** Por IP y por ventana: escrituras y todo lo que no sea una lectura. */
    THROTTLE_LIMITE: z.coerce.number().int().min(1).default(300),
    /**
     * Por IP y por ventana, solo lecturas (GET). Mucho más holgado: abrir una
     * pantalla del panel dispara decenas de consultas, y el tiempo real las
     * repite cuando algo cambia. Un límite pensado para escrituras las cortaba.
     */
    THROTTLE_LECTURAS_LIMITE: z.coerce.number().int().min(60).default(3_000),
    /** Límite adicional por cuenta autenticada, para escrituras. */
    THROTTLE_USUARIO_LIMITE: z.coerce
      .number()
      .int()
      .min(10)
      .max(2_000)
      .default(120),
  })
  .superRefine((entorno, contexto) => {
    for (const origen of entorno.CORS_ORIGINS.split(',').map((o) => o.trim())) {
      try {
        const url = new URL(origen);
        if (
          !['http:', 'https:'].includes(url.protocol) ||
          url.origin !== origen ||
          url.username ||
          url.password ||
          (entorno.NODE_ENV === 'production' && url.protocol !== 'https:')
        )
          throw new Error('origen');
      } catch {
        contexto.addIssue({
          code: 'custom',
          path: ['CORS_ORIGINS'],
          message:
            'Usa orígenes exactos sin rutas ni comodines, y HTTPS en producción',
        });
      }
    }
    /* Abierta al exterior, la API se salta nginx: sin HTTPS, sin sus límites y
       con el puerto a la vista de cualquier escáner. Mejor no arrancar. */
    if (
      entorno.NODE_ENV === 'production' &&
      entorno.API_HOST &&
      !['127.0.0.1', '::1', 'localhost'].includes(entorno.API_HOST)
    ) {
      contexto.addIssue({
        code: 'custom',
        path: ['API_HOST'],
        message:
          'En producción la API solo escucha en el propio servidor (127.0.0.1); publícala con nginx',
      });
    }
    if (
      entorno.NODE_ENV === 'production' &&
      entorno.MFA_PERMITIR_SIN_CORREO_LOCAL
    ) {
      contexto.addIssue({
        code: 'custom',
        path: ['MFA_PERMITIR_SIN_CORREO_LOCAL'],
        message: 'La excepción de MFA no está permitida en producción',
      });
    }
    if (
      entorno.NODE_ENV === 'production' &&
      entorno.RESEND_ACTIVO &&
      !entorno.RESEND_API_KEY
    ) {
      contexto.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['RESEND_API_KEY'],
        message: 'RESEND_API_KEY es obligatoria en producción',
      });
    }
    if (entorno.NODE_ENV === 'production' && !entorno.BOTS_DESAFIO_ACTIVO) {
      contexto.addIssue({
        code: 'custom',
        path: ['BOTS_DESAFIO_ACTIVO'],
        message: 'La protección contra bots no se apaga en producción',
      });
    }
    if (entorno.NODE_ENV === 'production') {
      /* Cada secreto con su clave: si uno se filtra o hay que rotarlo, los
         demás siguen valiendo. Derivarlos todos del JWT ataba la rotación del
         token a dejar ilegibles las llaves de la pasarela. */
      for (const nombre of ['OTP_SECRETO', 'SECRETOS_CLAVE'] as const) {
        if (!entorno[nombre] || entorno[nombre] === entorno.JWT_SECRETO) {
          contexto.addIssue({
            code: 'custom',
            path: [nombre],
            message: `${nombre} es obligatoria en producción y distinta de JWT_SECRETO`,
          });
        }
      }
      if (entorno.DB_USER === 'postgres') {
        contexto.addIssue({
          code: 'custom',
          path: ['DB_USER'],
          message:
            'La aplicación no puede conectarse como superusuario: usa el rol de `npm run db:rol-app`',
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Valida y devuelve el entorno. Si falla, corta el arranque con la lista
 * completa de lo que falta, no con el primer fallo.
 */
export function validarEnv(crudo: Record<string, unknown>): Env {
  const resultado = envSchema.safeParse(crudo);

  if (!resultado.success) {
    const problemas = resultado.error.issues
      .map((i) => `  · ${i.path.join('.') || '(raíz)'}: ${i.message}`)
      .join('\n');
    throw new Error(`Configuración inválida:\n${problemas}`);
  }

  return resultado.data;
}
