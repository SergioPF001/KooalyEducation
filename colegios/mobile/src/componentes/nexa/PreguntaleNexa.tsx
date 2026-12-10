import { router } from 'expo-router';
import { Mic } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Texto } from '@/componentes/ui/Texto';
import { useSesion } from '@/sesion/ProveedorSesion';
import { FUENTE, useTema } from '@/tema/tema';
import { OrbeNexa } from './OrbeNexa';

/** Altura de la píldora más la separación con las pestañas. */
export const ESPACIO_ACCESO_NEXA = 64;

/** Acceso al chat: el redactor real vive en Nexa, fuera de las pestañas. */
export function PreguntaleNexa({ nativo = false }: { nativo?: boolean }) {
  const { portal } = useSesion();
  const { c, oscuro } = useTema();
  if (!portal) return null;

  const abrir = () => router.push({ pathname: `/${portal}/nexa`, params: { escribir: '1' } });

  return (
    <View
      style={[
        s.barra,
        {
          backgroundColor: nativo ? 'transparent' : c.surface,
          borderColor: nativo ? 'transparent' : c.outlineVariant,
          boxShadow: nativo ? 'none' : oscuro ? '0 4px 20px rgba(0,0,0,0.3)' : '0 4px 20px rgba(20,30,45,0.08)',
        },
        nativo && s.barraNativa,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pregúntale a Nexa"
        accessibilityHint="Abre el chat de Nexa IA para escribir una pregunta."
        onPress={abrir}
        style={({ pressed }) => [s.escribir, nativo && s.escribirNativo, { opacity: pressed ? 0.6 : 1 }]}
      >
        <OrbeNexa tamano={32} quieto />
        <Texto numberOfLines={1} style={[s.texto, { color: c.onSurfaceVariant }]}>
          Pregúntale a Nexa
        </Texto>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Abrir Nexa desde el botón de voz"
        accessibilityHint="Abre el chat de Nexa IA."
        onPress={abrir}
        hitSlop={nativo ? 4 : undefined}
        style={({ pressed }) => [s.voz, nativo && s.vozNativa, { backgroundColor: pressed ? c.primaryFixedDim : c.primaryContainer }]}
      >
        <Mic size={nativo ? 20 : 22} strokeWidth={1.75} color={c.primary} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  barra: { minHeight: 52, borderRadius: 99, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingRight: 4 },
  // La altura del accesorio Liquid Glass la fija iOS: los mínimos de la barra
  // de Android no deben agrandarlo ni desplazar su contenido fuera de la cápsula.
  barraNativa: { height: '100%', minHeight: 0, borderWidth: 0, overflow: 'hidden' },
  escribir: { flex: 1, minWidth: 0, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 9, paddingRight: 8 },
  escribirNativo: { height: '100%', minHeight: 0 },
  texto: { flexShrink: 1, fontFamily: FUENTE.normal, fontSize: 16, lineHeight: 23 },
  voz: { width: 44, height: 44, flexShrink: 0, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  vozNativa: { width: 36, height: 36 },
});
