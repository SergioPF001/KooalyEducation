import { createContext, useContext } from "react";
import type { ErrorApi } from "@kooaly/api";
import type { Hijo, HijoId } from "../data/hijos";

/** El id del hijo activo; nulo mientras no ha llegado la lista. */
export type ChildId = HijoId;

export interface ChildContextValue {
  selectedChildId: ChildId | null;
  setSelectedChildId: (id: ChildId) => void;
  /** Los hijos a cargo, tal como los devuelve el backend. */
  hijos: Hijo[];
  /** El activo ya resuelto; nulo mientras carga o si no hay ninguno. */
  hijoActivo: Hijo | null;
  cargando: boolean;
  error: ErrorApi | null;
  recargar: () => void;
}

/**
 * El contexto y su hook viven aparte del proveedor: un módulo que exporta a la
 * vez un componente y otras cosas rompe el refresco en caliente de Vite, que
 * solo sabe reemplazar módulos cuyo único contenido son componentes.
 */
export const ChildContext = createContext<ChildContextValue | null>(null);

/** Lanza si se usa fuera del proveedor, en vez de devolver un valor a medias. */
export function useChild(): ChildContextValue {
  const ctx = useContext(ChildContext);
  if (!ctx) throw new Error("useChild debe usarse dentro de <ChildProvider>");
  return ctx;
}
