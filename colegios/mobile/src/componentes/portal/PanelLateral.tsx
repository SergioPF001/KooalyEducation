import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';

/**
 * La tarjeta de la columna derecha de «Mis notas» y «Mi horario»: título con
 * su icono, un enlace opcional y debajo las filas. En el teléfono va debajo.
 */
export function PanelLateral({
  titulo,
  icono: Icono,
  accion,
  children,
}: {
  titulo: string;
  icono: LucideIcon;
  accion?: { texto: string; alPulsar: () => void };
  children: ReactNode;
}) {
  const { c, oscuro } = useTema();
  return (
    <View style={[estilos.panel, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>
      <View style={estilos.cabecera}>
        <Icono size={18} strokeWidth={2} color={c.primary} />
        <Texto numberOfLines={1} accessibilityRole="header" style={estilos.titulo}>
          {titulo}
        </Texto>
        {accion && (
          <Pressable accessibilityRole="link" hitSlop={10} onPress={accion.alPulsar}>
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, color: c.primary }}>{accion.texto}</Texto>
          </Pressable>
        )}
      </View>
      <View style={estilos.cuerpo}>{children}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  panel: { borderRadius: 12, padding: 20 },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { flex: 1, fontFamily: FUENTE.negrita, fontSize: 15, lineHeight: 20 },
  cuerpo: { marginTop: 8 },
});
