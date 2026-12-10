import { ActivityIndicator, Pressable, StyleSheet, type PressableProps, type StyleProp, type TextStyle } from 'react-native';
import { useTema } from '@/tema/tema';
import { Texto } from './Texto';

export interface PropsBoton extends Omit<PressableProps, 'children'> {
  rotulo: string;
  variante?: 'primario' | 'secundario';
  cargando?: boolean;
  textoEstilo?: StyleProp<TextStyle>;
}

/**
 * El botón de los portales: `bg-action` con `rounded-[7px]`, o el secundario
 * con borde. En el teléfono mide 44 de alto —la web usa 36—: es el mínimo
 * que piden iOS y Android para pulsar con el dedo.
 */
export function Boton({
  rotulo,
  variante = 'primario',
  cargando = false,
  textoEstilo,
  disabled,
  style,
  ...resto
}: PropsBoton) {
  const { c, radio } = useTema();
  const primario = variante === 'primario';
  const inactivo = disabled || cargando;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactivo, busy: cargando }}
      disabled={inactivo}
      style={(estado) => [
        estilos.base,
        { borderRadius: radio.control },
        primario
          ? { backgroundColor: estado.pressed ? c.actionActive : c.action }
          : {
              backgroundColor: estado.pressed ? c.actionSecondaryHover : c.actionSecondary,
              borderWidth: 1,
              borderColor: c.actionSecondaryBorder,
            },
        inactivo && estilos.inactivo,
        typeof style === 'function' ? style(estado) : style,
      ]}
      {...resto}
    >
      {cargando && (
        <ActivityIndicator size="small" color={primario ? c.onAction : c.onActionSecondary} />
      )}
      <Texto
        variante="etiqueta"
        style={[{ color: primario ? c.onAction : c.onActionSecondary }, textoEstilo]}
      >
        {rotulo}
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    minHeight: 44,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  inactivo: { opacity: 0.5 },
});
