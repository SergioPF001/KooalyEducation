import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Dónde está la API.
 *
 * Es la misma que usan los portales web —`/api/v1`—; la app no tiene backend
 * propio. Se toma de `EXPO_PUBLIC_API_URL` y, en desarrollo, si falta, de la
 * IP con que Expo sirve el proyecto: es la de la PC donde corre el backend, y
 * vale desde un teléfono físico, el emulador de Android o el simulador de iOS,
 * donde `localhost` sería el propio dispositivo.
 */
function resolverApi(): string {
  const configurada = process.env.EXPO_PUBLIC_API_URL;
  if (configurada) return configurada.replace(/\/$/, '');

  const anfitrion = Constants.expoConfig?.hostUri?.split(':')[0];
  if (__DEV__ && anfitrion) return `http://${anfitrion}:3000/api/v1`;
  // La vista web de Expo no publica hostUri; usa el mismo equipo que la sirve.
  if (__DEV__ && Platform.OS === 'web' && typeof window !== 'undefined') {
    return `http://${window.location.hostname}:3000/api/v1`;
  }

  throw new Error(
    'Falta EXPO_PUBLIC_API_URL: la app no sabe a qué API conectarse.',
  );
}

export const API_URL = resolverApi();

/**
 * El servidor sin el prefijo de la API: el socket va en su propio namespace
 * del mismo origen. Se recorta con texto y no con `new URL(...).origin`, que
 * React Native no implementa completo.
 */
export const ORIGEN_API = API_URL.replace(/\/api\/v\d+$/, '');
