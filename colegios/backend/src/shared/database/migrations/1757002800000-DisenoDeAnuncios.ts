import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cómo se dibuja un anuncio de la cartelera, y para quién.
 *
 *  · `diseno`: `tarjeta` —imagen, título, texto y botón— o `imagen`, un
 *    cartel que es solo la imagen, a todo el ancho, con enlace opcional.
 *  · `posicion_imagen`: en la tarjeta, la imagen va a la izquierda, a la
 *    derecha o de fondo detrás del texto.
 *  · Los anuncios son los mismos para alumnos y docentes: se quita
 *    `audiencias`. Por eso también cae la regla de botón y enlace juntos: un
 *    cartel de solo imagen tiene enlace pero no texto de botón. La regla
 *    queda en el servicio, que sabe de qué diseño se trata.
 */
export class DisenoDeAnuncios1757002800000 implements MigrationInterface {
  name = 'DisenoDeAnuncios1757002800000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE anuncios_portal
        ADD COLUMN diseno varchar(10) NOT NULL DEFAULT 'tarjeta',
        ADD COLUMN posicion_imagen varchar(10) NOT NULL DEFAULT 'izquierda',
        ADD CONSTRAINT ck_anuncio_portal_diseno CHECK (diseno IN ('tarjeta', 'imagen')),
        ADD CONSTRAINT ck_anuncio_portal_posicion
          CHECK (posicion_imagen IN ('izquierda', 'derecha', 'fondo')),
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_boton,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_audiencias,
        DROP COLUMN IF EXISTS audiencias
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE anuncios_portal
        ADD COLUMN audiencias varchar(20)[] NOT NULL
          DEFAULT ARRAY['alumnos','docentes']::varchar(20)[],
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_posicion,
        DROP CONSTRAINT IF EXISTS ck_anuncio_portal_diseno,
        DROP COLUMN IF EXISTS posicion_imagen,
        DROP COLUMN IF EXISTS diseno
    `);
  }
}
