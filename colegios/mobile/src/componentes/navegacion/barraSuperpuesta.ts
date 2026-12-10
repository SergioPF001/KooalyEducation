import { createContext } from 'react';
import { Platform } from 'react-native';

/** Altura que ocupan las pestañas superpuestas sobre el contenido en iOS. */
export const ContextoBarraSuperpuesta = createContext(0);

export const alturaBarra = (margenInferior: number) => 58 + margenInferior;
export const espacioBarraSuperpuesta = (margenInferior: number) =>
  Platform.OS === 'ios' ? alturaBarra(margenInferior) : 0;
