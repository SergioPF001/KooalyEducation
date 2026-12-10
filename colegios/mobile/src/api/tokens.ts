import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Dónde viven los tokens en el teléfono.
 *
 * En la web los dos JWT van en cookies `HttpOnly` que JavaScript no puede
 * leer. Una app nativa no tiene ese recurso, así que se reparte así:
 *
 *  · El token de **refresco** —el que dura días— va al almacén cifrado del
 *    sistema: Keychain en iOS, Keystore en Android. Nunca a AsyncStorage, que
 *    es texto plano en el disco.
 *
 *  · El token de **acceso** —quince minutos— vive solo en memoria. Al abrir
 *    la app se pide uno nuevo con el de refresco, igual que hace la web al
 *    cargar la página.
 */
const CLAVE_REFRESCO = 'kooaly.sesion.refresco';

/* Solo en este dispositivo y tras el primer desbloqueo: no viaja en copias de
   seguridad a otro teléfono, pero el refresco funciona con la pantalla
   bloqueada, que es cuando llegan las notificaciones. */
const OPCIONES: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

let acceso: { token: string; venceEn: number } | null = null;

/* `expo start --web` sirve solo para revisar pantallas: el navegador no tiene
   almacén seguro, así que ahí el refresco se queda en memoria y se pierde al
   recargar. Nunca se publica la app como web. */
const enWeb = Platform.OS === 'web';
let refrescoEnMemoria: string | null = null;

export interface ParDeTokens {
  tokenAcceso: string;
  /** Segundos de vida del acceso, como los da el servidor. */
  expiraAccesoEn: number;
  tokenRefresco: string;
}

/**
 * Guarda un par recién emitido.
 *
 * El refresco se escribe antes de soltar el acceso: el servidor ya rotó el
 * anterior, y si la app se cerrara justo ahora con el viejo en disco, el
 * siguiente arranque lo reutilizaría y el backend revocaría la sesión entera
 * por reutilización de token.
 */
export async function guardarTokens(par: ParDeTokens): Promise<void> {
  if (enWeb) refrescoEnMemoria = par.tokenRefresco;
  else await SecureStore.setItemAsync(CLAVE_REFRESCO, par.tokenRefresco, OPCIONES);
  acceso = {
    token: par.tokenAcceso,
    venceEn: Date.now() + par.expiraAccesoEn * 1000,
  };
}

export async function leerRefresco(): Promise<string | null> {
  if (enWeb) return refrescoEnMemoria;
  return SecureStore.getItemAsync(CLAVE_REFRESCO, OPCIONES);
}

export function tokenAcceso(): string | null {
  return acceso?.token ?? null;
}

/** ¿Vence el acceso en menos de `margenMs`? Sin acceso, también. */
export function accesoPorVencer(margenMs = 30_000): boolean {
  return !acceso || acceso.venceEn - Date.now() < margenMs;
}

export async function borrarTokens(): Promise<void> {
  acceso = null;
  refrescoEnMemoria = null;
  if (!enWeb) await SecureStore.deleteItemAsync(CLAVE_REFRESCO, OPCIONES);
}
