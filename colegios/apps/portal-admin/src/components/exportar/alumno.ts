import { api } from '@kooaly/api'
import { informeEstadoCuenta, informeReporteAlumno } from './informes'

/* Los informes de un alumno piden sus datos al momento de exportar: desde la
   lista no están cargados, y así el archivo sale con lo último del servidor. */

type Alumno = { nombre: string; email: string; aula: string; matriculaId: string }

export async function reporteDeAlumno(alumno: Alumno) {
  const [cuenta, pagos] = await Promise.all([
    api.estadoCuenta(alumno.matriculaId),
    api.historialPagos(alumno.matriculaId),
  ])
  return informeReporteAlumno(alumno, cuenta, pagos)
}

export async function estadoDeCuenta(alumno: Alumno) {
  return informeEstadoCuenta(alumno, await api.estadoCuenta(alumno.matriculaId))
}
