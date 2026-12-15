// Material ficticio con la forma del temario real del docente.
const listo = { cargando: false, error: null, recargar() {} }
const plan = [
  { id: 'unidad-1', numero: 1, titulo: 'Funciones y sus representaciones', publicado: true, contenidos: [
    { id: 'leccion-1', titulo: 'Introducción a las funciones', tipo: 'clase', publicado: true },
    { id: 'leccion-2', titulo: 'Dominio y rango', tipo: 'clase', publicado: true },
    { id: 'leccion-3', titulo: 'Representación gráfica', tipo: 'clase', publicado: false },
  ], actividades: [] },
  { id: 'unidad-2', numero: 2, titulo: 'Funciones lineales', publicado: false, contenidos: [
    { id: 'leccion-4', titulo: 'Pendiente e intersección', tipo: 'clase', publicado: false },
  ], actividades: [] },
]
const bloques = [
  { clave: 'intro', tipo: 'texto', texto: 'Una función relaciona cada valor de entrada con un único valor de salida. Podemos representarla mediante tablas, expresiones y gráficas.' },
  { clave: 'ejemplo', tipo: 'texto', texto: 'Por ejemplo, si cada cuaderno cuesta S/ 4, el precio total depende de la cantidad que compramos: y = 4x.' },
]
export const useMaterialCurso = () => ({ ...listo, plan, anuncios: [], publicarContenido: async () => {}, publicarActividad: async () => {}, publicarAnuncio: async () => {}, renombrarUnidad: async () => {}, eliminarContenido: async () => {} })
export const useContenidoDe = () => ({ ...listo, datos: bloques, bloques })
export const useCuestionarioDe = () => ({ ...listo, cuestionario: null })
