import { useState } from 'react';
import { useSesion } from '@/sesion/ProveedorSesion';

/**
 * Lo que leen igual el portal del alumno y el del docente: la cuenta en
 * sesión, el instante de la pantalla y cómo se cuenta una antigüedad. En la
 * web cada portal tiene su copia en `datos/index.ts`; aquí vive una sola.
 */

/** El instante en que se montó la pantalla: estable entre renders. */
export function useAhora(): Date {
  const [ahora] = useState(() => new Date());
  return ahora;
}

/** URL legible a partir del nombre del curso. */
export function slugDe(nombre: string): string {
  return nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export interface Cuenta {
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  iniciales: string;
  email: string;
  avatar: string | null;
}

export function useCuenta(): Cuenta {
  const { usuario } = useSesion();
  const nombre = usuario?.nombres ?? '';
  const apellido = usuario?.apellidos ?? '';
  const nombreCompleto = `${nombre} ${apellido}`.trim();
  return {
    nombre,
    apellido,
    nombreCompleto,
    iniciales:
      nombreCompleto
        .split(' ')
        .slice(0, 2)
        .map((p) => p[0] ?? '')
        .join('')
        .toUpperCase() || '?',
    email: usuario?.email ?? '',
    avatar: usuario?.avatarUrl ?? null,
  };
}

/** Antigüedad legible: «hace 3 h», «hace 2 d». */
export function hace(iso: string, ahora: Date): string {
  const minutos = Math.round((ahora.getTime() - new Date(iso).getTime()) / 60000);
  if (minutos < 1) return 'recién';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  if (dias < 30) return `hace ${dias} d`;
  return new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
}
