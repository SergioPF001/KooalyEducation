import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';

interface PropsBase extends Omit<PressableProps, 'children' | 'style'> {
  rotulo: string;
  Icono?: LucideIcon;
  cargando?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * El botón de acción de los portales: `h-9 rounded-[9px] bg-action px-5
 * text-sm font-bold`. En el teléfono crece a 44 de alto, el mínimo de toque.
 */
export function Boton({ rotulo, Icono, cargando = false, disabled, style, ...resto }: PropsBase) {
  const { c } = useTema();
  const inactivo = disabled || cargando;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactivo, busy: cargando }}
      disabled={inactivo}
      style={({ pressed }) => [
        estilos.accion,
        { backgroundColor: pressed ? c.actionActive : c.action },
        inactivo && estilos.inactivo,
        style,
      ]}
      {...resto}
    >
      {cargando ? (
        <ActivityIndicator size="small" color={c.onAction} />
      ) : (
        Icono && <Icono size={16} strokeWidth={2.25} color={c.onAction} />
      )}
      <Texto style={[estilos.rotuloAccion, { color: c.onAction }]}>{rotulo}</Texto>
    </Pressable>
  );
}

/**
 * El botón con contorno de las filas: `h-8 rounded-md border bg-surface px-3
 * text-xs font-medium` («Ir a la tarea»).
 */
export function BotonContorno({
  rotulo,
  Icono,
  cargando = false,
  disabled,
  style,
  tono = 'normal',
  ...resto
}: PropsBase & { tono?: 'normal' | 'peligro' }) {
  const { c } = useTema();
  const inactivo = disabled || cargando;
  const color = tono === 'peligro' ? c.error : c.onSurface;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactivo, busy: cargando }}
      disabled={inactivo}
      hitSlop={6}
      style={({ pressed }) => [
        estilos.contorno,
        {
          backgroundColor: pressed ? c.surfaceContainer : c.surface,
          borderColor: c.outlineVariant,
        },
        inactivo && estilos.inactivo,
        style,
      ]}
      {...resto}
    >
      {cargando ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        Icono && <Icono size={14} strokeWidth={2} color={color} />
      )}
      <Texto style={[estilos.rotuloContorno, { color }]}>{rotulo}</Texto>
    </Pressable>
  );
}

/** Un icono que se pulsa: los botones redondos de cabeceras y barras. */
export function BotonIcono({
  Icono,
  etiqueta,
  onPress,
  tamano = 20,
  color,
  disabled,
  style,
  children,
}: {
  Icono: LucideIcon;
  etiqueta: string;
  onPress?: () => void;
  tamano?: number;
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => [
        estilos.icono,
        pressed && { backgroundColor: c.surfaceContainer },
        disabled && estilos.inactivo,
        style,
      ]}
    >
      <Icono size={tamano} strokeWidth={2} color={color ?? c.onSurfaceVariant} />
      {children}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  accion: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  rotuloAccion: { fontFamily: FUENTE.negrita, fontSize: 14, lineHeight: 20 },
  contorno: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rotuloContorno: { fontFamily: FUENTE.media, fontSize: 12, lineHeight: 16 },
  icono: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inactivo: { opacity: 0.5 },
});
