import { Esqueleto, ZonaEsqueleto } from "@kooaly/api";
import { estiloArea } from "../../data/areas";
import { useHorario } from "../../datos";

/**
 * Anchos de las píldoras de mentira mientras llegan los cursos.
 *
 * Distintos entre sí porque los nombres de los cursos también lo son: seis
 * cápsulas idénticas se leen como una barra de progreso, no como una cinta de
 * etiquetas. Están fijos —y no sorteados— para que el latido no las haga
 * cambiar de tamaño en cada render.
 */
const ANCHOS = ["w-32", "w-24", "w-40", "w-28", "w-36", "w-24"];

type Props = {
  /** Curso marcado; es el título del curso, que es lo que viaja en la búsqueda. */
  activo?: string;
  /** Pulsar una etiqueta filtra por ese curso; volver a pulsarla lo quita. */
  onElegir?: (curso: string) => void;
};

/**
 * Cinta de los cursos que cursa el alumno. La pista lleva dos veces la misma
 * lista y se desplaza media pista: al terminar la primera copia, la segunda
 * queda exactamente donde arrancó, así el bucle no tiene costura.
 *
 * Se frena al pasar el mouse y al tabular dentro, que es lo que hace que se
 * pueda leer y pulsar una etiqueta sin perseguirla.
 */
export default function CarruselCursos({ activo, onElegir }: Props) {
  const { cursos: cursosAlumno, cargando } = useHorario();

  /* La cinta no se anima mientras no haya cursos: con la pista vacía el
     desplazamiento no tendría nada que mover, y con las píldoras grises
     moverlas sería marear. */
  if (cargando && cursosAlumno.length === 0) {
    return (
      <ZonaEsqueleto
        que="tus cursos"
        className="flex w-full items-center gap-2.5 overflow-hidden py-1.5"
      >
        {ANCHOS.map((ancho, i) => (
          <Esqueleto key={i} className={`h-[30px] ${ancho} rounded-full`} />
        ))}
      </ZonaEsqueleto>
    );
  }

  return (
    <div
      className="marquee w-full"
      role="group"
      aria-label="Tus cursos"
      style={{
        ["--marquee-duracion" as string]: `${cursosAlumno.length * 5}s`,
      }}
    >
      <div className="marquee-pista py-1.5">
        {[0, 1].map((copia) => (
          <ul
            key={copia}
            /* La copia de atrás no se anuncia dos veces al lector de pantalla. */
            aria-hidden={copia === 1}
            className="flex shrink-0 items-center gap-2.5 pr-2.5"
          >
            {cursosAlumno.map((curso) => {
              /* Acá el glifo va sin teñir: la etiqueta ya es un bloque de
                 color y dos colores encima se pelean. */
              const { Icono } = estiloArea(curso.area);
              const marcado = activo === curso.titulo;

              return (
                <li key={`${copia}-${curso.id}`}>
                  <button
                    type="button"
                    tabIndex={copia === 1 ? -1 : undefined}
                    aria-pressed={marcado}
                    title={`${curso.titulo} · ${curso.area}`}
                    onClick={() => onElegir?.(marcado ? "" : curso.titulo)}
                    /* Dos estados: en reposo, fondo claro con un filete gris
                       fino y texto oscuro; elegida o con el mouse encima, el
                       pastel azul del portal con el texto azul y sin filete. */
                    className={`group/etiqueta flex items-center gap-2 whitespace-nowrap rounded-full px-2.5 py-2 text-[11px] font-semibold leading-[14px] outline-none transition-[background-color,color,box-shadow] focus-visible:ring-2 focus-visible:ring-primary ${
                      marcado
                        ? "bg-primary-container text-primary"
                        : "bg-surface text-on-surface shadow-[0_0_0_1px_var(--color-outline-variant)_inset] hover:bg-primary-container hover:text-primary hover:shadow-none"
                    }`}
                  >
                    <Icono
                      size={16}
                      strokeWidth={2}
                      className={`shrink-0 transition-colors ${
                        marcado
                          ? "text-primary"
                          : "text-on-surface group-hover/etiqueta:text-primary"
                      }`}
                    />
                    {curso.titulo}
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </div>
  );
}
