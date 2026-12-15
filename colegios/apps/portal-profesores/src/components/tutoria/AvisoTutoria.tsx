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
 * Tiene la forma de una entrega del horario: una tarjeta celeste, sin borde,
 * con el cuadro de la fecha de cierre a la izquierda —porque es eso: una
 * tarea con fecha— y etiquetas pequeñas sobre blanco translúcido. Vive dentro
 * de Calificaciones, que define sus tonos (`calificaciones.css`).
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
      className="calificaciones-aviso group flex flex-wrap items-center gap-4 rounded-[8px] bg-[var(--cal-celeste)] p-3 outline-none transition-[filter] duration-150 hover:brightness-[.98] focus-visible:ring-2 focus-visible:ring-primary dark:hover:brightness-[1.12]"
    >
      {/* Cierre del periodo */}
      <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[7px] bg-[var(--cal-etiqueta)] text-primary">
        <span className="text-base font-semibold leading-5">{dia}</span>
        <span className="text-[9px] font-semibold uppercase leading-3 tracking-wide">
          {MESES[mes - 1]}
        </span>
      </span>

      {/* Qué hay que hacer */}
      <span className="flex min-w-[240px] flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-medium leading-[19px] text-on-surface transition-colors group-hover:text-primary">
            Comentarios de tutoría · {ventana.nombre}
          </span>
          <span className="rounded-full bg-[var(--cal-etiqueta)] px-[7px] py-px text-[10px] font-semibold leading-4 text-on-surface">
            {completo ? "Completo" : faltan}
          </span>
        </span>
        <span className="text-[11px] leading-[17px] text-on-surface-variant">
          Escribí la retroalimentación de cada alumno de{" "}
          {aulas.map((a) => a.nombre).join(" y ")} para su libreta del {ventana.nombre}.
        </span>
      </span>

      {/* Avance y acción */}
      <span className="flex shrink-0 items-center gap-4">
        <span className="flex w-[120px] flex-col gap-1.5">
          <span className="text-[11px] text-on-surface-variant tabular-nums">
            <span className="font-medium text-on-surface">{escritos} de {alumnos}</span> escritos
          </span>
          <span className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--cal-etiqueta)]">
            <span
              className="block h-full rounded-full bg-[var(--cal-celeste-punto)] transition-[width] duration-500"
              style={{ width: `${avance}%` }}
            />
          </span>
        </span>
        <span className="flex h-8 items-center gap-1.5 rounded-[8px] bg-action px-3.5 text-[12px] font-semibold leading-5 text-on-action transition-colors group-hover:bg-action-hover">
          {completo ? "Revisar" : "Escribir comentarios"}
          <ArrowRight size={14} strokeWidth={2} />
        </span>
      </span>
    </Link>
  );
}
