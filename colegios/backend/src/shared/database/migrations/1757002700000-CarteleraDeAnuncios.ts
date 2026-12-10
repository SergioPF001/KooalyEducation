import type { MigrationInterface, QueryRunner } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';

/**
 * La cartelera: anuncios publicitarios que administración publica en los
 * portales de alumnos y docentes.
 *
 * Son otra cosa que los anuncios de curso (`anuncios_curso`), que escribe el
 * docente para su clase. Estos son del colegio entero: una imagen, un título,
 * una llamada a la acción y una vigencia —desde un día, hasta otro o sin
 * fin—. Varios vigentes a la vez se muestran en carrusel, en el orden que
 * fija administración.
 *
 * Tienen permiso propio, `anuncio:publicar`: el que usaba el módulo de
 * anuncios, `contenido:gestionar`, lo tienen también los docentes para armar
 * su temario, y con él cualquiera podría poner un cartel en el portal de
 * todo el colegio.
 */
export class CarteleraDeAnuncios1757002700000 implements MigrationInterface {
  name = 'CarteleraDeAnuncios1757002700000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE anuncios_portal (
        id                uuid PRIMARY KEY,
        institucion_id    uuid NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE,
        titulo            varchar(80)  NOT NULL,
        descripcion       varchar(200) NOT NULL DEFAULT '',
        texto_boton       varchar(30),
        enlace            varchar(500),
        imagen_archivo_id uuid REFERENCES archivos(id) ON DELETE SET NULL,
        audiencias        varchar(20)[] NOT NULL DEFAULT ARRAY['alumnos','docentes']::varchar(20)[],
        desde             date NOT NULL DEFAULT CURRENT_DATE,
        hasta             date,
        activo            boolean NOT NULL DEFAULT true,
        orden             int NOT NULL DEFAULT 0,
        creado_en         timestamptz NOT NULL DEFAULT now(),
        actualizado_en    timestamptz NOT NULL DEFAULT now(),
        creado_por        uuid,
        eliminado_en      timestamptz,
        CONSTRAINT ck_anuncio_portal_vigencia CHECK (hasta IS NULL OR hasta >= desde),
        CONSTRAINT ck_anuncio_portal_audiencias CHECK (
          cardinality(audiencias) > 0
          AND audiencias <@ ARRAY['alumnos','docentes']::varchar(20)[]
        ),
        CONSTRAINT ck_anuncio_portal_boton CHECK ((texto_boton IS NULL) = (enlace IS NULL))
      )
    `);
    await q.query(
      `CREATE INDEX ix_anuncio_portal_vigentes
         ON anuncios_portal (institucion_id, orden) WHERE eliminado_en IS NULL`,
    );

    await q.query(
      `INSERT INTO permisos (id, recurso, accion, descripcion)
       VALUES ($1, 'anuncio', 'publicar', 'Publicar anuncios en los portales')
       ON CONFLICT (recurso, accion) DO NOTHING`,
      [uuidv7()],
    );
    for (const rol of ['admin', 'admin_anuncios']) {
      await q.query(
        `INSERT INTO rol_permisos (id, rol_id, permiso_id)
         SELECT $1, r.id, p.id
           FROM roles r, permisos p
          WHERE r.codigo = $2 AND p.recurso = 'anuncio' AND p.accion = 'publicar'
         ON CONFLICT (rol_id, permiso_id) DO NOTHING`,
        [uuidv7(), rol],
      );
    }
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS anuncios_portal`);
    await q.query(
      `DELETE FROM rol_permisos
        WHERE permiso_id IN (SELECT id FROM permisos WHERE recurso = 'anuncio' AND accion = 'publicar')`,
    );
    await q.query(
      `DELETE FROM permisos WHERE recurso = 'anuncio' AND accion = 'publicar'`,
    );
  }
}
