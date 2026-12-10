import { Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';
import { PreguntaleNexa } from '@/componentes/nexa/PreguntaleNexa';
import { useTecladoVisible } from './useTecladoVisible';

/** Barra flotante de Android; iOS conserva su material y navegador nativos. */
export function BarraPortal({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { c, oscuro } = useTema();
  const tecladoVisible = useTecladoVisible();
  const pestana = state.routes[state.index]?.name;
  const mostrarNexa = pestana !== 'cuenta' && pestana !== 'horario';
  if (tecladoVisible) return null;
  return (
    <View style={[s.marco, { bottom: Math.max(insets.bottom, 12) + 8 }]} pointerEvents="box-none">
      {mostrarNexa && <PreguntaleNexa />}
      <View
        style={[
          s.barra,
          {
            backgroundColor: c.surface,
            borderColor: c.outlineVariant,
            boxShadow: oscuro ? '0 8px 32px rgba(0,0,0,0.35)' : '0 8px 32px rgba(20,30,45,0.10)',
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key]!;
          const selected = state.index === index;
          const color = selected ? c.primary : c.onSurface;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={options.tabBarAccessibilityLabel ?? options.title ?? route.name}
              accessibilityState={{ selected }}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!selected && !event.defaultPrevented) navigateToTab(route.key);
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [
                s.item,
                { backgroundColor: selected || pressed ? c.surfaceContainer : 'transparent' },
              ]}
            >
              {options.tabBarIcon?.({ focused: selected, color, size: 23 })}
              <Texto
                numberOfLines={1}
                style={{
                  fontFamily: selected ? FUENTE.seminegrita : FUENTE.media,
                  color,
                  fontSize: 10,
                  lineHeight: 16,
                }}
              >
                {options.title ?? route.name}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  marco: { position: 'absolute', left: 16, right: 16, gap: 12 },
  barra: { flexDirection: 'row', borderWidth: 1, borderRadius: 99, padding: 7, minHeight: 72 },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    gap: 3,
    borderRadius: 99,
    paddingVertical: 6,
  },
});
