/**
 * Une clases condicionales. Equivalente mínimo al `cn` de shadcn, sin
 * arrastrar clsx ni tailwind-merge: el portal no tiene componentes que
 * necesiten resolver conflictos entre utilidades de Tailwind.
 */
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
