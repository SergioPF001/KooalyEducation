import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Anuncios de curso.
 *
 * La pantalla del docente ya los ofrecía, pero vivían en el estado del
 * componente: se escribían, se veían, y al recargar no quedaba nada. Con tabla
 * propia el aviso llega al alumno, que es para lo que existe.
 *
 * No se reutiliza el foro: un anuncio lo publica solo el docente del curso, no
 * admite respuestas ni votos y se marca como leído por persona. Meterlo en
 * `foro_posts` obligaría a poner condiciones por todas partes para que no se
 * comportara como un hilo.
 *
 * La lectura va en tabla aparte y no en una columna del anuncio porque es de
 * cada quien: treinta alumnos leen el mismo aviso en momentos distintos.
 */
export class AnunciosDeCurso1757000900000 implements MigrationInterface {
  name = 'AnunciosDeCurso1757000900000';

  public async up(q: QueryRunner): Promise<void> {
    const auditoria = `
      creado_en      timestamptz NOT NULL DEFAULT now(),
      actualizado_en timestamptz NOT NULL DEFAULT now(),
      creado_por     uuid,
      eliminado_en   timestamptz
    `;

    await q.query(`
      CREATE TABLE anuncios_curso (
        id            uuid PRIMARY KEY,
        asignacion_id uuid NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
        titulo        varchar(200) NOT NULL,
        cuerpo        jsonb NOT NULL DEFAULT '[]'::jsonb,
        publicado_en  timestamptz,
        ${auditoria}
      )
    `);
    await q.query(
      `CREATE INDEX ix_anuncio_asignacion
         ON anuncios_curso (asignacion_id, creado_en DESC)`,
    );

    await q.query(`
      CREATE TABLE anuncio_lecturas (
        id         uuid PRIMARY KEY,
        anuncio_id uuid NOT NULL REFERENCES anuncios_curso(id) ON DELETE CASCADE,
        usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        leido_en   timestamptz NOT NULL DEFAULT now(),
        ${auditoria},
        CONSTRAINT uq_anuncio_lectura UNIQUE (anuncio_id, usuario_id)
      )
    `);
    await q.query(
      `CREATE INDEX ix_anuncio_lectura_usuario
         ON anuncio_lecturas (usuario_id)`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS anuncio_lecturas`);
    await q.query(`DROP TABLE IF EXISTS anuncios_curso`);
  }
}
