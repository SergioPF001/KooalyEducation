import { Text } from 'react-native';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * Marca dentro de un texto lo que se está buscando, sin distinguir mayúsculas
 * ni tildes (`Resaltado` de la web). Va dentro de un `<Texto>`.
 */
export function Resaltado({ texto, termino }: { texto: string; termino?: string }) {
  const { c } = useTema();
  const q = termino?.trim();
  if (!q) return <>{texto}</>;

  /* Sin tildes y sin cambiar el largo: «é» pasa a «e», así las posiciones
     encontradas sirven para cortar el texto original. */
  const plano = (s: string) =>
    Array.from(s, (letra) => {
      const base = letra.normalize('NFD').replace(/[̀-ͯ]/g, '');
      return base.length === letra.length ? base : letra;
    })
      .join('')
      .toLowerCase();
  const fuente = plano(texto);
  const buscado = plano(q);
  const partes: { trozo: string; marca: boolean }[] = [];
  let desde = 0;
  for (let i = fuente.indexOf(buscado); i !== -1 && buscado; i = fuente.indexOf(buscado, desde)) {
    if (i > desde) partes.push({ trozo: texto.slice(desde, i), marca: false });
    partes.push({ trozo: texto.slice(i, i + buscado.length), marca: true });
    desde = i + buscado.length;
  }
  if (desde < texto.length) partes.push({ trozo: texto.slice(desde), marca: false });

  return (
    <>
      {partes.map((p, i) =>
        p.marca ? (
          <Text key={i} style={{ backgroundColor: c.warningContainer, color: c.onWarningContainer, fontFamily: FUENTE.seminegrita }}>
            {p.trozo}
          </Text>
        ) : (
          <Text key={i}>{p.trozo}</Text>
        ),
      )}
    </>
  );
}
