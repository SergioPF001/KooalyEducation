// Plan y lección de muestra para fotografiar la página real del alumno.
const contenido = [
  { tipo: 'parrafo', texto: 'Una función relaciona cada valor de entrada con un único valor de salida. Podemos representarla con una tabla, una expresión o una gráfica.' },
  { tipo: 'subtitulo', texto: '¿Cómo reconocemos una función?' },
  { tipo: 'parrafo', texto: 'Observa cómo cambia la variable dependiente cuando elegimos distintos valores de x. En esta clase aprenderás a interpretar esa relación y a resolver problemas cercanos a tu vida diaria.' },
  { tipo: 'lista', items: ['Identifica las variables de una situación.', 'Organiza los valores en una tabla.', 'Representa los pares ordenados en el plano cartesiano.'] },
]
const lecciones = [
  { id: 'leccion-1', titulo: 'Introducción a las funciones', estado: 'completada', unidad: 'Unidad 1 · Funciones', contenido },
  { id: 'leccion-2', titulo: 'Dominio y rango', estado: 'pendiente', unidad: 'Unidad 1 · Funciones', contenido: [] },
  { id: 'leccion-3', titulo: 'Representación gráfica', estado: 'pendiente', unidad: 'Unidad 1 · Funciones', contenido: [] },
]
const curso = { id: 'matematica', titulo: 'Álgebra y Funciones', progreso: 84, plan: [{ tipo: 'modulo', modulo: { id: 'unidad-1', numero: 1, titulo: 'Funciones y sus representaciones', lecciones } }] }
const listo = { cargando: false, error: null, recargar() {} }
export const useCursoDetalle = () => ({ ...listo, curso, noExiste: false, refrescandoTemario: false, recargarTemario() {}, recargarAnuncios() {} })
export const useLeccion = () => ({ ...listo, contenido })
