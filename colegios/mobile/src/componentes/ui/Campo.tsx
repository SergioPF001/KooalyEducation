import { useState, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from './Texto';

export interface PropsCampo extends TextInputProps {
  etiqueta: string;
  /** Contraseña con el ojo para mostrarla, como en la web. */
  clave?: boolean;
  /** Campos amplios y redondeados de los formularios de acceso. */
  acceso?: boolean;
  ref?: Ref<TextInputInstance>;
}

/**
 * Campo de los portales: rótulo `text-sm font-medium`, caja
 * `bg-surface-container` con `border-outline-variant` y `rounded-[7px]`.
 * El anillo de foco de la web (`ring-primary`) es aquí el borde en primario.
 */
export function Campo({ etiqueta, clave = false, acceso = false, style, onFocus, onBlur, ...resto }: PropsCampo) {
  const { c, radio, tipo } = useTema();
  const [enfocado, setEnfocado] = useState(false);
  const [verClave, setVerClave] = useState(false);

  return (
    <View style={[estilos.grupo, acceso && estilos.grupoAcceso]}>
      <Texto variante="etiqueta" style={acceso && estilos.etiquetaAcceso}>{etiqueta}</Texto>
      <View>
        <TextInput
          accessibilityLabel={etiqueta}
          placeholderTextColor={c.onSurfaceVariant}
          secureTextEntry={clave && !verClave}
          /* iOS pone en mayúscula la primera letra aunque el campo sea de
             contraseña, y con la clave a la vista también la autocorrige:
             «clave123» llegaba al servidor como «Clave123». */
          autoCapitalize={clave ? 'none' : undefined}
          autoCorrect={clave ? false : undefined}
          spellCheck={clave ? false : undefined}
          onFocus={(evento) => {
            setEnfocado(true);
            onFocus?.(evento);
          }}
          onBlur={(evento) => {
            setEnfocado(false);
            onBlur?.(evento);
          }}
          style={[
            tipo.cuerpo,
            estilos.caja,
            acceso && estilos.cajaAcceso,
            {
              color: c.onSurface,
              backgroundColor: acceso ? c.surface : c.surfaceContainer,
              borderColor: enfocado ? c.primary : acceso ? c.borderHover : c.outlineVariant,
              borderRadius: acceso ? 18 : radio.control,
              paddingRight: clave ? 52 : acceso ? 18 : 12,
            },
            resto.editable === false && estilos.inactivo,
            style,
          ]}
          {...resto}
        />
        {clave && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            hitSlop={8}
            onPress={() => setVerClave((v) => !v)}
            style={[estilos.ojo, acceso && estilos.ojoAcceso]}
          >
            {verClave ? (
              <EyeOff size={acceso ? 23 : 18} strokeWidth={2} color={c.onSurfaceVariant} />
            ) : (
              <Eye size={acceso ? 23 : 18} strokeWidth={2} color={c.onSurfaceVariant} />
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 10 },
  grupoAcceso: { gap: 12 },
  etiquetaAcceso: { fontFamily: FUENTE.seminegrita, fontSize: 17, lineHeight: 23 },
  caja: { minHeight: 44, borderWidth: 1, paddingHorizontal: 12 },
  cajaAcceso: { minHeight: 62, fontSize: 16, paddingHorizontal: 18 },
  inactivo: { opacity: 0.6 },
  ojo: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ojoAcceso: { width: 52 },
});
