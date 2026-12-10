import { useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { fuenteArchivo } from '@/api/archivos';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';

/** Dos iniciales del nombre, salteando el «Prof.» que a veces lo encabeza. */
export function iniciales(nombre: string): string {
  return (
    nombre
      .replace(/^Prof\.\s*/, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0] ?? '')
      .join('')
      .toUpperCase() || '?'
  );
}

/**
 * Disco con la foto o, si no hay, las iniciales. `marca` es el del menú de
 * cuenta y las filas de tareas (`bg-primary-container text-primary`); `gris`,
 * el de la mensajería (`bg-surface-container text-on-surface-variant`).
 */
export function Avatar({
  nombre,
  url,
  tamano = 24,
  tono = 'marca',
  style,
}: {
  nombre: string;
  url?: string | null;
  tamano?: number;
  tono?: 'marca' | 'gris';
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTema();
  const [fallo, setFallo] = useState(false);
  const fondo = tono === 'marca' ? c.primaryContainer : c.surfaceContainer;
  const color = tono === 'marca' ? c.primary : c.onSurfaceVariant;

  return (
    <View
      style={[
        estilos.disco,
        { width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: fondo },
        style,
      ]}
    >
      {url && !fallo ? (
        <Image
          source={fuenteArchivo(url)}
          onError={() => setFallo(true)}
          style={{ width: tamano, height: tamano }}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Texto
          style={{
            fontFamily: FUENTE.negrita,
            fontSize: Math.max(10, Math.round(tamano * 0.36)),
            lineHeight: Math.max(12, Math.round(tamano * 0.44)),
            color,
          }}
        >
          {iniciales(nombre)}
        </Texto>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  disco: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
