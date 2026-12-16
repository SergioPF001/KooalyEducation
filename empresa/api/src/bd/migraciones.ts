import type { Pool } from 'pg';
import type { Config } from '../config';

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
  {
    id: '005_aislamiento_por_filas',
    sql: `
-- Quién pregunta: lo fija la API al tomar cada conexión (bd.service.ts). Sin fijarlo, no se ve nada.
CREATE FUNCTION app_rol() RETURNS text LANGUAGE sql STABLE
  AS $$ SELECT COALESCE(current_setting('app.rol', true), '') $$;
CREATE FUNCTION app_usuario() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT NULLIF(current_setting('app.usuario', true), '')::uuid $$;
CREATE FUNCTION app_equipo() RETURNS boolean LANGUAGE sql STABLE
  AS $$ SELECT app_rol() IN ('asesor', 'admin') $$;

-- RLS en todas, también para el dueño (FORCE); lo del propio servidor pasa como «sistema».
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['usuarios', 'sesiones', 'restablecimientos', 'solicitudes', 'suscripciones', 'cobros',
    'ordenes_pago', 'tickets', 'mensajes_ticket', 'actividad', 'ajustes', 'recordatorios_enviados', 'correos',
    'notificaciones', 'metodos_pago', 'registros_tarjeta']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY sistema ON %I USING ((SELECT app_rol()) = ''sistema'')', t);
  END LOOP;
  -- El negocio es del equipo entero. Las tarjetas, las sesiones y los avisos de otros, no.
  FOREACH t IN ARRAY ARRAY['solicitudes', 'suscripciones', 'cobros', 'ordenes_pago', 'tickets', 'mensajes_ticket',
    'actividad', 'recordatorios_enviados']
  LOOP
    EXECUTE format('CREATE POLICY equipo ON %I USING ((SELECT app_equipo()))', t);
  END LOOP;
END $$;

-- Usuarios: cada quien se ve a sí mismo y al equipo (que firma respuestas); solo el equipo ve a los clientes.
CREATE POLICY ver ON usuarios FOR SELECT
  USING (id = (SELECT app_usuario()) OR (SELECT app_equipo()) OR ((SELECT app_rol()) = 'cliente' AND rol <> 'cliente'));
-- Nadie se cambia el rol: la fila propia tiene que seguir con el rol de la sesión.
CREATE POLICY propio ON usuarios FOR UPDATE
  USING (id = (SELECT app_usuario())) WITH CHECK (id = (SELECT app_usuario()) AND rol = (SELECT app_rol()));
CREATE POLICY admin_cambia ON usuarios FOR UPDATE
  USING ((SELECT app_rol()) = 'admin' AND rol <> 'cliente') WITH CHECK ((SELECT app_rol()) = 'admin' AND rol <> 'cliente');
CREATE POLICY admin_crea ON usuarios FOR INSERT WITH CHECK ((SELECT app_rol()) = 'admin' AND rol <> 'cliente');

CREATE POLICY propias ON sesiones USING (usuario_id = (SELECT app_usuario()));
CREATE POLICY admin_cierra ON sesiones FOR DELETE USING ((SELECT app_rol()) = 'admin');
CREATE POLICY admin_mira ON sesiones FOR SELECT USING ((SELECT app_rol()) = 'admin');
CREATE POLICY propias ON notificaciones USING (usuario_id = (SELECT app_usuario()));

-- Solicitudes: el cliente escribe solo mientras es editable, y no puede aprobarse la suya.
CREATE POLICY cliente_ve ON solicitudes FOR SELECT USING (cliente_id = (SELECT app_usuario()));
CREATE POLICY cliente_crea ON solicitudes FOR INSERT
  WITH CHECK (cliente_id = (SELECT app_usuario()) AND estado = 'borrador');
CREATE POLICY cliente_edita ON solicitudes FOR UPDATE
  USING (cliente_id = (SELECT app_usuario()) AND estado IN ('borrador', 'observada'))
  WITH CHECK (cliente_id = (SELECT app_usuario()) AND estado IN ('borrador', 'observada', 'en_revision'));
CREATE POLICY cliente_borra ON solicitudes FOR DELETE
  USING (cliente_id = (SELECT app_usuario()) AND estado = 'borrador');

-- Dinero: el cliente mira. Pagar, anular o cancelar pasa siempre por el servidor.
CREATE POLICY cliente_ve ON suscripciones FOR SELECT USING (cliente_id = (SELECT app_usuario()));
CREATE POLICY cliente_ve ON cobros FOR SELECT
  USING (EXISTS (SELECT 1 FROM suscripciones s WHERE s.id = suscripcion_id AND s.cliente_id = (SELECT app_usuario())));
CREATE POLICY cliente_ve ON ordenes_pago FOR SELECT
  USING (EXISTS (SELECT 1 FROM cobros c JOIN suscripciones s ON s.id = c.suscripcion_id
                  WHERE c.id = cobro_id AND s.cliente_id = (SELECT app_usuario())));
CREATE POLICY cliente_abre ON ordenes_pago FOR INSERT
  WITH CHECK (estado = 'pendiente' AND solicitado_por = (SELECT app_usuario())
              AND EXISTS (SELECT 1 FROM cobros c JOIN suscripciones s ON s.id = c.suscripcion_id
                           WHERE c.id = cobro_id AND s.cliente_id = (SELECT app_usuario())));
CREATE POLICY cliente ON metodos_pago USING (cliente_id = (SELECT app_usuario()));
CREATE POLICY cliente ON registros_tarjeta USING (cliente_id = (SELECT app_usuario()));

CREATE POLICY cliente ON tickets USING (cliente_id = (SELECT app_usuario()));
CREATE POLICY cliente_ve ON mensajes_ticket FOR SELECT
  USING (EXISTS (SELECT 1 FROM tickets t WHERE t.id = ticket_id AND t.cliente_id = (SELECT app_usuario())));
CREATE POLICY cliente_escribe ON mensajes_ticket FOR INSERT
  WITH CHECK (autor_id = (SELECT app_usuario())
              AND EXISTS (SELECT 1 FROM tickets t WHERE t.id = ticket_id AND t.cliente_id = (SELECT app_usuario())));

-- Historial: del suyo, solo lo marcado como visible (las notas internas no).
CREATE POLICY cliente_ve ON actividad FOR SELECT
  USING (visible_cliente AND (
    EXISTS (SELECT 1 FROM solicitudes so WHERE so.id = solicitud_id AND so.cliente_id = (SELECT app_usuario()))
    OR EXISTS (SELECT 1 FROM suscripciones s WHERE s.id = suscripcion_id AND s.cliente_id = (SELECT app_usuario()))));

CREATE POLICY formas_de_pago ON ajustes FOR SELECT USING ((SELECT app_rol()) = 'cliente' AND clave = 'formas_pago');
CREATE POLICY equipo_ve ON ajustes FOR SELECT USING ((SELECT app_equipo()));
CREATE POLICY admin ON ajustes USING ((SELECT app_rol()) = 'admin');
CREATE POLICY equipo_ve ON correos FOR SELECT USING ((SELECT app_equipo()));
`,
  },
  {
    id: '006_tokens_cifrados',
    sql: `
-- El token de la tarjeta se guarda cifrado; su huella permite reconocer una ya registrada.
ALTER TABLE metodos_pago ADD COLUMN token_huella text;
DROP INDEX metodos_pago_token;
CREATE UNIQUE INDEX metodos_pago_token ON metodos_pago (proveedor, token_huella) WHERE eliminado_en IS NULL;
`,
  },
  {
    id: '007_indices_de_listados',
    sql: `
-- Medidos con dos millones de filas: sin ellos, estas pantallas recorrían la tabla entera.
-- Resumen del equipo: cobrado en el mes, cobros por vencer y última actividad.
CREATE INDEX cobros_pagados ON cobros (pagado_en) WHERE estado = 'pagado';
CREATE INDEX cobros_pendientes ON cobros (vence_en) WHERE estado = 'pendiente';
-- El próximo pago de cada suscripción, en las listas.
CREATE INDEX cobros_proximo ON cobros (suscripcion_id, vence_en) WHERE estado = 'pendiente';
CREATE INDEX actividad_reciente ON actividad (creado_en DESC);
-- Historial de recordatorios y de correos, y los de una suscripción.
CREATE INDEX recordatorios_recientes ON recordatorios_enviados (enviado_en DESC);
CREATE INDEX recordatorios_cobro ON recordatorios_enviados (cobro_id);
CREATE INDEX correos_recientes ON correos (creado_en DESC);
-- Bandeja de soporte y campana.
CREATE INDEX tickets_recientes ON tickets (actualizado_en DESC);
CREATE INDEX notificaciones_sin_leer ON notificaciones (usuario_id) WHERE leida_en IS NULL;
-- Abrir un pago busca la orden anterior; «olvidé mi contraseña», el último enlace pedido.
CREATE INDEX ordenes_cobro ON ordenes_pago (cobro_id, creado_en DESC);
CREATE INDEX restablecimientos_usuario ON restablecimientos (usuario_id, creado_en DESC);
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

/**
 * Deja al rol de la API justo con lo que necesita —leer y escribir filas, sin
 * tocar la estructura— y comprueba que el aislamiento por filas se le aplica.
 * Con un superusuario (la base local) RLS no actúa: en producción no arranca.
 */
export async function prepararRolApi(dueno: Pool, config: Config, log: (m: string) => void): Promise<void> {
  const rol = config.DB_USER;
  if (config.DB_DUENO_USUARIO && config.DB_DUENO_USUARIO !== rol) {
    if (!/^[a-z_][a-z0-9_]*$/.test(rol)) throw new Error('DB_USER inválido');
    await dueno.query(`
      GRANT USAGE ON SCHEMA public TO ${rol};
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${rol};
      REVOKE ALL ON migraciones FROM ${rol};
      GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO ${rol};`);
  }
  const { rows } = await dueno.query<{ libre: boolean; abiertas: string | null }>(
    `SELECT (SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname = $1) AS libre,
            (SELECT string_agg(relname, ', ') FROM pg_class
              WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND relname <> 'migraciones'
                AND NOT (relrowsecurity AND relforcerowsecurity)) AS abiertas`,
    [rol],
  );
  const problema = rows[0].abiertas
    ? `tablas sin aislamiento por filas: ${rows[0].abiertas}`
    : rows[0].libre !== false
      ? `el rol «${rol}» se salta el aislamiento por filas`
      : null;
  if (!problema) return;
  if (config.esProduccion) throw new Error(`Base insegura: ${problema}`);
  log(`Aviso: ${problema}`);
}
