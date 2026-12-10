import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** Oculta los accesos flotantes mientras se escribe o se busca en una pantalla. */
export function useTecladoVisible() {
  const [visible, setVisible] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const mostrar = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const ocultar = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => {
      mostrar.remove();
      ocultar.remove();
    };
  }, []);
  return visible;
}
