import { PantallaForo } from '@/componentes/foro/PantallaForo';

/** El foro del aula: el mismo en los dos portales (`ForoPage`). */
export default function Foro() {
  return <PantallaForo portal="docente" />;
}
