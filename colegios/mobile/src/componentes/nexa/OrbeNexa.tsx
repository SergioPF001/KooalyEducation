import { Image } from 'expo-image';

/**
 * El mismo orbe animado del portal web, empaquetado para reproducirse en iOS y Android.
 * `quieto` muestra un cuadro fijo: es el que lleva cada mensaje del chat, para
 * que una conversación larga no tenga una animación por respuesta.
 */
export function OrbeNexa({ tamano = 34, quieto = false }: { tamano?: number; quieto?: boolean }) {
  return (
    <Image
      source={quieto ? require('../../../assets/nexa/nexa-icono-quieto.webp') : require('../../../assets/nexa/nexa-icono.webp')}
      style={{ width: tamano, height: tamano }}
      contentFit="contain"
      autoplay={!quieto}
      accessibilityLabel="Nexa"
    />
  );
}
