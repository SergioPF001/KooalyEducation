import { useLayoutEffect, useState } from "react";

/* ────────────────────────────────────────────────────────────
   Ayudas de los exploradores que no son componentes.

   Viven aparte de `explorador.tsx` porque un módulo que exporta
   componentes y otras cosas a la vez rompe el refresco en
   caliente de Vite: al tocarlo se recarga la página entera en
   lugar de sustituir solo el componente.
   ──────────────────────────────────────────────────────────── */

/** Bandas de los avatares: cuatro acentos de la paleta, un tono por persona. */
export const degradados = [
  "from-[#2D6EF0] to-[#5C8FF5]",
  "from-[#5B54E8] to-[#7C5CFF]",
  "from-[#0E9F6E] to-[#22C58B]",
  "from-[#0E8FA5] to-[#22B8D4]",
];

/**
 * Hash corto y estable; reparte los degradados de los avatares.
 *
 * Va con `degradados` porque nunca se usa sin él: el tinte de un retrato sale
 * del nombre, no de su posición en la lista, para que no cambie de color al
 * filtrar o al llegar alguien nuevo.
 */
export function semillaTexto(texto: string): number {
  let h = 0;
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) >>> 0;
  return h;
}

export function iniciales(nombre: string): string {
  return nombre
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/**
 * Mide cuántas columnas resolvió `auto-fill` en la cuadrícula. El tamaño de
 * página se calcula con eso, así ninguna fila queda a medio llenar.
 */
export function useColumnas() {
  const [grid, setGrid] = useState<HTMLDivElement | null>(null);
  const [columnas, setColumnas] = useState(0);

  useLayoutEffect(() => {
    if (!grid) return;
    const medir = () =>
      setColumnas(
        getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean)
          .length,
      );
    medir();
    const observer = new ResizeObserver(medir);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [grid]);

  return { refGrid: setGrid, columnas };
}

/** Filas que se reparten el alto del panel, con un piso para pantallas bajas. */
export function estiloFilas(
  filas: number,
  minimo: number,
): React.CSSProperties {
  return {
    gridAutoRows: `minmax(${minimo}px, calc((100% - ${filas - 1}rem) / ${filas}))`,
  };
}
