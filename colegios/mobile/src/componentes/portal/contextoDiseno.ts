import { createContext } from 'react';
export const ContextoDisenoPortal = createContext<'docente' | 'apoderado' | null>(null);
export const ContextoIntegrado = createContext(false);
