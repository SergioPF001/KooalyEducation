import type { MigrationInterface, QueryRunner } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';

/**
 * Reseñas de los alumnos a sus docentes.
 *
 * Al cerrar el año, cada alumno califica a los docentes de sus cursos: siete
 * aspectos del 1 al 10 y lo que quiera decir con sus palabras. Una reseña por
 * alumno y por curso —la asignación—, que el alumno puede corregir mientras
 * la encuesta siga abierta.
 *
 * Se guarda quién la escribió solo para que no haya dos del mismo alumno:
 * ninguna pantalla lo muestra. Administración ve el curso y el aula, nunca el
 * nombre, y el docente no ve las reseñas.
 *
 * `encuesta_docentes` decide cuándo se abre: `auto` —al cierre del último
 * periodo—, o forzada a mano, `abierta` o `cerrada`.
 */
const CRITERIOS = [
  'dominio',
  'claridad',
  'metodologia',
  'trato',
  'organizacion',
  'evaluacion',
  'general',
];

export class ResenasDocentes1757003500000 implements MigrationInterface {
  name = 'ResenasDocentes1757003500000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE instituciones
         ADD COLUMN encuesta_docentes varchar(10) NOT NULL DEFAULT 'auto',
         ADD CONSTRAINT ck_encuesta_docentes
           CHECK (encuesta_docentes IN ('auto', 'abierta', 'cerrada'))`,
    );

    await q.query(`
      CREATE TABLE resenas_docentes (
        id              uuid PRIMARY KEY,
        anio_lectivo_id uuid NOT NULL REFERENCES anios_lectivos(id) ON DELETE CASCADE,
        asignacion_id   uuid NOT NULL REFERENCES asignaciones(id)   ON DELETE CASCADE,
        docente_id      uuid NOT NULL REFERENCES docentes(id)       ON DELETE CASCADE,
        alumno_id       uuid NOT NULL REFERENCES alumnos(id)        ON DELETE CASCADE,
        ${CRITERIOS.map((c) => `${c} smallint NOT NULL CHECK (${c} BETWEEN 1 AND 10)`).join(',\n        ')},
        fortalezas      text,
        mejoras         text,
        comentario      text,
        creado_en       timestamptz NOT NULL DEFAULT now(),
        actualizado_en  timestamptz NOT NULL DEFAULT now(),
        creado_por      uuid,
        eliminado_en    timestamptz,
        CONSTRAINT uq_resena_por_alumno UNIQUE (asignacion_id, alumno_id)
      )
    `);
    await q.query(
      `CREATE INDEX ix_resena_docente ON resenas_docentes (docente_id, anio_lectivo_id)
         WHERE eliminado_en IS NULL`,
    );

    await q.query(
      `INSERT INTO permisos (id, recurso, accion, descripcion)
       VALUES ($1, 'resena', 'gestionar', 'Ver las reseñas a los docentes y abrir o cerrar la encuesta')
       ON CONFLICT (recurso, accion) DO NOTHING`,
      [uuidv7()],
    );
    await q.query(
      `INSERT INTO roles (id, codigo, nombre, descripcion)
       VALUES ($1, 'admin_resenas', 'Administración · Reseñas', 'Acceso delegado al módulo Reseñas del panel')
       ON CONFLICT (codigo) DO NOTHING`,
      [uuidv7()],
    );
    for (const rol of ['admin', 'admin_resenas']) {
      await q.query(
        `INSERT INTO rol_permisos (id, rol_id, permiso_id)
         SELECT $1, r.id, p.id
           FROM roles r, permisos p
          WHERE r.codigo = $2 AND p.recurso = 'resena' AND p.accion = 'gestionar'
         ON CONFLICT (rol_id, permiso_id) DO NOTHING`,
        [uuidv7(), rol],
      );
    }
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `DELETE FROM usuario_roles WHERE rol_id IN (SELECT id FROM roles WHERE codigo = 'admin_resenas')`,
    );
    await q.query(`DELETE FROM roles WHERE codigo = 'admin_resenas'`);
    await q.query(
      `DELETE FROM permisos WHERE recurso = 'resena' AND accion = 'gestionar'`,
    );
    await q.query(`DROP TABLE IF EXISTS resenas_docentes`);
    await q.query(
      `ALTER TABLE instituciones DROP CONSTRAINT IF EXISTS ck_encuesta_docentes,
         DROP COLUMN IF EXISTS encuesta_docentes`,
    );
  }
}
