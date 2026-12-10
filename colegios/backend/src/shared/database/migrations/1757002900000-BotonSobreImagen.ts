import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * El botón de un anuncio de solo imagen, puesto donde lo quiera el colegio.
 *
 * `boton_x` y `boton_y` van de 0 a 100: 0 es pegado al borde izquierdo o
 * superior, 100 al derecho o inferior, siempre con un margen para que el
 * botón no quede cortado. Es un porcentaje del cartel y no una medida en
 * píxeles: el cartel cambia de ancho con la pantalla y el botón tiene que
 * caer en el mismo sitio del dibujo en todas.
 *
 * Arranca abajo a la izquierda, que es donde suele ir la llamada a la acción
 * en un cartel.
 */
export class BotonSobreImagen1757002900000 implements MigrationInterface {
  name = 'BotonSobreImagen1757002900000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE anuncios_portal
        ADD COLUMN boton_x smallint NOT NULL DEFAULT 0,
        ADD COLUMN boton_y smallint NOT NULL DEFAULT 100,
        ADD CONSTRAINT ck_anuncio_portal_boton_x CHECK (boton_x BETWEEN 0 AND 100),
        ADD CONSTRAINT ck_anuncio_portal_boton_y CHECK (boton_y BETWEEN 0 AND 100)
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE anuncios_portal
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_boton_y,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_boton_x,
        DROP COLUMN IF EXISTS boton_y,
        DROP COLUMN IF EXISTS boton_x
    `);
  }
}
