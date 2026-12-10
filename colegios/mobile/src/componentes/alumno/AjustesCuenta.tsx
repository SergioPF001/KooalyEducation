import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';

export function GrupoCuenta({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { c } = useTema();
  return (
    <View style={{ gap: 10 }}>
      <Texto
        accessibilityRole="header"
        style={{
          fontFamily: FUENTE.seminegrita,
          fontSize: 12,
          letterSpacing: 1.5,
          color: c.onSurfaceVariant,
        }}
      >
        {titulo.toUpperCase()}
      </Texto>
      <View style={{ borderWidth: 1, borderColor: c.outlineVariant, borderRadius: 16, overflow: 'hidden' }}>
        {children}
      </View>
    </View>
  );
}
export function FilaCuenta({
  titulo,
  detalle,
  Icono,
  alPulsar,
  ultimo = false,
  peligro = false,
  marca = false,
  final,
  seleccionado,
}: {
  titulo: string;
  detalle?: string;
  Icono: LucideIcon;
  alPulsar: () => void;
  ultimo?: boolean;
  peligro?: boolean;
  marca?: boolean;
  final?: ReactNode;
  seleccionado?: boolean;
}) {
  const { c } = useTema();
  const color = peligro ? c.error : marca ? c.primary : c.onSurface;
  return (
    <Pressable
      accessibilityRole={seleccionado === undefined ? 'button' : 'radio'}
      accessibilityState={seleccionado === undefined ? undefined : { checked: seleccionado }}
      onPress={alPulsar}
      style={({ pressed }) => [
        s.fila,
        {
          borderBottomWidth: ultimo ? 0 : 1,
          borderBottomColor: c.outlineVariant,
          backgroundColor: pressed ? c.surfaceContainer : c.surface,
        },
      ]}
    >
      <View
        style={[
          s.icono,
          { backgroundColor: peligro ? c.errorContainer : marca ? c.primaryContainer : c.surfaceContainer },
        ]}
      >
        <Icono size={22} strokeWidth={1.7} color={color} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Texto style={{ fontFamily: FUENTE.media, fontSize: 16, lineHeight: 24 }}>{titulo}</Texto>
        {detalle && (
          <Texto tono="variante" numberOfLines={2} style={{ fontSize: 13 }}>
            {detalle}
          </Texto>
        )}
      </View>
      {final ?? <ChevronRight size={21} color={c.onSurfaceVariant} />}
    </Pressable>
  );
}
const s = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, minHeight: 76 },
  icono: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
});
