import type { MigrationInterface, QueryRunner } from 'typeorm';
import {
  cifrarDato,
  descifrarDato,
  huellaDocumento,
} from '../../seguridad/cifrado-datos';

/**
 * Cifra en reposo DNI, teléfono, dirección y observaciones de salud.
 *
 * Las columnas pasan a `text` (un sobre AES-GCM es más largo que el dato) y el
 * DNI suma su huella HMAC, que es sobre la que ahora se apoyan la unicidad y
 * la búsqueda exacta. Los índices conservan su nombre: el filtro de errores
 * traduce `uq_usuario_documento` al aviso de documento repetido.
 *
 * Necesita SECRETOS_CLAVE en el entorno de la CLI: es la clave con que se
 * cifra. Cambiarla después deja los datos ilegibles; rotarla exige volver a
 * cifrar con la nueva.
 */
const DIRECCIONES = ['alumnos', 'docentes', 'apoderados'] as const;

interface FilaUsuario {
  id: string;
  doc_tipo: string | null;
  doc_numero: string | null;
  telefono: string | null;
}
interface FilaDireccion {
  id: string;
  direccion: string;
}
interface FilaSalud {
  id: string;
  observaciones_salud: string;
}

export class CifradoDatosPersonales1757005400000 implements MigrationInterface {
  name = 'CifradoDatosPersonales1757005400000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE usuarios
      ALTER COLUMN doc_numero TYPE text,
      ALTER COLUMN telefono TYPE text,
      ADD COLUMN doc_numero_huella char(64)`);
    for (const tabla of DIRECCIONES) {
      await q.query(`ALTER TABLE ${tabla} ALTER COLUMN direccion TYPE text`);
    }

    const usuarios = (await q.query(
      `SELECT id, doc_tipo, doc_numero, telefono FROM usuarios
        WHERE doc_numero IS NOT NULL OR telefono IS NOT NULL`,
    )) as FilaUsuario[];
    for (const u of usuarios) {
      const numero = descifrarDato(u.doc_numero);
      await q.query(
        `UPDATE usuarios SET doc_numero = $2, doc_numero_huella = $3, telefono = $4 WHERE id = $1`,
        [u.id, cifrarDato(numero), huellaDocumento(u.doc_tipo, numero), cifrarDato(u.telefono)],
      );
    }

    for (const tabla of DIRECCIONES) {
      const filas = (await q.query(
        `SELECT id, direccion FROM ${tabla} WHERE direccion IS NOT NULL`,
      )) as FilaDireccion[];
      for (const f of filas) {
        await q.query(`UPDATE ${tabla} SET direccion = $2 WHERE id = $1`, [
          f.id,
          cifrarDato(f.direccion),
        ]);
      }
    }
    const salud = (await q.query(
      `SELECT id, observaciones_salud FROM alumnos WHERE observaciones_salud IS NOT NULL`,
    )) as FilaSalud[];
    for (const f of salud) {
      await q.query(`UPDATE alumnos SET observaciones_salud = $2 WHERE id = $1`, [
        f.id,
        cifrarDato(f.observaciones_salud),
      ]);
    }

    await q.query(`DROP INDEX uq_usuario_documento`);
    await q.query(`CREATE UNIQUE INDEX uq_usuario_documento
      ON usuarios (institucion_id, doc_tipo, doc_numero_huella)
      WHERE eliminado_en IS NULL AND doc_numero_huella IS NOT NULL`);
    await q.query(`DROP INDEX IF EXISTS ix_seg_usuario_documento`);
    await q.query(`CREATE INDEX ix_seg_usuario_documento
      ON usuarios USING btree (institucion_id, doc_numero_huella)
      WHERE eliminado_en IS NULL AND doc_numero_huella IS NOT NULL`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS ix_seg_usuario_documento`);
    await q.query(`DROP INDEX uq_usuario_documento`);

    const usuarios = (await q.query(
      `SELECT id, doc_numero, telefono FROM usuarios
        WHERE doc_numero IS NOT NULL OR telefono IS NOT NULL`,
    )) as FilaUsuario[];
    for (const u of usuarios) {
      await q.query(`UPDATE usuarios SET doc_numero = $2, telefono = $3 WHERE id = $1`, [
        u.id,
        descifrarDato(u.doc_numero),
        descifrarDato(u.telefono),
      ]);
    }
    for (const tabla of DIRECCIONES) {
      const filas = (await q.query(
        `SELECT id, direccion FROM ${tabla} WHERE direccion IS NOT NULL`,
      )) as FilaDireccion[];
      for (const f of filas) {
        await q.query(`UPDATE ${tabla} SET direccion = $2 WHERE id = $1`, [
          f.id,
          descifrarDato(f.direccion),
        ]);
      }
    }
    const salud = (await q.query(
      `SELECT id, observaciones_salud FROM alumnos WHERE observaciones_salud IS NOT NULL`,
    )) as FilaSalud[];
    for (const f of salud) {
      await q.query(`UPDATE alumnos SET observaciones_salud = $2 WHERE id = $1`, [
        f.id,
        descifrarDato(f.observaciones_salud),
      ]);
    }

    await q.query(`ALTER TABLE usuarios
      DROP COLUMN doc_numero_huella,
      ALTER COLUMN doc_numero TYPE varchar(20),
      ALTER COLUMN telefono TYPE varchar(30)`);
    for (const tabla of DIRECCIONES) {
      await q.query(`ALTER TABLE ${tabla} ALTER COLUMN direccion TYPE varchar(200)`);
    }
    await q.query(`CREATE UNIQUE INDEX uq_usuario_documento
      ON usuarios (institucion_id, doc_tipo, doc_numero)
      WHERE eliminado_en IS NULL AND doc_numero IS NOT NULL`);
    await q.query(`CREATE INDEX ix_seg_usuario_documento
      ON usuarios USING btree (institucion_id, doc_numero)
      WHERE eliminado_en IS NULL AND doc_numero IS NOT NULL`);
  }
}
