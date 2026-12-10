import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';

/**
 * La píldora de opciones (`PillOpciones`): el fondo se desliza hasta la
 * elegida en vez de encenderse y apagarse. Todas las columnas miden lo mismo.
 */
export function OpcionesPildora<T extends string>({
  opciones,
  valor,
  alCambiar,
  etiqueta,
}: {
  opciones: readonly { id: T; label: string }[];
  valor: T;
  alCambiar: (valor: T) => void;
  etiqueta: string;
}) {
  const { c, oscuro } = useTema();
  const [ancho, setAncho] = useState(0);
  const indice = Math.max(opciones.findIndex((o) => o.id === valor), 0);
  const [desplazamiento] = useState(() => new Animated.Value(indice));
  const columna = ancho > 0 ? (ancho - 6) / opciones.length : 0;

  useEffect(() => {
    Animated.timing(desplazamiento, {
      toValue: indice,
      duration: 300,
      easing: Easing.bezier(0.34, 1.28, 0.64, 1),
      useNativeDriver: true,
    }).start();
  }, [indice, desplazamiento]);

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={etiqueta}
      onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
      style={[estilos.caja, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainer }]}
    >
      {columna > 0 && (
        <Animated.View
          style={[
            estilos.pulgar,
            {
              width: columna,
              borderColor: c.outlineVariant,
              backgroundColor: c.surface,
              boxShadow: oscuro ? undefined : '0 1px 2px rgba(16,24,40,0.04)',
              transform: [{ translateX: Animated.multiply(desplazamiento, columna) }],
            },
          ]}
        />
      )}
      {opciones.map(({ id, label }) => {
        const elegida = id === valor;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: elegida }}
            onPress={() => alCambiar(id)}
            style={estilos.opcion}
          >
            <Texto
              numberOfLines={1}
              style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: elegida ? c.onSurface : c.onSurfaceVariant }}
            >
              {label}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { height: 38, flexDirection: 'row', alignItems: 'center', borderRadius: 19, borderWidth: 1, padding: 3 },
  pulgar: { position: 'absolute', top: 3, bottom: 3, left: 3, borderRadius: 16, borderWidth: 1 },
  opcion: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
