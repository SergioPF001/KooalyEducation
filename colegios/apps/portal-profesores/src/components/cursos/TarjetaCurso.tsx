import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import { estaFinalizado, rutaCurso, type Curso } from "../../data/cursos";

/**
 * Tarjeta de curso, con la misma anatomía que la del portal de alumnos:
 * franja de estado, título, avance y un pie separado por una línea. Sin banda
 * de foto ni descripción. El canto lo dibuja un filete gris delgado, sin
 * sombra en reposo.
 *
 * `tarjeta-realce` es el gesto compartido del portal: sube un par de píxeles y
 * baja una sombra más marcada mientras el mouse está encima, y se desactiva
 * solo si el sistema pide menos movimiento.
 *
 * Lo que en el portal de alumnos es «quién dicta el curso» acá es «a quiénes
 * se lo dicta»: el pie lleva la cantidad de matriculados, que es el otro lado
 * de la misma relación.
 */
export default function TarjetaCurso({ curso }: { curso: Curso }) {
  const finalizado = estaFinalizado(curso);

  return (
    <Link
      to={rutaCurso(curso.id)}
      className="tarjeta-realce group flex flex-col rounded-3xl border border-outline-variant bg-surface p-4 outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {/* Estado */}
      <div className="flex min-h-6 items-center justify-between gap-2">
        <span className="flex h-[26px] shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-low px-3 text-xs font-semibold leading-3 text-on-surface-variant">
          {finalizado ? "Finalizado" : "En dictado"}
        </span>
      </div>

      {/* Título */}
      <h3 className="line-clamp-2 pt-2.5 text-[18px] font-semibold leading-[23.4px] text-on-surface">
        {curso.titulo}
      </h3>

      {/* Avance — empuja el pie al fondo para que todas las tarjetas cierren igual */}
      <div className="mt-auto flex flex-col gap-2.5 pt-5">
        <p className="text-xs font-medium leading-4 text-on-surface">
          {finalizado ? "Completado" : `Dictado ${curso.progreso}%`}
        </p>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container">
          <div
            className="h-full rounded-full bg-action transition-[width] duration-500 ease-out"
            style={{ width: `${curso.progreso}%` }}
          />
        </div>
      </div>

      {/* Pie: a cuántos alumnos se dicta */}
      <div className="pt-6">
        <div className="flex items-center gap-1.5 border-t border-outline-variant/70 pt-[18px]">
          <Users
            size={16}
            strokeWidth={1.33}
            className="shrink-0 text-on-surface-variant"
          />
          <span className="truncate text-sm font-medium leading-[21px] text-on-surface-variant">
            {curso.matriculados} alumnos · {curso.horario}
          </span>
        </div>
      </div>
    </Link>
  );
}
