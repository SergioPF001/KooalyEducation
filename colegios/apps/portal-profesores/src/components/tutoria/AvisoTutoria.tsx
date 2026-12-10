import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useEstadoTutoria } from "../../datos/tutoria";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/**
 * El aviso de comentarios de tutoría, arriba de Calificaciones.
 *
 * Aparece solo si el docente es tutor de un aula **y** faltan siete días o
 * menos para el cierre del periodo en curso. Las dos cosas las responde el
 * servidor: la segunda sale de una bandera de Redis que calcula un trabajo de
 * medianoche, así que abrir Calificaciones no hace ninguna cuenta de fechas.
 *
 * Tiene la forma de las tarjetas de actividad del panel del docente —el
 * cuadro con la fecha a la izquierda, en el tono de «por vencer»—, porque es
 * eso: una tarea con fecha de cierre.
 */
export default function AvisoTutoria() {
  const { estado } = useEstadoTutoria();
  if (!estado?.tutor || !estado.ventana) return null;

  const { ventana, aulas } = estado;
  const [, mes, dia] = ventana.terminaEn.split("-").map(Number);
  const alumnos = aulas.reduce((s, a) => s + a.alumnos, 0);
  const escritos = aulas.reduce((s, a) => s + a.escritos, 0);
  const avance = alumnos ? Math.round((escritos / alumnos) * 100) : 0;
  const completo = alumnos > 0 && escritos >= alumnos;
  const faltan =
    ventana.diasRestantes === 0
      ? "Cierra hoy"
      : ventana.diasRestantes === 1
        ? "Falta 1 día"
        : `Faltan ${ventana.diasRestantes} días`;

  return (
    <Link
      to="/calificaciones/tutoria"
      className="group flex flex-wrap items-center gap-4 rounded-2xl bg-surface p-4 shadow-sm outline-none transition-[box-shadow,background-color] duration-200 hover:bg-surface-container-low hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.12),0_2px_6px_-2px_rgba(0,0,0,0.08)] focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-container-lowest"
    >
      {/* Cierre del periodo */}
      <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-warning-container text-on-warning-container">
        <span className="text-lg font-bold leading-5">{dia}</span>
        <span className="text-[9px] font-bold uppercase leading-3 tracking-wide">
          {MESES[mes - 1]}
        </span>
      </span>

      {/* Qué hay que hacer */}
      <span className="flex min-w-[240px] flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-bold leading-5 text-on-surface transition-colors group-hover:text-primary">
            Comentarios de tutoría · {ventana.nombre}
          </span>
          <span
            className={`rounded-md px-2 py-0.5 text-[10px] font-bold leading-4 ${
              completo
                ? "bg-success-container text-on-success-container"
                : "bg-warning-container text-on-warning-container"
            }`}
          >
            {completo ? "Completo" : faltan}
          </span>
        </span>
        <span className="text-[13px] font-medium leading-5 text-on-surface-variant">
          Escribí la retroalimentación de cada alumno de{" "}
          {aulas.map((a) => a.nombre).join(" y ")} para su libreta del {ventana.nombre}.
        </span>
      </span>

      {/* Avance y acción */}
      <span className="flex shrink-0 items-center gap-4">
        <span className="flex w-[120px] flex-col gap-1.5">
          <span className="text-[11px] font-semibold text-on-surface-variant">
            {escritos} de {alumnos} escritos
          </span>
          <span className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
            <span
              className={`block h-full rounded-full transition-[width] duration-500 ${
                completo ? "bg-success" : "bg-primary"
              }`}
              style={{ width: `${avance}%` }}
            />
          </span>
        </span>
        <span className="flex h-9 items-center gap-2 rounded-[7px] bg-action px-4 text-sm font-semibold leading-5 text-on-action shadow-xs transition-colors group-hover:bg-action-hover">
          {completo ? "Revisar" : "Escribir comentarios"}
          <ArrowRight size={16} strokeWidth={2} />
        </span>
      </span>
    </Link>
  );
}
