import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTecladoVisible } from '@/componentes/navegacion/useTecladoVisible';
import { PreguntaleNexa } from './PreguntaleNexa';

/** En la portada del curso solo aparece Nexa; las pestañas quedan en Inicio. */
export function PieNexa() {
  const { bottom } = useSafeAreaInsets();
  const tecladoVisible = useTecladoVisible();
  if (tecladoVisible) return null;
  return (
    <View style={[s.pie, { paddingBottom: Math.max(bottom, 16) }]}>
      <PreguntaleNexa />
    </View>
  );
}

const s = StyleSheet.create({
  pie: { paddingHorizontal: 24, paddingTop: 12 },
});
