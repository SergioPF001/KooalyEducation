import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Comentarios de tutoría para la libreta.
 *
 * Una sola tabla para todos los portales —fuente única—: el tutor la escribe
 * desde el portal de profesores y la libreta del panel la lee. Un comentario
 * por alumno y periodo, con el aula y el tutor con que se escribió.
 *
 * ── Seguridad a nivel de fila ───────────────────────────────
 *
 * Quién puede escribir lo decide la base, no solo el endpoint: la política
 * rechaza el `INSERT` o el `UPDATE` si el usuario de la sesión —el del JWT,
 * que el backend fija con `set_config('app.usuario_id', …)`— no es el docente
 * tutor del aula del alumno, en el año del periodo.
 *
 * El backend se conecta con un usuario que puede saltarse RLS (en desarrollo,
 * el superusuario). Por eso las escrituras se hacen con `SET LOCAL ROLE
 * kooaly_tutoria`, un rol sin inicio de sesión ni privilegios más allá de
 * estas tablas: bajo ese rol la política se aplica siempre. `FORCE` la aplica
 * también al dueño de la tabla, por si algún día escribe otro camino.
 */
const ROL = 'kooaly_tutoria';

export class ComentariosTutoria1757002600000 implements MigrationInterface {
  name = 'ComentariosTutoria1757002600000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE comentarios_libreta (
        id               uuid PRIMARY KEY,
        alumno_id        uuid NOT NULL REFERENCES alumnos(id)  ON DELETE CASCADE,
        periodo_id       uuid NOT NULL REFERENCES periodos(id) ON DELETE CASCADE,
        aula_id          uuid NOT NULL REFERENCES aulas(id)    ON DELETE CASCADE,
        tutor_docente_id uuid NOT NULL REFERENCES docentes(id),
        comentario       varchar(400) NOT NULL DEFAULT '',
        creado_en        timestamptz NOT NULL DEFAULT now(),
        actualizado_en   timestamptz NOT NULL DEFAULT now(),
        creado_por       uuid,
        eliminado_en     timestamptz,
        CONSTRAINT uq_comentario_alumno_periodo UNIQUE (alumno_id, periodo_id)
      )
    `);
    await q.query(
      `CREATE INDEX ix_comentario_aula_periodo ON comentarios_libreta (aula_id, periodo_id)`,
    );

    await q.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${ROL}') THEN
          CREATE ROLE ${ROL} NOLOGIN NOSUPERUSER NOBYPASSRLS;
        END IF;
        /* Un usuario de la app que no es superusuario necesita ser miembro
           para poder hacer SET ROLE; el superusuario ya puede. */
        IF NOT (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) THEN
          EXECUTE format('GRANT ${ROL} TO %I', current_user);
        END IF;
      END
      $$
    `);
    await q.query(
      `GRANT SELECT, INSERT, UPDATE ON comentarios_libreta TO ${ROL}`,
    );
    /* Lo que la política consulta para saber quién es el tutor. */
    await q.query(
      `GRANT SELECT ON aulas, docentes, matriculas, periodos TO ${ROL}`,
    );

    await q.query(`ALTER TABLE comentarios_libreta ENABLE ROW LEVEL SECURITY`);
    await q.query(`ALTER TABLE comentarios_libreta FORCE ROW LEVEL SECURITY`);

    /* La condición: el usuario de la sesión es el tutor del aula del alumno,
       el alumno está matriculado ahí, y el periodo es de ese año y sigue
       abierto. La fila que queda, además, tiene que llevar a ese tutor.

       Para la fila que ya existía (el `USING` del UPDATE) no se exige que la
       haya firmado el mismo docente: si el aula cambió de tutor a mitad de
       año, el nuevo puede corregir lo que dejó el anterior —y al guardarla
       queda a su nombre, que es lo que controla el `WITH CHECK`—. */
    const tutorDelAula = (conFirma: boolean) => `
      EXISTS (
        SELECT 1
          FROM aulas a
          JOIN docentes d   ON d.id = a.tutor_docente_id
          JOIN matriculas m ON m.aula_id = a.id
          JOIN periodos p   ON p.anio_lectivo_id = a.anio_lectivo_id
         WHERE a.id = comentarios_libreta.aula_id
           AND a.eliminado_en IS NULL
           ${conFirma ? 'AND a.tutor_docente_id = comentarios_libreta.tutor_docente_id' : ''}
           AND d.usuario_id = NULLIF(current_setting('app.usuario_id', true), '')::uuid
           AND m.alumno_id = comentarios_libreta.alumno_id
           AND m.estado = 'activa'
           AND m.eliminado_en IS NULL
           AND p.id = comentarios_libreta.periodo_id
           AND p.eliminado_en IS NULL
           AND p.cerrado_en IS NULL
      )`;

    /* Leer no está restringido acá: quién ve qué lo filtra el endpoint
       (la libreta la arma administración). La base cuida la escritura. */
    await q.query(
      `CREATE POLICY comentarios_lectura ON comentarios_libreta FOR SELECT USING (true)`,
    );
    await q.query(
      `CREATE POLICY comentarios_alta ON comentarios_libreta FOR INSERT WITH CHECK (${tutorDelAula(true)})`,
    );
    await q.query(
      `CREATE POLICY comentarios_edicion ON comentarios_libreta FOR UPDATE
         USING (${tutorDelAula(false)}) WITH CHECK (${tutorDelAula(true)})`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS comentarios_libreta`);
    await q.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${ROL}') THEN
          REVOKE ALL ON aulas, docentes, matriculas, periodos FROM ${ROL};
          DROP ROLE ${ROL};
        END IF;
      END
      $$
    `);
  }
}
