import { Fragment } from "react";

/** Neutraliza lo que en una expresión regular significaría otra cosa. */
const escapar = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Pinta el texto marcando los tramos que coinciden con lo buscado. Se compara
 * sin distinguir mayúsculas, igual que los filtros de la mensajería, y el
 * resaltado va en ámbar para que se lea tanto sobre la burbuja blanca como
 * sobre la azul.
 */
export default function Resaltado({
  texto,
  termino,
}: {
  texto: string;
  termino?: string;
}) {
  const buscado = termino?.trim();
  if (!buscado) return <>{texto}</>;

  const tramos = texto.split(new RegExp(`(${escapar(buscado)})`, "gi"));

  return (
    <>
      {tramos.map((tramo, i) =>
        // Los índices impares son las coincidencias: el separador de `split`
        // con grupo de captura las deja siempre en el medio.
        i % 2 === 1 ? (
          <mark
            key={i}
            className="rounded-sm bg-warning-container px-0.5 font-semibold text-on-warning-container"
          >
            {tramo}
          </mark>
        ) : (
          <Fragment key={i}>{tramo}</Fragment>
        ),
      )}
    </>
  );
}
