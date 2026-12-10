import { v7 as uuidv7 } from 'uuid';

/**
 * El grupo de mensajería de cada aula.
 *
 * Cada aula tiene una conversación de tipo `grupo` —con el nombre del aula,
 * «5.º de secundaria B»— donde están sus alumnos matriculados y su tutor. La
 * liga es `contexto_tipo = 'aula'` y `contexto_id`: así se encuentra el grupo
 * sin guardar su id en el aula, y el aula no sabe nada de mensajería.
 *
 * Esta función deja el grupo como tiene que estar, sea cual sea el cambio que
 * la disparó: la llaman los eventos de aulas y de matrículas, y la migración
 * que crea los grupos de las aulas que ya existían. Es idempotente —correrla
 * dos veces no cambia nada la segunda— y se serializa por aula con un candado
 * de transacción, así dos eventos del mismo aula no crean dos grupos.
 *
 * Quien sale del aula sale del grupo con `salio_en`: deja de verlo y de
 * escribir, pero el historial queda, y si vuelve se lo reincorpora.
 */

type Consultor = {
  query: (sql: string, parametros?: unknown[]) => Promise<unknown>;
};

export type CambioDeGrupo = {
  conversacionId: string | null;
  /** Usuarios cuya lista de chats cambió: entraron, salieron o cambió el título. */
  afectados: string[];
};

export async function sincronizarGrupoDeAula(
  gestor: Consultor,
  aulaId: string,
): Promise<CambioDeGrupo> {
  await gestor.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
    `grupo-aula:${aulaId}`,
  ]);

  const [aula] = (await gestor.query(
    `SELECT a.id, a.eliminado_en IS NOT NULL AS eliminada,
            g.nombre || ' ' || a.letra AS nombre
       FROM aulas a JOIN grados g ON g.id = a.grado_id
      WHERE a.id = $1`,
    [aulaId],
  )) as { id: string; eliminada: boolean; nombre: string }[];

  const [grupo] = (await gestor.query(
    `SELECT id, titulo FROM conversaciones
      WHERE contexto_tipo = 'aula' AND contexto_id = $1 AND eliminado_en IS NULL
      LIMIT 1`,
    [aulaId],
  )) as { id: string; titulo: string | null }[];

  const activos = async (conversacionId: string) =>
    (
      (await gestor.query(
        `SELECT usuario_id FROM conversacion_participantes
          WHERE conversacion_id = $1 AND salio_en IS NULL`,
        [conversacionId],
      )) as { usuario_id: string }[]
    ).map((f) => f.usuario_id);

  /* Aula eliminada: el grupo se retira con ella. */
  if (!aula || aula.eliminada) {
    if (!grupo) return { conversacionId: null, afectados: [] };
    const afectados = await activos(grupo.id);
    await gestor.query(
      `UPDATE conversaciones SET eliminado_en = now(), actualizado_en = now()
        WHERE id = $1`,
      [grupo.id],
    );
    return { conversacionId: grupo.id, afectados };
  }

  let conversacionId = grupo?.id;
  let tituloCambio = false;
  if (!conversacionId) {
    conversacionId = uuidv7();
    await gestor.query(
      `INSERT INTO conversaciones (id, tipo, titulo, contexto_tipo, contexto_id)
       VALUES ($1, 'grupo', $2, 'aula', $3)`,
      [conversacionId, aula.nombre, aulaId],
    );
  } else if (grupo?.titulo !== aula.nombre) {
    /* Cambió la letra o el grado del aula: el grupo lleva su nombre nuevo. */
    await gestor.query(
      `UPDATE conversaciones SET titulo = $2, actualizado_en = now() WHERE id = $1`,
      [conversacionId, aula.nombre],
    );
    tituloCambio = true;
  }

  /* Quiénes deben estar: los alumnos con matrícula activa y el tutor. */
  const deseados = new Set(
    (
      (await gestor.query(
        `SELECT u.id
           FROM matriculas m
           JOIN alumnos al ON al.id = m.alumno_id
           JOIN usuarios u ON u.id = al.usuario_id AND u.eliminado_en IS NULL
          WHERE m.aula_id = $1 AND m.estado = 'activa' AND m.eliminado_en IS NULL
         UNION
         SELECT u.id
           FROM aulas a
           JOIN docentes d ON d.id = a.tutor_docente_id
           JOIN usuarios u ON u.id = d.usuario_id AND u.eliminado_en IS NULL
          WHERE a.id = $1`,
        [aulaId],
      )) as { id: string }[]
    ).map((f) => f.id),
  );

  const presentes = await activos(conversacionId);
  const entran = [...deseados].filter((id) => !presentes.includes(id));
  const salen = presentes.filter((id) => !deseados.has(id));

  for (const usuarioId of entran) {
    /* Si ya estuvo y había salido, vuelve con la misma fila. */
    await gestor.query(
      `INSERT INTO conversacion_participantes (id, conversacion_id, usuario_id)
       VALUES ($1, $2, $3)
       ON CONFLICT ON CONSTRAINT uq_participante
       DO UPDATE SET salio_en = NULL, archivada = false, eliminado_en = NULL,
                     actualizado_en = now()`,
      [uuidv7(), conversacionId, usuarioId],
    );
  }
  if (salen.length > 0) {
    await gestor.query(
      `UPDATE conversacion_participantes
          SET salio_en = now(), actualizado_en = now()
        WHERE conversacion_id = $1 AND usuario_id = ANY($2::uuid[])`,
      [conversacionId, salen],
    );
  }

  const afectados = tituloCambio
    ? [...new Set([...deseados, ...salen])]
    : [...entran, ...salen];
  return { conversacionId, afectados };
}
