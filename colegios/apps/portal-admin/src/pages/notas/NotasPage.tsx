import AppShell from '../../components/layout/AppShell'
import ExploradorAlumnos from '../../components/academico/ExploradorAlumnos'
import PanelBoleta, { PanelBoletaVacio } from '../../components/boleta/PanelBoleta'

/* ────────────────────────────────────────────────────────────
   Notas y Libretas: aulas, alumnos y, a la derecha, la boleta
   del alumno elegido con su descarga en PDF.
   ──────────────────────────────────────────────────────────── */

export default function NotasPage() {
  return (
    <AppShell title="Control Académico / Notas y Libretas" bare>
      <ExploradorAlumnos
        titulo="Notas y Libretas"
        descripcion="Elegí un aula y luego al alumno para ver y descargar su boleta."
      >
        {alumno =>
          alumno ? (
            /* Sin `key` a propósito: el bimestre elegido se mantiene al pasar
               de un alumno a otro, que es como se emiten las boletas de un
               aula entera —el mismo bimestre, alumno por alumno—. */
            <PanelBoleta alumnoId={alumno.alumnoId} nombre={alumno.nombre} salon={alumno.aula} />
          ) : (
            <PanelBoletaVacio />
          )
        }
      </ExploradorAlumnos>
    </AppShell>
  )
}
