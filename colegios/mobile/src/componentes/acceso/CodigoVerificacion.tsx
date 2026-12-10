import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';

/** Un único campo nativo para autofill, presentado como seis casillas táctiles. */
export function CodigoVerificacion({
  etiqueta,
  value,
  onChangeText,
  editable = true,
  autoFocus = false,
  onSubmitEditing,
}: {
  etiqueta: string;
  value: string;
  onChangeText: (texto: string) => void;
  editable?: boolean;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
}) {
  const { c } = useTema();
  const entrada = useRef<TextInputInstance>(null);
  const [enfocado, setEnfocado] = useState(false);

  return (
    <View style={estilos.grupo}>
      <Texto variante="etiqueta" style={estilos.etiqueta}>{etiqueta}</Texto>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}, ${value.length} de 6 dígitos. Toca para escribir.`}
        disabled={!editable}
        onPress={() => entrada.current?.focus()}
        style={estilos.casillas}
      >
        {Array.from({ length: 6 }, (_, indice) => (
          <View
            key={indice}
            style={[
              estilos.casilla,
              {
                backgroundColor: c.surface,
                borderColor: enfocado && indice === Math.min(value.length, 5) ? c.primary : c.borderHover,
              },
            ]}
          >
            <Texto style={[estilos.digito, { color: c.onSurface }]}>{value[indice] ?? ''}</Texto>
          </View>
        ))}
      </Pressable>
      <TextInput
        ref={entrada}
        value={value}
        onChangeText={(texto) => onChangeText(texto.replace(/\D/g, '').slice(0, 6))}
        editable={editable}
        autoFocus={autoFocus}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        onSubmitEditing={onSubmitEditing}
        onFocus={() => setEnfocado(true)}
        onBlur={() => setEnfocado(false)}
        accessibilityLabel={etiqueta}
        style={estilos.entradaOculta}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 12 },
  etiqueta: { fontFamily: FUENTE.seminegrita, fontSize: 17, lineHeight: 23 },
  casillas: { flexDirection: 'row', gap: 8, minHeight: 62 },
  casilla: { flex: 1, minWidth: 0, height: 62, borderWidth: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  digito: { fontFamily: FUENTE.seminegrita, fontSize: 21, lineHeight: 28 },
  entradaOculta: { position: 'absolute', left: 0, top: 35, width: 1, height: 1, opacity: 0 },
});
