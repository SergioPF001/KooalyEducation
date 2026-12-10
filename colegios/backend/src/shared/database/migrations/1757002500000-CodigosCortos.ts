import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Códigos cortos de alumno y de docente: `A000001` y `P000001`.
 *
 * Los que había —`EST-2026-0001`, `EPR-2026-0003`, `A2026-0001`, `DOC-001`,
 * `D-0001`— venían de tres generadores distintos y no entraban en la cápsula
 * «Código» de la libreta, que es angosta: se cortaban en `EST-202…`.
 *
 * Ahora son una letra —A de alumno, P de profesor— y un correlativo de seis
 * cifras: siete caracteres, que entran holgados, y un tope de diez que lo
 * asegura la base con un `CHECK`.
 *
 * Se renumeran todos, también los dados de baja —el código es único en toda
 * la tabla—, primero los vigentes en orden de alta: así la primera cuenta del
 * colegio es la 1 aunque antes hubiera pruebas borradas.
 */
const TABLAS = [
  { tabla: 'alumnos', letra: 'A' },
  { tabla: 'docentes', letra: 'P' },
] as const;

export class CodigosCortos1757002500000 implements MigrationInterface {
  name = 'CodigosCortos1757002500000';

  async up(q: QueryRunner): Promise<void> {
    for (const { tabla, letra } of TABLAS) {
      /* En dos pasos, pasando por un código de paso: renumerar en uno solo
         chocaría con el `UNIQUE` si un código nuevo coincidiera con uno viejo
         todavía sin mover. */
      await q.query(
        `WITH orden AS (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS n FROM ${tabla})
         UPDATE ${tabla} t SET codigo = '~' || o.n FROM orden o WHERE o.id = t.id`,
      );
      await q.query(
        `WITH orden AS (
           SELECT id, ROW_NUMBER() OVER (
                    ORDER BY (eliminado_en IS NOT NULL), creado_en, id
                  ) AS n
             FROM ${tabla}
         )
         UPDATE ${tabla} t
            SET codigo = $1 || lpad(o.n::text, 6, '0')
           FROM orden o
          WHERE o.id = t.id`,
        [letra],
      );
      await q.query(
        `ALTER TABLE ${tabla}
           ADD CONSTRAINT ck_${tabla}_codigo CHECK (codigo ~ '^${letra}[0-9]{1,9}$')`,
      );
    }
  }

  /* Los códigos viejos no se pueden reconstruir: solo se quita la regla. */
  async down(q: QueryRunner): Promise<void> {
    for (const { tabla } of TABLAS) {
      await q.query(
        `ALTER TABLE ${tabla} DROP CONSTRAINT IF EXISTS ck_${tabla}_codigo`,
      );
    }
  }
}
