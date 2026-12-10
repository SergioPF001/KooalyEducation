/**
 * Vocabulario y cálculos de las aulas.
 *
 * Las aulas, sus cursos y sus tutores salen del backend (`useAulasPanel`); acá
 * quedan los tres niveles y los dos turnos, que son del colegio y no cambian,
 * el tono con que se pinta cada nivel y el orden en que se listan.
 */

export type Nivel = 'Inicial' | 'Primaria' | 'Secundaria'
export type Turno = 'Mañana' | 'Tarde'

/** Los niveles, en el orden en que los recorre un colegio. */
export const NIVELES: Nivel[] = ['Inicial', 'Primaria', 'Secundaria']

/** Pastel de cada nivel; acompaña al nombre del aula en las tarjetas. */
export const tonoNivel: Record<Nivel, string> = {
  Inicial: 'bg-area-artes-container text-area-artes',
  Primaria: 'bg-area-ciencias-container text-area-ciencias',
  Secundaria: 'bg-area-matematicas-container text-area-matematicas',
}

/**
 * El grado a partir del nombre del aula: «5.º B» → «5.º».
 *
 * El nombre lo arma el servidor juntando grado y letra, así que quitar la
 * última palabra devuelve el grado sin necesidad de otro campo.
 */
export function gradoDeAula(nombre: string) {
  return nombre.split(' ').slice(0, -1).join(' ') || nombre
}

/**
 * Orden del listado: por nivel, después por nombre.
 *
 * Dentro del nivel se compara con `localeCompare` numérico para que «10.º» no
 * caiga entre «1.º» y «2.º», que es lo que hace el orden alfabético.
 */
export function compararAulas(
  a: { nivel: Nivel; nombre: string },
  b: { nivel: Nivel; nombre: string }
) {
  const porNivel = NIVELES.indexOf(a.nivel) - NIVELES.indexOf(b.nivel)
  return porNivel !== 0 ? porNivel : a.nombre.localeCompare(b.nombre, 'es', { numeric: true })
}
