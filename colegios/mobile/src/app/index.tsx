import { Redirect, type Href } from 'expo-router';
import type { PortalMovil } from '@/sesion/roles';
import { useSesion } from '@/sesion/ProveedorSesion';

const INICIO: Record<PortalMovil, Href> = {
  alumno: '/alumno',
  docente: '/docente',
  apoderado: '/apoderado',
};

/**
 * El ancla de la navegación: cada vez que un guardia expulsa a alguien de un
 * flujo, Expo Router lo trae aquí, y aquí se decide adónde va.
 */
export default function Inicio() {
  const { usuario, portal } = useSesion();

  if (!usuario || !portal) return <Redirect href="/iniciar-sesion" />;
  return <Redirect href={INICIO[portal]} />;
}
