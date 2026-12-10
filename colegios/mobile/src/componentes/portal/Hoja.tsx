import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { KeyboardAwareScrollView, KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';
import { MODO_OCULTAR_TECLADO } from '@/componentes/ui/teclado';
import { BotonIcono } from './Botones';

/**
 * Hoja que sube desde abajo: lo que en la web es un desplegable o un diálogo.
 *
 * En el teléfono un menú anclado a un botón queda chico para el dedo y se sale
 * de la pantalla; la hoja ocupa el ancho y deja las opciones a mano. Se cierra
 * tocando fuera, con la X o con «atrás» en Android.
 */
export function Hoja({
  visible,
  alCerrar,
  titulo,
  children,
  alto,
  sinDesplazar = false,
}: {
  visible: boolean;
  alCerrar: () => void;
  titulo?: string;
  children: ReactNode;
  /** Alto fijo (fracción de la pantalla, p. ej. '85%'); sin él, el del contenido. */
  alto?: `${number}%`;
  /** El contenido trae su propio desplazamiento (una lista larga, un chat). */
  sinDesplazar?: boolean;
}) {
  const { c } = useTema();
  const margenes = useSafeAreaInsets();
  const { height: altoPantalla } = useWindowDimensions();
  const [montada, setMontada] = useState(visible);
  const [mostrada, setMostrada] = useState(false);
  const [altoPanel, setAltoPanel] = useState(0);
  const [desplazamiento] = useState(() => new Animated.Value(altoPantalla));
  const [opacidadFondo] = useState(() => new Animated.Value(0));
  const fase = useRef<'cerrada' | 'entrando' | 'abierta' | 'saliendo'>('cerrada');

  // El fondo solo cambia de opacidad; la hoja recorre su propia altura y
  // permanece montada hasta terminar la animación de salida.
  useEffect(() => {
    if (visible) {
      if (!mostrada || altoPanel === 0 || fase.current === 'entrando' || fase.current === 'abierta') return;

      if (fase.current === 'cerrada') desplazamiento.setValue(altoPanel);
      fase.current = 'entrando';
      Animated.timing(opacidadFondo, { toValue: 1, duration: 90, useNativeDriver: true }).start();
      Animated.timing(desplazamiento, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) fase.current = 'abierta';
      });
      return;
    }

    if (!montada) return;
    if (fase.current === 'saliendo') return;

    const sinEntrada = fase.current === 'cerrada';
    fase.current = 'saliendo';
    Animated.timing(opacidadFondo, { toValue: 0, duration: 90, useNativeDriver: true }).start();
    Animated.timing(desplazamiento, {
      toValue: altoPanel || altoPantalla,
      duration: sinEntrada ? 0 : 240,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      fase.current = 'cerrada';
      setMostrada(false);
      setMontada(false);
    });
  }, [visible, montada, mostrada, altoPanel, altoPantalla, desplazamiento, opacidadFondo]);

  return (
    <Modal
      visible={visible || montada}
      transparent
      animationType="none"
      onShow={() => {
        setMontada(true);
        setMostrada(true);
      }}
      onRequestClose={alCerrar}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior="padding"
        automaticOffset
        style={estilos.raiz}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)', opacity: opacidadFondo }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={alCerrar} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <Animated.View
          onLayout={(evento) => setAltoPanel(evento.nativeEvent.layout.height)}
          style={[
            estilos.panel,
            {
              backgroundColor: c.surface,
              borderColor: c.outlineVariant,
              paddingBottom: Math.max(margenes.bottom, 16),
              maxHeight: '92%',
            },
            alto ? { height: alto } : null,
            { transform: [{ translateY: desplazamiento }] },
          ]}
        >
          <View style={[estilos.asa, { backgroundColor: c.outlineVariant }]} />
          {titulo && (
            <View style={estilos.cabecera}>
              <Texto style={estilos.titulo} accessibilityRole="header" numberOfLines={2}>
                {titulo}
              </Texto>
              <BotonIcono Icono={X} etiqueta="Cerrar" onPress={alCerrar} />
            </View>
          )}
          {sinDesplazar ? (
            <View style={estilos.flex}>{children}</View>
          ) : (
            <KeyboardAwareScrollView
              bottomOffset={16}
              keyboardDismissMode={MODO_OCULTAR_TECLADO}
              style={alto ? estilos.flex : undefined}
              contentContainerStyle={estilos.contenido}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </KeyboardAwareScrollView>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  raiz: { flex: 1, justifyContent: 'flex-end' },
  panel: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    paddingTop: 8,
  },
  asa: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: 4 },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 20,
    paddingRight: 8,
    paddingBottom: 4,
  },
  titulo: { flex: 1, fontFamily: FUENTE.negrita, fontSize: 17, lineHeight: 24 },
  contenido: { paddingHorizontal: 16, paddingBottom: 8, gap: 4 },
  flex: { flex: 1 },
});
