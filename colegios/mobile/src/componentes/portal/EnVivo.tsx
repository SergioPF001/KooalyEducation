import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';

/**
 * El punto que late (`animate-ping`): el halo exterior se expande y se
 * desvanece; el punto se queda quieto. Sin latido si el sistema pide menos
 * movimiento.
 */
export function PuntoLatiendo({ color, tamano = 7 }: { color: string; tamano?: number }) {
  const [avance] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let animacion: Animated.CompositeAnimation | null = null;
    let vigente = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reducir) => {
      if (!vigente || reducir) return;
      animacion = Animated.loop(
        Animated.timing(avance, { toValue: 1, duration: 1000, useNativeDriver: true }),
      );
      animacion.start();
    });
    return () => {
      vigente = false;
      animacion?.stop();
    };
  }, [avance]);

  return (
    <View style={{ width: tamano, height: tamano }}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: tamano / 2,
            backgroundColor: color,
            opacity: avance.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
            transform: [{ scale: avance.interpolate({ inputRange: [0, 1], outputRange: [1, 2] }) }],
          },
        ]}
      />
      <View style={{ width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: color }} />
    </View>
  );
}

/** El distintivo de clase en curso: rojo, con el punto latiendo (`TagEnVivo`). */
export function EtiquetaEnVivo() {
  const { c } = useTema();
  return (
    <View style={[estilos.etiqueta, { backgroundColor: c.error }]}>
      <PuntoLatiendo color={c.onError} />
      <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 12, lineHeight: 14, color: c.onError }}>En vivo</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  etiqueta: {
    height: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 13,
  },
});
