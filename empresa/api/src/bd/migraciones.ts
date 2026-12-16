import type { Pool } from 'pg';

/**
 * Migraciones de la base de la empresa, en orden. Una migración aplicada no se
 * edita nunca: un cambio nuevo va en una entrada nueva al final.
 */
export const MIGRACIONES: { id: string; sql: string }[] = [
  {
    id: '001_inicial',
    sql: `
CREATE TABLE usuarios (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email            text NOT NULL UNIQUE CHECK (email = lower(email)),
  nombre           text NOT NULL,
  telefono         text,
  hash_contrasena  text NOT NULL,
  rol              text NOT NULL CHECK (rol IN ('cliente', 'asesor', 'admin')),
  activo           boolean NOT NULL DEFAULT true,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  ultimo_acceso    timestamptz
);

CREATE TABLE sesiones (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  expira_en   timestamptz NOT NULL,
  ip          text,
  agente      text,
  creado_en   timestamptz NOT NULL DEFAULT now(),
  ultimo_uso  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sesiones_usuario ON sesiones (usuario_id);

CREATE TABLE restablecimientos (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  expira_en   timestamptz NOT NULL,
  usado_en    timestamptz,
  creado_en   timestamptz NOT NULL DEFAULT now()
);

-- Lo que el cliente pide contratar: el formulario y su revisión.
CREATE TABLE solicitudes (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id         uuid NOT NULL REFERENCES usuarios(id),
  estado             text NOT NULL DEFAULT 'borrador'
                     CHECK (estado IN ('borrador', 'en_revision', 'observada', 'aprobada', 'rechazada')),
  datos              jsonb NOT NULL DEFAULT '{}'::jsonb,
  nombre_institucion text,
  tipo_institucion   text,
  plan_solicitado    text,
  asesor_id          uuid REFERENCES usuarios(id),
  mensaje_revision   text,
  enviada_en         timestamptz,
  revisada_en        timestamptz,
  creado_en          timestamptz NOT NULL DEFAULT now(),
  actualizado_en     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX solicitudes_cliente ON solicitudes (cliente_id);
CREATE INDEX solicitudes_estado ON solicitudes (estado);

-- El servicio contratado de una institución, desde la aprobación.
CREATE TABLE suscripciones (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitud_id       uuid NOT NULL UNIQUE REFERENCES solicitudes(id),
  cliente_id         uuid NOT NULL REFERENCES usuarios(id),
  nombre_institucion text NOT NULL,
  plan               text NOT NULL CHECK (plan IN ('mensual', 'anual', 'personalizado')),
  ciclo              text NOT NULL CHECK (ciclo IN ('mensual', 'anual')),
  monto              numeric(10, 2) NOT NULL CHECK (monto > 0),
  estado             text NOT NULL DEFAULT 'pendiente_pago'
                     CHECK (estado IN ('pendiente_pago', 'en_implementacion', 'activa', 'vencida', 'suspendida', 'cancelada')),
  implementacion     jsonb NOT NULL DEFAULT '{}'::jsonb,
  dominio            text,
  urls               jsonb NOT NULL DEFAULT '{}'::jsonb,
  inicio             date,
  vence_en           date,
  creado_en          timestamptz NOT NULL DEFAULT now(),
  actualizado_en     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX suscripciones_cliente ON suscripciones (cliente_id);

-- Cada importe que se le pide al cliente: el primer pago y cada renovación.
CREATE TABLE cobros (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  suscripcion_id  uuid NOT NULL REFERENCES suscripciones(id),
  concepto        text NOT NULL,
  periodo_inicio  date,
  periodo_fin     date,
  monto           numeric(10, 2) NOT NULL CHECK (monto > 0),
  vence_en        date NOT NULL,
  estado          text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'pagado', 'anulado')),
  pagado_en       timestamptz,
  metodo          text,
  referencia      text,
  registrado_por  uuid REFERENCES usuarios(id),
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cobros_suscripcion ON cobros (suscripcion_id);
-- Una renovación por periodo: el programador no puede duplicarla aunque corra dos veces.
CREATE UNIQUE INDEX cobros_un_periodo ON cobros (suscripcion_id, periodo_inicio)
  WHERE estado <> 'anulado' AND periodo_inicio IS NOT NULL;

-- Intentos de pago con Izipay. La IPN y el retorno del navegador apuntan aquí.
CREATE TABLE ordenes_pago (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cobro_id        uuid NOT NULL REFERENCES cobros(id),
  orden_id        text NOT NULL UNIQUE,
  monto           numeric(10, 2) NOT NULL,
  estado          text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'pagado', 'rechazado')),
  form_token      text,
  transaccion_id  text,
  respuesta       jsonb,
  solicitado_por  uuid NOT NULL REFERENCES usuarios(id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ordenes_transaccion ON ordenes_pago (transaccion_id) WHERE estado = 'pagado';

CREATE TABLE tickets (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero          integer GENERATED ALWAYS AS IDENTITY (START WITH 1001) UNIQUE,
  cliente_id      uuid NOT NULL REFERENCES usuarios(id),
  suscripcion_id  uuid REFERENCES suscripciones(id),
  asunto          text NOT NULL,
  categoria       text NOT NULL CHECK (categoria IN ('tecnico', 'facturacion', 'implementacion', 'cuenta', 'otro')),
  prioridad       text NOT NULL DEFAULT 'media' CHECK (prioridad IN ('baja', 'media', 'alta')),
  estado          text NOT NULL DEFAULT 'abierto'
                  CHECK (estado IN ('abierto', 'en_progreso', 'esperando_cliente', 'resuelto', 'cerrado')),
  asignado_a      uuid REFERENCES usuarios(id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tickets_cliente ON tickets (cliente_id);

CREATE TABLE mensajes_ticket (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id  uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  autor_id   uuid NOT NULL REFERENCES usuarios(id),
  texto      text NOT NULL,
  creado_en  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mensajes_ticket_ticket ON mensajes_ticket (ticket_id, creado_en);

-- Historia de cada solicitud y suscripción: lo ve el equipo; lo marcado
-- como visible también lo ve el cliente.
CREATE TABLE actividad (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitud_id    uuid REFERENCES solicitudes(id),
  suscripcion_id  uuid REFERENCES suscripciones(id),
  autor_id        uuid REFERENCES usuarios(id),
  tipo            text NOT NULL,
  texto           text NOT NULL,
  visible_cliente boolean NOT NULL DEFAULT false,
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX actividad_solicitud ON actividad (solicitud_id, creado_en);
CREATE INDEX actividad_suscripcion ON actividad (suscripcion_id, creado_en);

CREATE TABLE ajustes (
  clave           text PRIMARY KEY,
  valor           jsonb NOT NULL,
  actualizado_en  timestamptz NOT NULL DEFAULT now()
);
INSERT INTO ajustes (clave, valor) VALUES
  ('recordatorios', '{"activo": true, "diasAntes": [7, 3, 1, 0], "diasDespues": [1, 3, 7], "diasGeneracion": 10}');

CREATE TABLE recordatorios_enviados (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cobro_id     uuid NOT NULL REFERENCES cobros(id),
  tipo         text NOT NULL,
  destinatario text NOT NULL,
  manual       boolean NOT NULL DEFAULT false,
  enviado_en   timestamptz NOT NULL DEFAULT now()
);
-- Los automáticos salen una sola vez por cobro y por aviso.
CREATE UNIQUE INDEX recordatorios_unicos ON recordatorios_enviados (cobro_id, tipo) WHERE NOT manual;

CREATE TABLE correos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  destinatario text NOT NULL,
  asunto       text NOT NULL,
  tipo         text NOT NULL,
  estado       text NOT NULL CHECK (estado IN ('enviado', 'simulado', 'fallido')),
  error        text,
  creado_en    timestamptz NOT NULL DEFAULT now()
);
`,
  },
  {
    id: '002_ingreso_google',
    sql: `
-- Identificador estable de la cuenta de Google (claim «sub»): el correo puede cambiar, esto no.
ALTER TABLE usuarios ADD COLUMN google_sub text UNIQUE;
`,
  },
  {
    id: '003_cuenta_y_facturacion',
    sql: `
-- Avisos dentro del panel (la campana de la barra superior).
CREATE TABLE notificaciones (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo        text NOT NULL,
  titulo      text NOT NULL,
  texto       text,
  enlace      text,
  leida_en    timestamptz,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notificaciones_usuario ON notificaciones (usuario_id, creado_en DESC);

-- Número correlativo del comprobante de cada cobro pagado.
CREATE SEQUENCE comprobantes_seq START 1;
ALTER TABLE cobros ADD COLUMN comprobante integer UNIQUE;
WITH orden AS (
  SELECT id, row_number() OVER (ORDER BY pagado_en, id) AS n FROM cobros WHERE estado = 'pagado'
)
UPDATE cobros c SET comprobante = orden.n FROM orden WHERE c.id = orden.id;
SELECT setval('comprobantes_seq', COALESCE((SELECT max(comprobante) FROM cobros), 0) + 1, false);

-- A quién se le emiten los comprobantes de cada suscripción.
ALTER TABLE suscripciones ADD COLUMN facturacion jsonb NOT NULL DEFAULT '{}'::jsonb;
UPDATE suscripciones s
   SET facturacion = jsonb_strip_nulls(jsonb_build_object(
         'razonSocial', COALESCE(so.datos #>> '{ruc,razonSocial}', s.nombre_institucion),
         'ruc', CASE WHEN (so.datos #>> '{ruc,tiene}') = 'true' THEN so.datos #>> '{ruc,numero}' END,
         'direccion', concat_ws(', ', so.datos #>> '{institucion,direccion}', so.datos #>> '{institucion,distrito}',
                                 so.datos #>> '{institucion,departamento}'),
         'correo', so.datos #>> '{contacto,correo}'))
  FROM solicitudes so WHERE so.id = s.solicitud_id;

-- Cancelación pedida por el cliente: el servicio sigue hasta el fin del periodo pagado.
ALTER TABLE suscripciones
  ADD COLUMN cancelar_al_vencer boolean NOT NULL DEFAULT false,
  ADD COLUMN motivo_cancelacion text,
  ADD COLUMN cancelacion_solicitada_en timestamptz;

-- Tarjetas guardadas (solo el token de Izipay y datos para reconocerlas, nunca el número).
CREATE TABLE metodos_pago (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id      uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  proveedor       text NOT NULL CHECK (proveedor IN ('izipay', 'simulado')),
  token           text NOT NULL,
  marca           text NOT NULL,
  ultimos4        text NOT NULL,
  vence_mes       integer,
  vence_anio      integer,
  predeterminado  boolean NOT NULL DEFAULT false,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  eliminado_en    timestamptz
);
CREATE INDEX metodos_pago_cliente ON metodos_pago (cliente_id) WHERE eliminado_en IS NULL;
CREATE UNIQUE INDEX metodos_pago_token ON metodos_pago (proveedor, token) WHERE eliminado_en IS NULL;
CREATE UNIQUE INDEX metodos_pago_uno_predeterminado ON metodos_pago (cliente_id) WHERE predeterminado AND eliminado_en IS NULL;

-- Registro de una tarjeta sin pago (formulario de Izipay en modo REGISTER).
CREATE TABLE registros_tarjeta (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id  uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  orden_id    text NOT NULL UNIQUE,
  estado      text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'registrado', 'rechazado')),
  creado_en   timestamptz NOT NULL DEFAULT now()
);

-- Un pago puede hacerse con una tarjeta guardada.
ALTER TABLE ordenes_pago ADD COLUMN metodo_pago_id uuid REFERENCES metodos_pago(id);
`,
  },
  {
    id: '004_pago_informado',
    sql: `
-- Yape, Plin o transferencia que el cliente dice haber hecho: { metodo, operacion, en }.
-- No cambia el estado del cobro; lo confirma el equipo al ver el dinero en su cuenta.
ALTER TABLE cobros ADD COLUMN informado jsonb;
`,
  },
];

/**
 * Aplica las migraciones pendientes. El candado consultivo hace que dos
 * instancias que arrancan a la vez no intenten migrar las dos.
 */
export async function migrar(pool: Pool, log: (m: string) => void = console.log) {
  const cliente = await pool.connect();
  try {
    await cliente.query(`SELECT pg_advisory_lock(hashtext('empresa:migraciones'))`);
    await cliente.query(
      `CREATE TABLE IF NOT EXISTS migraciones (id text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now())`,
    );
    const { rows } = await cliente.query<{ id: string }>(`SELECT id FROM migraciones`);
    const hechas = new Set(rows.map((r) => r.id));
    for (const m of MIGRACIONES) {
      if (hechas.has(m.id)) continue;
      await cliente.query('BEGIN');
      try {
        await cliente.query(m.sql);
        await cliente.query(`INSERT INTO migraciones (id) VALUES ($1)`, [m.id]);
        await cliente.query('COMMIT');
        log(`Migración aplicada: ${m.id}`);
      } catch (error) {
        await cliente.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    await cliente.query(`SELECT pg_advisory_unlock(hashtext('empresa:migraciones'))`).catch(() => undefined);
    cliente.release();
  }
}
