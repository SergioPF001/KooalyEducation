import { v7 as uuidv7 } from 'uuid';
import type { DataSource } from 'typeorm';
import { ServicioContrasenas } from '../../../modules/iam/application/servicio-contrasenas';

/**
 * Arranque mínimo para poder entrar: institución, año lectivo y una cuenta de
 * administración.
 *
 * Va aparte de `catalogos.seed` porque no es lo mismo: los catálogos son
 * estructura del dominio peruano —niveles, grados, permisos— y valen para
 * cualquier despliegue. Esto de aquí son datos de *una* institución concreta,
 * y en producción los crea quien instala, no una semilla.
 *
 * Idempotente: se reconoce por el correo y el año, así que correrlo dos veces
 * no duplica nada. Lo que no hace es reescribir la contraseña de una cuenta
 * que ya existe, para no devolver a la de fábrica una que alguien ya cambió.
 */

/** Los cuatro bimestres del año escolar peruano, con fechas aproximadas. */
const BIMESTRES = [
  { numero: 1, nombre: 'I Bimestre', inicia: '03-01', termina: '05-10' },
  { numero: 2, nombre: 'II Bimestre', inicia: '05-13', termina: '07-19' },
  { numero: 3, nombre: 'III Bimestre', inicia: '08-05', termina: '10-11' },
  { numero: 4, nombre: 'IV Bimestre', inicia: '10-14', termina: '12-20' },
];

export interface CredencialesArranque {
  email: string;
  contrasena: string;
}

export async function sembrarArranque(
  dataSource: DataSource,
  credenciales: CredencialesArranque,
): Promise<{ creada: boolean; institucionId: string }> {
  const anio = new Date().getFullYear();

  return dataSource.transaction(async (manager) => {
    // ── Institución ──────────────────────────────────────────
    const [institucion]: { id: string }[] = await manager.query(
      `INSERT INTO instituciones (id, nombre, zona_horaria, moneda)
            VALUES ($1, $2, 'America/Lima', 'PEN')
       ON CONFLICT DO NOTHING
         RETURNING id`,
      [uuidv7(), 'Colegio Kooaly'],
    );

    const institucionId: string =
      institucion?.id ??
      (
        await manager.query<{ id: string }[]>(
          `SELECT id FROM instituciones ORDER BY creado_en LIMIT 1`,
        )
      )[0].id;

    // ── Año lectivo y bimestres ──────────────────────────────
    await manager.query(
      `INSERT INTO anios_lectivos (id, institucion_id, anio, inicia_en, termina_en, estado)
            VALUES ($1, $2, $3, $4, $5, 'activo')
       ON CONFLICT (institucion_id, anio) WHERE eliminado_en IS NULL DO NOTHING`,
      [uuidv7(), institucionId, anio, `${anio}-03-01`, `${anio}-12-20`],
    );

    const [{ id: anioLectivoId }]: { id: string }[] = await manager.query(
      `SELECT id FROM anios_lectivos WHERE institucion_id = $1 AND anio = $2`,
      [institucionId, anio],
    );

    for (const b of BIMESTRES) {
      await manager.query(
        `INSERT INTO periodos (id, anio_lectivo_id, numero, nombre, inicia_en, termina_en)
              VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (anio_lectivo_id, numero) WHERE eliminado_en IS NULL DO NOTHING`,
        [
          uuidv7(),
          anioLectivoId,
          b.numero,
          b.nombre,
          `${anio}-${b.inicia}`,
          `${anio}-${b.termina}`,
        ],
      );
    }

    // ── Cuenta de administración ─────────────────────────────
    const existentes: { id: string }[] = await manager.query(
      `SELECT id FROM usuarios WHERE email = $1 AND eliminado_en IS NULL`,
      [credenciales.email],
    );
    if (existentes.length > 0) return { creada: false, institucionId };

    const contrasenas = new ServicioContrasenas();
    const usuarioId = uuidv7();

    await manager.query(
      `INSERT INTO usuarios
         (id, institucion_id, email, hash_contrasena, nombres, apellidos,
          estado, debe_cambiar_contrasena)
       VALUES ($1, $2, $3, $4, 'Administración', 'Kooaly', 'activo', true)`,
      [
        usuarioId,
        institucionId,
        credenciales.email,
        await contrasenas.cifrar(credenciales.contrasena),
      ],
    );

    /* `debe_cambiar_contrasena` en true a propósito: una contraseña que está
       escrita en un archivo del repositorio no puede quedarse como la buena. */
    await manager.query(
      `INSERT INTO usuario_roles (id, usuario_id, rol_id, desde)
       SELECT $1, $2, r.id, CURRENT_DATE FROM roles r WHERE r.codigo = 'admin'`,
      [uuidv7(), usuarioId],
    );

    return { creada: true, institucionId };
  });
}
