import { v7 as uuidv7 } from 'uuid';

/**
 * El temario de cada curso tiene una sección por periodo configurado.
 *
 * Al asignar un curso a un aula nacen tantas unidades como periodos tenga su
 * año lectivo —cuatro bimestres, tres trimestres, dos semestres—, y al sumar
 * un periodo desde Configuración cada curso del año recibe la suya. El
 * docente solo le pone título; el rótulo «Bimestre N» sale del número.
 *
 * Solo se agregan las que faltan. `ON CONFLICT` se apoya en `uq_unidad`, que
 * también cuenta las unidades con baja lógica: si el docente quitó una
 * sección, no reaparece sola. Quitar un periodo tampoco borra nada del
 * temario: esa unidad puede tener clases y se queda donde está.
 */

/** El título con que nace la sección; el docente lo cambia desde su temario. */
export const TITULO_SECCION_NUEVA = 'Sin título';

type Consultor = {
  query: (sql: string, parametros?: unknown[]) => Promise<unknown>;
};

export type UnidadCreada = { unidadId: string; asignacionId: string };

export async function asegurarUnidadesPorPeriodo(
  gestor: Consultor,
  alcance: { asignacionId: string } | { anioLectivoId: string },
): Promise<UnidadCreada[]> {
  const [columna, valor] =
    'asignacionId' in alcance
      ? ['a.id', alcance.asignacionId]
      : ['a.anio_lectivo_id', alcance.anioLectivoId];

  const faltantes = (await gestor.query(
    `SELECT a.id AS asignacion_id, p.numero
       FROM asignaciones a
       JOIN periodos p ON p.anio_lectivo_id = a.anio_lectivo_id
                      AND p.eliminado_en IS NULL
      WHERE ${columna} = $1
        AND a.eliminado_en IS NULL
        AND NOT EXISTS (
              SELECT 1 FROM unidades u
               WHERE u.asignacion_id = a.id AND u.numero = p.numero
            )
      ORDER BY a.id, p.numero`,
    [valor],
  )) as { asignacion_id: string; numero: number }[];

  const creadas: UnidadCreada[] = [];
  for (const fila of faltantes) {
    /* El `ON CONFLICT` cubre la carrera con otra petición que la cree entre
       la lectura y esta escritura: la que llega segunda no hace nada. */
    const insertadas = (await gestor.query(
      `INSERT INTO unidades (id, asignacion_id, numero, titulo)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ON CONSTRAINT uq_unidad DO NOTHING
       RETURNING id`,
      [uuidv7(), fila.asignacion_id, fila.numero, TITULO_SECCION_NUEVA],
    )) as { id: string }[];
    const [insertada] = insertadas;
    if (insertada) {
      creadas.push({
        unidadId: insertada.id,
        asignacionId: fila.asignacion_id,
      });
    }
  }
  return creadas;
}
