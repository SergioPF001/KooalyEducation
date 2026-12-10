import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * La tarjeta de la cartelera, con cada pieza donde la ponga el colegio.
 *
 * La imagen, el bloque de texto (título y descripción) y el botón se ubican
 * cada uno por su cuenta, con la misma regla que ya usaba el botón del cartel
 * de solo imagen: `x` e `y` de 0 a 100 sobre el espacio libre del anuncio,
 * así ninguna pieza se sale aunque el anuncio cambie de ancho.
 *
 *  · `imagen_tam`: alto de la imagen, en % del alto útil del anuncio.
 *  · `texto_ancho`: ancho del bloque de texto, en % del ancho del anuncio.
 *
 * Las tarjetas que ya existían se acomodan a su diseño anterior: imagen a la
 * izquierda y el texto a su lado, o al revés si la imagen iba a la derecha.
 * El botón de la tarjeta pasa a ubicarse también, debajo del texto.
 */
export class AnuncioPosicionable1757003900000 implements MigrationInterface {
  name = 'AnuncioPosicionable1757003900000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE anuncios_portal
        ADD COLUMN imagen_x smallint NOT NULL DEFAULT 0,
        ADD COLUMN imagen_y smallint NOT NULL DEFAULT 50,
        ADD COLUMN imagen_tam smallint NOT NULL DEFAULT 55,
        ADD COLUMN texto_x smallint NOT NULL DEFAULT 50,
        ADD COLUMN texto_y smallint NOT NULL DEFAULT 10,
        ADD COLUMN texto_ancho smallint NOT NULL DEFAULT 72,
        ADD CONSTRAINT ck_anuncio_portal_imagen_x CHECK (imagen_x BETWEEN 0 AND 100),
        ADD CONSTRAINT ck_anuncio_portal_imagen_y CHECK (imagen_y BETWEEN 0 AND 100),
        ADD CONSTRAINT ck_anuncio_portal_imagen_tam CHECK (imagen_tam BETWEEN 20 AND 100),
        ADD CONSTRAINT ck_anuncio_portal_texto_x CHECK (texto_x BETWEEN 0 AND 100),
        ADD CONSTRAINT ck_anuncio_portal_texto_y CHECK (texto_y BETWEEN 0 AND 100),
        ADD CONSTRAINT ck_anuncio_portal_texto_ancho CHECK (texto_ancho BETWEEN 20 AND 100)
    `);

    /* Las tarjetas de antes: el botón iba debajo del texto. */
    await q.query(`
      UPDATE anuncios_portal
         SET boton_x = 15, boton_y = 100
       WHERE diseno = 'tarjeta' AND posicion_imagen <> 'derecha'
    `);
    await q.query(`
      UPDATE anuncios_portal
         SET imagen_x = 100, texto_x = 0, boton_x = 0, boton_y = 100
       WHERE diseno = 'tarjeta' AND posicion_imagen = 'derecha'
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE anuncios_portal
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_texto_ancho,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_texto_y,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_texto_x,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_imagen_tam,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_imagen_y,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_imagen_x,
        DROP COLUMN IF EXISTS texto_ancho,
        DROP COLUMN IF EXISTS texto_y,
        DROP COLUMN IF EXISTS texto_x,
        DROP COLUMN IF EXISTS imagen_tam,
        DROP COLUMN IF EXISTS imagen_y,
        DROP COLUMN IF EXISTS imagen_x
    `);
  }
}
