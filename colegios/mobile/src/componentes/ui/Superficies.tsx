import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { useTema } from '@/tema/tema';
import { Texto } from './Texto';

/**
 * Tarjeta sobre el fondo de la pantalla.
 *
 * Sigue la regla de superficies de los portales: un contorno solo va donde el
 * relleno no separa. Sobre `background` la tarjeta es `surface` sin borde; en
 * claro la separa una sombra suave y en oscuro el escalón de color
 * (`surface-container-low`), que es lo que hace `TARJETA` en la web.
 */
export function Tarjeta({ style, ...resto }: ViewProps) {
  const { c, oscuro, sombra, radio } = useTema();
  return (
    <View
      style={[
        estilos.tarjeta,
        {
          borderRadius: radio.base,
          backgroundColor: oscuro ? c.surfaceContainerLow : c.surface,
          boxShadow: oscuro ? undefined : sombra.sm,
        },
        style,
      ]}
      {...resto}
    />
  );
}

/** Aviso de error: `bg-error-container text-error`, como en el acceso web. */
export function AvisoError({ children }: { children: ReactNode }) {
  const { c, radio } = useTema();
  return (
    <View
      accessibilityRole="alert"
      style={[estilos.aviso, { backgroundColor: c.errorContainer, borderRadius: radio.control }]}
    >
      <Texto tono="error">{children}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { padding: 16, gap: 8 },
  aviso: { paddingHorizontal: 12, paddingVertical: 8 },
});
