import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * El difuminado de color de la tarjeta de la cartelera, a gusto del colegio.
 *
 *  · `fondo_color`: `#rrggbb`. Nulo es el azul del proyecto, que se aclara
 *    en el tema oscuro como el resto del acento.
 *  · `fondo_intensidad`: opacidad del color en su foco, 0–100.
 *  · `fondo_alcance`: hasta dónde llega, en % del ancho del anuncio.
 *  · `fondo_suavidad`: 0 es un borde marcado; 100 se funde desde el foco.
 *  · `fondo_x`, `fondo_y`: dónde nace el color, 0–100 en cada eje.
 *
 * Los valores de omisión reproducen el difuminado que ya tenía la tarjeta:
 * azul, desde la esquina de abajo a la derecha hasta la mitad del anuncio.
 */
export class FondoDeAnuncio1757004000000 implements MigrationInterface {
  name = 'FondoDeAnuncio1757004000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE anuncios_portal
        ADD COLUMN fondo_color varchar(7) NULL,
        ADD COLUMN fondo_intensidad smallint NOT NULL DEFAULT 30,
        ADD COLUMN fondo_alcance smallint NOT NULL DEFAULT 50,
        ADD COLUMN fondo_suavidad smallint NOT NULL DEFAULT 100,
        ADD COLUMN fondo_x smallint NOT NULL DEFAULT 100,
        ADD COLUMN fondo_y smallint NOT NULL DEFAULT 80,
        ADD CONSTRAINT ck_anuncio_portal_fondo_color CHECK (fondo_color ~* '^#[0-9a-f]{6}$'),
        ADD CONSTRAINT ck_anuncio_portal_fondo_intensidad CHECK (fondo_intensidad BETWEEN 0 AND 100),
        ADD CONSTRAINT ck_anuncio_portal_fondo_alcance CHECK (fondo_alcance BETWEEN 10 AND 100),
        ADD CONSTRAINT ck_anuncio_portal_fondo_suavidad CHECK (fondo_suavidad BETWEEN 0 AND 100),
        ADD CONSTRAINT ck_anuncio_portal_fondo_x CHECK (fondo_x BETWEEN 0 AND 100),
        ADD CONSTRAINT ck_anuncio_portal_fondo_y CHECK (fondo_y BETWEEN 0 AND 100)
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE anuncios_portal
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_fondo_y,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_fondo_x,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_fondo_suavidad,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_fondo_alcance,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_fondo_intensidad,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_fondo_color,
        DROP COLUMN IF EXISTS fondo_y,
        DROP COLUMN IF EXISTS fondo_x,
        DROP COLUMN IF EXISTS fondo_suavidad,
        DROP COLUMN IF EXISTS fondo_alcance,
        DROP COLUMN IF EXISTS fondo_intensidad,
        DROP COLUMN IF EXISTS fondo_color
    `);
  }
}
