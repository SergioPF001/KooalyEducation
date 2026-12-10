import { NOTA_MAXIMA } from '../data/calificaciones'

/* ────────────────────────────────────────────────────────────
   Las notas que el docente escribió y todavía no guardó, en su
   navegador.

   Una nota guardada ya no se puede cambiar, así que el docente
   las va cargando con calma y aprieta «Guardar» al final. Hasta
   entonces quedan acá: si cierra la pestaña, sale del portal o
   se le apaga la computadora, al volver siguen donde las dejó.

    · Una clave por docente: en una computadora compartida, cada
      uno ve solo lo suyo.
    · Por grupo —curso, sección y bimestre—, igual que la tabla.
    · Lo que se guarda en el sistema sale de acá; lo que falló se
      queda para reintentar.
    · Un grupo que no se toca en 30 días se descarta: no tiene
      sentido recuperar notas de hace meses.
    · Si el navegador no deja guardar (modo privado, espacio
      lleno), la tabla funciona igual, solo que sin recuperar.
   ──────────────────────────────────────────────────────────── */

/** Notas todavía no enviadas al servidor, por alumno y criterio. */
export type Borrador = Record<string, Record<string, number>>

interface Grupo {
  notas: Borrador
  /** Cuándo cambió por última vez: para descartar lo abandonado. */
  actualizado: string
}

interface Guardado {
  version: 1
  grupos: Record<string, Grupo>
}

const DIAS_DE_VIDA = 30
const VIDA_MS = DIAS_DE_VIDA * 24 * 60 * 60 * 1000

const claveDe = (usuarioId: string) => `kooaly:notas-sin-guardar:${usuarioId}`

const esNota = (n: unknown): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= NOTA_MAXIMA

function leerGuardado(usuarioId: string): Guardado {
  try {
    const crudo = window.localStorage.getItem(claveDe(usuarioId))
    const datos = crudo ? (JSON.parse(crudo) as Partial<Guardado>) : null
    if (datos?.version === 1 && datos.grupos && typeof datos.grupos === 'object') {
      return { version: 1, grupos: datos.grupos }
    }
  } catch {
    /* Sin acceso o con datos rotos: se empieza de cero. */
  }
  return { version: 1, grupos: {} }
}

/**
 * Los borradores del docente, por grupo. Descarta lo vencido y cualquier
 * valor que no sea una nota válida —alguien pudo tocar el almacenamiento—.
 */
export function leerBorradores(usuarioId: string): Record<string, Borrador> {
  const { grupos } = leerGuardado(usuarioId)
  const limite = Date.now() - VIDA_MS
  const resultado: Record<string, Borrador> = {}
  for (const [clave, grupo] of Object.entries(grupos)) {
    if (!grupo || Date.parse(grupo.actualizado) < limite) continue
    const notas: Borrador = {}
    for (const [alumnoId, fila] of Object.entries(grupo.notas ?? {})) {
      const limpia: Record<string, number> = {}
      for (const [criterioId, nota] of Object.entries(fila ?? {})) {
        if (esNota(nota)) limpia[criterioId] = nota
      }
      if (Object.keys(limpia).length) notas[alumnoId] = limpia
    }
    if (Object.keys(notas).length) resultado[clave] = notas
  }
  return resultado
}

/**
 * Guarda los borradores del docente. Un grupo que no cambió conserva su
 * fecha —si no, nunca vencería—; uno vacío se borra; sin ninguno, se borra
 * la clave entera.
 */
export function escribirBorradores(usuarioId: string, borradores: Record<string, Borrador>): void {
  try {
    const anterior = leerGuardado(usuarioId).grupos
    const ahora = new Date().toISOString()
    const grupos: Record<string, Grupo> = {}
    for (const [clave, notas] of Object.entries(borradores)) {
      if (!Object.values(notas).some(fila => Object.keys(fila).length)) continue
      const previo = anterior[clave]
      const igual = previo && JSON.stringify(previo.notas) === JSON.stringify(notas)
      grupos[clave] = { notas, actualizado: igual ? previo.actualizado : ahora }
    }
    if (Object.keys(grupos).length) {
      window.localStorage.setItem(claveDe(usuarioId), JSON.stringify({ version: 1, grupos }))
    } else {
      window.localStorage.removeItem(claveDe(usuarioId))
    }
  } catch {
    /* Modo privado o sin espacio: la tabla sigue andando sin recuperar. */
  }
}
