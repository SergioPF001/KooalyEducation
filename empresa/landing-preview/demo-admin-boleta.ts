// Boleta ficticia para la vista pública del componente real.
const cuatro = <T,>(valor: T) => [valor, valor, valor, valor]
const datos = {
  institucion: { tipo: 'INSTITUCIÓN EDUCATIVA PRIVADA', nombre: 'Colegio de muestra', director: 'Ana Torres', escudo: null },
  anio: 2026, nivel: 'Secundaria', bimestre: 4,
  periodos: { cantidad: 4, singular: 'Bimestre', plural: 'Bimestres' },
  alumno: { codigo: 'A000024', apellidos: 'Flores', nombres: 'Sofía', salon: '3.º de secundaria A', orden: 2 },
  areas: [
    { nombre: 'MATEMÁTICA', situacionFinal: 'A', asignaturas: [{ nombre: 'ÁLGEBRA Y FUNCIONES', competencias: [
      { descripcion: 'Resuelve problemas de cantidad', notas: ['A', 'A', 'AD', 'A'] },
      { descripcion: 'Resuelve problemas de regularidad, equivalencia y cambio', notas: ['A', 'A', 'A', 'AD'] },
    ] }] },
    { nombre: 'COMUNICACIÓN', situacionFinal: 'A', asignaturas: [{ nombre: 'COMUNICACIÓN', competencias: [
      { descripcion: 'Lee diversos tipos de textos escritos', notas: cuatro('A') },
      { descripcion: 'Se comunica oralmente en su lengua materna', notas: ['A', 'AD', 'A', 'A'] },
    ] }] },
    { nombre: 'CIENCIA Y TECNOLOGÍA', situacionFinal: 'A', asignaturas: [{ nombre: 'CIENCIA Y TECNOLOGÍA', competencias: [
      { descripcion: 'Indaga mediante métodos científicos', notas: cuatro('A') },
    ] }] },
  ],
  conducta: ['Desarrollo conductual', 'Presentación y aseo', 'Asistencia', 'CONDUCTA'].map(concepto => ({ concepto, notas: cuatro('A'), final: 'A' })),
  asistencia: [
    { concepto: 'Presente', valores: [42, 41, 43, 39], total: 165 },
    { concepto: 'Tardanza Injustificada', valores: ['-', 1, '-', 1], total: 2 },
    { concepto: 'Tardanza Justificada', valores: cuatro('-'), total: '-' },
    { concepto: 'Falta Injustificada', valores: ['-', '-', 1, '-'], total: 1 },
    { concepto: 'Falta Justificada', valores: cuatro('-'), total: '-' },
  ],
  comentarios: ['Buen desempeño académico.', 'Participa activamente en clase.', 'Continúa progresando.', 'Excelente trabajo durante el año.'],
  firmas: { tutora: 'Lucía Ramírez Vega', director: 'Ana Torres' },
}
export const useDatosBoleta = () => ({ datos, bimestre: 4, disponibles: [1, 2, 3, 4], total: 4, rotulo: { singular: 'Bimestre', plural: 'Bimestres' }, cargando: false, refrescando: false, error: null, recargar() {}, alumnosDelAula: [{ alumnoId: 'alumno-1', nombre: 'Sofía Flores' }], cargarDatosDeAlumno: async () => datos, listoParaLote: true })
