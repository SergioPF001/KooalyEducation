export const DIAS_AGENDA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const

export function sumarDiasAgenda(fecha: Date, cantidad: number) {
  const resultado = new Date(fecha)
  resultado.setDate(resultado.getDate() + cantidad)
  resultado.setHours(0, 0, 0, 0)
  return resultado
}

export function semanaAgenda(fecha: Date) {
  const lunes = sumarDiasAgenda(fecha, -((fecha.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, indice) => sumarDiasAgenda(lunes, indice))
}

export const mismaFechaAgenda = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

export function etiquetaSemanaAgenda(fechas: readonly Date[]) {
  const opciones = { day: 'numeric', month: 'short' } as const
  return `${fechas[0].toLocaleDateString('es-PE', opciones)} – ${fechas[6].toLocaleDateString('es-PE', opciones)}`
}
