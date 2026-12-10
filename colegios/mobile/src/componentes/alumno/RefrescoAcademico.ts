import { createContext, use, useEffect, type RefObject } from 'react';

/** El gesto de recargar de Inicio se delega a la sección que está a la vista. */
export const ContextoRefrescoAcademico = createContext<RefObject<() => void> | null>(null);

export function useRefrescoAcademico(recargar: () => void) {
  const refrescoRef = use(ContextoRefrescoAcademico);
  useEffect(() => {
    if (!refrescoRef) return;
    refrescoRef.current = recargar;
    return () => {
      refrescoRef.current = () => {};
    };
  }, [refrescoRef, recargar]);
}
