import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { ErrorApi } from '@/api/errores';
import { useSesion } from '@/sesion/ProveedorSesion';
import { usePupilos, type Hijo } from './index';

/**
 * El hijo que se está mirando (`ChildProvider` de la web).
 *
 * Todo el portal se lee desde él, así que lo decide un solo lugar: el
 * selector de la barra superior lo cambia y cada pantalla lo lee. La elección
 * se guarda por cuenta —abrir la app vuelve al último hijo— y, si ese hijo ya
 * no está en la lista, cae en el primero.
 */
interface EstadoHijo {
  hijos: Hijo[];
  hijo: Hijo | null;
  /** El id del activo, o null mientras la lista llega. */
  hijoId: string | null;
  elegir: (id: string) => void;
  cargando: boolean;
  error: ErrorApi | null;
  recargar: () => void;
}

const Contexto = createContext<EstadoHijo | null>(null);

const enWeb = Platform.OS === 'web';
const claveDe = (usuarioId: string) => `kooaly.hijo.${usuarioId}`;

function leerElegido(usuarioId: string | undefined): string | null {
  if (!usuarioId) return null;
  try {
    return (enWeb ? globalThis.sessionStorage?.getItem(claveDe(usuarioId)) : SecureStore.getItem(claveDe(usuarioId))) ?? null;
  } catch {
    return null;
  }
}

function guardarElegido(usuarioId: string | undefined, id: string): void {
  if (!usuarioId) return;
  try {
    if (enWeb) globalThis.sessionStorage?.setItem(claveDe(usuarioId), id);
    else SecureStore.setItem(claveDe(usuarioId), id);
  } catch {
    /* Sin almacenamiento la elección dura lo que dure la app abierta. */
  }
}

export function ProveedorHijo({ children }: { children: ReactNode }) {
  const { usuario } = useSesion();
  const { hijos, cargando, error, recargar } = usePupilos();
  const [elegido, setElegido] = useState(() => leerElegido(usuario?.id));

  const hijo = hijos.find((h) => h.id === elegido) ?? hijos[0] ?? null;

  const elegir = useCallback(
    (id: string) => {
      setElegido(id);
      guardarElegido(usuario?.id, id);
    },
    [usuario?.id],
  );

  const valor = useMemo<EstadoHijo>(
    () => ({ hijos, hijo, hijoId: hijo?.id ?? null, elegir, cargando, error, recargar }),
    [hijos, hijo, elegir, cargando, error, recargar],
  );

  return <Contexto value={valor}>{children}</Contexto>;
}

export function useHijo(): EstadoHijo {
  const estado = use(Contexto);
  if (!estado) throw new Error('useHijo necesita <ProveedorHijo> por encima');
  return estado;
}
