import type { MigrationInterface, QueryRunner } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';

/**
 * Deja cada año lectivo abierto con sus cuatro bimestres.
 *
 * En la base había años con solo el I Bimestre vigente: el II, el III y el IV
 * estaban dados de baja —en una misma limpieza, junto con varias
 * asignaciones—, aunque todavía colgaban de ellos actividades y notas. Sin
 * esos periodos, las pantallas de notas solo podían registrar en el I y lo
 * demás quedaba inalcanzable.
 *
 * Por cada número del 1 al 4 que no tenga un periodo vigente:
 *  · si hay uno dado de baja, se restaura el más reciente —vuelven con él sus
 *    actividades y sus notas—;
 *  · si nunca existió, se crea con las fechas del año escolar peruano, las
 *    mismas que usa la semilla de arranque.
 */
const BIMESTRES = [
  { numero: 1, nombre: 'I Bimestre', inicia: '03-01', termina: '05-10' },
  { numero: 2, nombre: 'II Bimestre', inicia: '05-13', termina: '07-19' },
  { numero: 3, nombre: 'III Bimestre', inicia: '08-05', termina: '10-11' },
  { numero: 4, nombre: 'IV Bimestre', inicia: '10-14', termina: '12-20' },
];

export class RestaurarBimestres1757002200000 implements MigrationInterface {
  name = 'RestaurarBimestres1757002200000';

  async up(q: QueryRunner): Promise<void> {
    const anios = (await q.query(
      `SELECT id, anio FROM anios_lectivos
        WHERE eliminado_en IS NULL AND estado <> 'cerrado'`,
    )) as { id: string; anio: number }[];

    for (const anio of anios) {
      for (const b of BIMESTRES) {
        const vigente = (await q.query(
          `SELECT 1 FROM periodos
            WHERE anio_lectivo_id = $1 AND numero = $2 AND eliminado_en IS NULL`,
          [anio.id, b.numero],
        )) as unknown[];
        if (vigente.length > 0) continue;

        const [borrado] = (await q.query(
          `SELECT id FROM periodos
            WHERE anio_lectivo_id = $1 AND numero = $2
            ORDER BY eliminado_en DESC NULLS LAST
            LIMIT 1`,
          [anio.id, b.numero],
        )) as { id: string }[];
        if (borrado) {
          await q.query(
            `UPDATE periodos SET eliminado_en = NULL, actualizado_en = now()
              WHERE id = $1`,
            [borrado.id],
          );
        } else {
          await q.query(
            `INSERT INTO periodos (id, anio_lectivo_id, numero, nombre, inicia_en, termina_en)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              uuidv7(),
              anio.id,
              b.numero,
              b.nombre,
              `${anio.anio}-${b.inicia}`,
              `${anio.anio}-${b.termina}`,
            ],
          );
        }
      }
    }
  }

  /* No se deshace: volver a dar de baja los bimestres dejaría otra vez notas
     y actividades sin periodo al que pertenecer. */
  async down(): Promise<void> {}
}
