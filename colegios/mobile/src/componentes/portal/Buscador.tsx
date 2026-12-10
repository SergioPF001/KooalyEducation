import { Pressable, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * El campo de búsqueda redondo de los portales. `relleno` es el de la
 * mensajería (`bg-surface-container`); sin él, el de notas (`bg-surface` con
 * borde).
 */
export function Buscador({
  valor,
  alCambiar,
  placeholder,
  relleno = false,
  style,
  autoFocus = false,
}: {
  valor: string;
  alCambiar: (texto: string) => void;
  placeholder: string;
  relleno?: boolean;
  style?: StyleProp<ViewStyle>;
  autoFocus?: boolean;
}) {
  const { c } = useTema();
  return (
    <View
      style={[
        estilos.caja,
        {
          backgroundColor: relleno ? c.surfaceContainer : c.surface,
          borderColor: c.outlineVariant,
        },
        style,
      ]}
    >
      <Search size={16} strokeWidth={2} color={c.onSurfaceVariant} />
      <TextInput
        value={valor}
        autoFocus={autoFocus}
        onChangeText={alCambiar}
        placeholder={placeholder}
        placeholderTextColor={c.onSurfaceVariant}
        accessibilityLabel={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={[estilos.campo, { color: c.onSurface }]}
      />
      {valor.length > 0 && (
        <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" hitSlop={10} onPress={() => alCambiar('')}>
          <X size={16} strokeWidth={2} color={c.onSurfaceVariant} />
        </Pressable>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
  },
  campo: { flex: 1, fontFamily: FUENTE.normal, fontSize: 14, paddingVertical: 10 },
});
