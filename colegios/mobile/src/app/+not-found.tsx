import { Redirect } from 'expo-router';

/**
 * Cualquier dirección que la app no conoce —un enlace viejo, `kooaly://admin`
 * o la ruta de un portal que aquí no existe— vuelve al inicio, que decide.
 */
export default function NoEncontrada() {
  return <Redirect href="/" />;
}
