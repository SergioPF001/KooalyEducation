import type { EstiloCategoria } from "../../data/foro";

/**
 * Etiqueta de categoría: glifo y rótulo. Una materia va sobre el pastel de su
 * color; un tipo de hilo, en gris y sin fondo. La comparten la tarjeta del
 * listado y la cabecera del post, así que un mismo tema se ve igual en las dos.
 *
 * El estilo llega resuelto desde el catálogo —`useCategoriasForo().estiloDe`—,
 * porque el color de una materia depende de su lugar entre las demás.
 */
export default function EtiquetaCategoria({
  nombre,
  estilo,
}: {
  nombre: string;
  estilo: EstiloCategoria;
}) {
  const { Icono, clase } = estilo;

  return (
    <span
      className={`flex shrink-0 items-center gap-1.5 rounded-full py-1 text-[13px] font-medium leading-4 ${
        clase.includes("bg-transparent") ? "px-1" : "px-2.5"
      } ${clase}`}
    >
      <Icono size={13} strokeWidth={2} className="shrink-0" />
      {nombre}
    </span>
  );
}
