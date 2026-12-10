import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { FUENTE } from '@/tema/tema';

const DURACION = 1500;
const DESFASE = 55;

/** La misma onda de letras de la web; respeta la preferencia de movimiento reducido. */
export function TextoOruga({ texto, color }: { texto: string; color: string }) {
  const fase = useSharedValue(0);
  const reducirMovimiento = useReducedMotion();

  useEffect(() => {
    if (reducirMovimiento) return;
    fase.value = withRepeat(withTiming(DURACION, { duration: DURACION, easing: Easing.linear }), -1);
    return () => cancelAnimation(fase);
  }, [fase, reducirMovimiento]);

  if (reducirMovimiento) {
    return <Text style={[estilos.letra, { color }]}>{texto}</Text>;
  }

  return (
    <View accessible accessibilityRole="text" accessibilityLabel={texto} style={estilos.fila}>
      {Array.from(texto, (letra, indice) => (
        <Letra key={indice} letra={letra} indice={indice} color={color} fase={fase} />
      ))}
    </View>
  );
}

function Letra({ letra, indice, color, fase }: { letra: string; indice: number; color: string; fase: SharedValue<number> }) {
  const animacion = useAnimatedStyle(() => {
    const avance = (((fase.value - indice * DESFASE) % DURACION + DURACION) % DURACION) / DURACION;
    return {
      opacity: interpolate(avance, [0, 0.25, 0.55, 1], [0.65, 1, 0.65, 0.65], Extrapolation.CLAMP),
      transform: [{ translateY: interpolate(avance, [0, 0.25, 0.55, 1], [0, -4, 0, 0], Extrapolation.CLAMP) }],
    };
  }, [indice]);

  return (
    <Animated.Text accessible={false} importantForAccessibility="no" style={[estilos.letra, { color }, animacion]}>
      {letra === ' ' ? '\u00a0' : letra}
    </Animated.Text>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', paddingTop: 4 },
  letra: { fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 },
});
