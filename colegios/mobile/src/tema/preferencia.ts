import { useSyncExternalStore } from 'react';
import { Appearance, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * El tema que eligió la persona: claro u oscuro.
 *
 * Sin elección previa se toma una vez la apariencia actual del teléfono. Las
 * preferencias antiguas «sistema» se migran a ese mismo valor fijo.
 *
 * Se lee de forma síncrona al cargar el módulo: el primer cuadro ya sale con
 * el tema elegido, sin un destello del otro.
 */
export type PreferenciaTema = 'claro' | 'oscuro';

const CLAVE = 'kooaly.tema';
const enWeb = Platform.OS === 'web';

function leer(): PreferenciaTema {
  try {
    const guardada = enWeb
      ? globalThis.localStorage?.getItem(CLAVE)
      : SecureStore.getItem(CLAVE);
    if (guardada === 'claro' || guardada === 'oscuro') return guardada;
    const inicial = Appearance.getColorScheme() === 'dark' ? 'oscuro' : 'claro';
    guardar(inicial);
    return inicial;
  } catch {
    return Appearance.getColorScheme() === 'dark' ? 'oscuro' : 'claro';
  }
}

function guardar(valor: PreferenciaTema): void {
  try {
    if (enWeb) globalThis.localStorage?.setItem(CLAVE, valor);
    else SecureStore.setItem(CLAVE, valor);
  } catch {
    /* Sin almacenamiento la elección vale hasta cerrar la app. */
  }
}

/**
 * Lo elegido manda también sobre el teclado, las alertas y los selectores del
 * sistema: con `setColorScheme` iOS y Android los pintan del mismo modo que la
 * app. En la web bastan los colores propios.
 */
function aplicar(valor: PreferenciaTema): void {
  if (enWeb) return;
  Appearance.setColorScheme(valor === 'claro' ? 'light' : 'dark');
}

let actual = leer();
aplicar(actual);

const oyentes = new Set<() => void>();

const suscribir = (avisar: () => void) => {
  oyentes.add(avisar);
  return () => oyentes.delete(avisar);
};

export function usePreferenciaTema(): PreferenciaTema {
  return useSyncExternalStore(suscribir, () => actual, () => actual);
}

export function elegirTema(valor: PreferenciaTema): void {
  if (valor === actual) return;
  actual = valor;
  guardar(valor);
  aplicar(valor);
  for (const avisar of oyentes) avisar();
}
