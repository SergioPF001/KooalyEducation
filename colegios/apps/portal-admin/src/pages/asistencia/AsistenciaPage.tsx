import AppShell from '../../components/layout/AppShell'
import ExploradorAlumnos from '../../components/academico/ExploradorAlumnos'
import CalendarioAsistencia from '../../components/academico/CalendarioAsistencia'
import { BotonQrAlumno, BotonQrAula } from '../../components/asistencia/BotonesQr'

/* ────────────────────────────────────────────────────────────
   Asistencia: aulas, alumnos y, en el panel de la derecha, el
   calendario del alumno elegido con sus marcas de cada día.
   Desde acá salen también las credenciales QR con las que la
   app registra la asistencia: la del alumno o las del aula.
   ──────────────────────────────────────────────────────────── */

export default function AsistenciaPage() {
  return (
    <AppShell title="Control Académico / Asistencia" bare>
      <ExploradorAlumnos
        titulo="Asistencia"
        descripcion="Elegí un aula y luego al alumno para revisar su calendario de asistencia."
        autoElegir
        acciones={({ alumno, aula, alumnos }) => (
          <>
            <BotonQrAlumno key={alumno?.id ?? 'ninguno'} alumno={alumno} />
            <BotonQrAula aula={aula} alumnos={alumnos} />
          </>
        )}
      >
        {alumno => <CalendarioAsistencia alumno={alumno} />}
      </ExploradorAlumnos>
    </AppShell>
  )
}
