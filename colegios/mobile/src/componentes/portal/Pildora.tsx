import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';

/**
 * Píldora de filtro: apagada con borde y texto gris; encendida con el
 * contenedor de marca y el texto en el acento (`HomePage` de alumnos).
 */
export function Pildora({
  activa,
  onPress,
  children,
  delante,
}: {
  activa: boolean;
  onPress: () => void;
  children: string;
  /** Algo antes del rótulo: el punto latiendo de «En vivo». */
  delante?: ReactNode;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: activa }}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.pildora,
        activa
          ? { backgroundColor: c.primaryContainer, borderColor: c.primaryContainer }
          : {
              borderColor: c.outlineVariant,
              backgroundColor: pressed ? c.surfaceContainer : 'transparent',
            },
      ]}
    >
      {delante}
      <Texto
        style={{
          fontFamily: FUENTE.seminegrita,
          fontSize: 13,
          lineHeight: 16,
          color: activa ? c.primary : c.onSurfaceVariant,
        }}
      >
        {children}
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  pildora: {
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 17,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
