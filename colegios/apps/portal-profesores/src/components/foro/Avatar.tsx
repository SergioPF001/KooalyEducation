import { recurso } from '@kooaly/api'

/**
 * Retrato de quien escribe. El foro no guarda fotos, así que todos llevan el
 * mismo retrato genérico —silueta blanca sobre negro— y quien identifica es
 * el nombre, que va al lado.
 *
 * La imagen es cuadrada y la silueta llega hasta el borde inferior: el
 * `rounded-full` la recorta en disco sin que asome fondo bajo el cuerpo.
 */
export default function Avatar({
  nombre,
  tam = 26,
}: {
  nombre: string;
  tam?: number;
}) {
  return (
    <img
      src={recurso('/avatar-foro.png')}
      alt=""
      title={nombre}
      width={tam}
      height={tam}
      style={{ width: tam, height: tam }}
      className="shrink-0 rounded-full object-cover"
    />
  );
}
