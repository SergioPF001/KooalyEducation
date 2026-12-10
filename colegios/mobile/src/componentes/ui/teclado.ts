import { Platform } from 'react-native';

/** iOS sigue el dedo; Android cierra el teclado al comenzar a desplazar. */
export const MODO_OCULTAR_TECLADO = Platform.OS === 'ios' ? 'interactive' : 'on-drag';
