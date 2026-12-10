import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, BackHandler, Easing, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MessageCircle, SquarePen } from 'lucide-react-native';
import { api, type PortalNexa } from '@/api/endpoints';
import { useConsulta } from '@/consultas/useConsulta';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';
import { OrbeNexa } from './OrbeNexa';

/** Un solo avance mueve el historial y todo el chat: sus bordes viajan juntos. */
export function HistorialNexa({ portal, actual, abierto, alCerrar, alAbrir, alNueva, children }: {
  portal: PortalNexa;
  actual: string | null;
  abierto: boolean;
  alCerrar: () => void;
  alAbrir: (id: string) => void;
  alNueva: () => void;
  children: ReactNode;
}) {
  const { c, oscuro } = useTema();
  const { top, bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ancho = Math.min(width * 0.82, 380);
  const reducirMovimiento = useReducedMotion();
  const [avance] = useState(() => new Animated.Value(0));
  const cerrando = useRef(false);

  useEffect(() => {
    if (!abierto) return;
    cerrando.current = false;
    const animacion = Animated.timing(avance, {
      toValue: 1, duration: reducirMovimiento ? 0 : 320,
      easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    });
    animacion.start();
    return () => animacion.stop();
  }, [abierto, avance, reducirMovimiento]);

  useEffect(() => () => avance.stopAnimation(), [avance]);

  const cerrar = useCallback((accion?: () => void) => {
    if (cerrando.current) return;
    cerrando.current = true;
    Animated.timing(avance, {
      toValue: 0, duration: reducirMovimiento ? 0 : 280,
      easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => {
      if (finished) {
        alCerrar();
        accion?.();
      }
    });
  }, [alCerrar, avance, reducirMovimiento]);

  useEffect(() => {
    if (!abierto || Platform.OS !== 'android') return;
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      cerrar();
      return true;
    });
    return () => suscripcion.remove();
  }, [abierto, cerrar]);

  return (
    <View style={[s.marco, { backgroundColor: c.surface }]} accessibilityViewIsModal={abierto} onAccessibilityEscape={() => abierto && cerrar()}>
      {abierto && (
        <Animated.View
          style={[s.panel, {
            width: ancho, paddingTop: top, paddingBottom: bottom,
            backgroundColor: c.surface,
            transform: [{ translateX: avance.interpolate({ inputRange: [0, 1], outputRange: [-ancho, 0] }) }],
          }]}
        >
          <View style={s.cabecera}>
            <OrbeNexa tamano={28} quieto />
            <Texto accessibilityRole="header" style={s.nombre}>Nexa</Texto>
            <Pressable accessibilityRole="button" accessibilityLabel="Nuevo chat" onPress={() => cerrar(alNueva)} style={s.boton}>
              <SquarePen size={23} color={c.onSurface} strokeWidth={1.75} />
            </Pressable>
          </View>
          <Texto tono="variante" style={s.rotulo}>Recientes</Texto>
          <Conversaciones portal={portal} actual={actual} alAbrir={id => cerrar(() => alAbrir(id))} />
        </Animated.View>
      )}
      <Animated.View style={[s.flex, {
        backgroundColor: c.surface,
        boxShadow: abierto ? oscuro ? '-8px 0 32px rgba(0,0,0,0.30)' : '-8px 0 32px rgba(20,30,45,0.06)' : undefined,
        transform: [{ translateX: avance.interpolate({ inputRange: [0, 1], outputRange: [0, ancho] }) }],
      }]}>
        <View style={s.flex} pointerEvents={abierto ? 'none' : 'auto'} accessibilityElementsHidden={abierto} importantForAccessibility={abierto ? 'no-hide-descendants' : 'auto'}>
          {children}
        </View>
        {abierto && (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: avance.interpolate({ inputRange: [0, 1], outputRange: [0, 0.6] }), backgroundColor: c.surface }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar historial" onPress={() => cerrar()} style={StyleSheet.absoluteFill} />
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}

function Conversaciones({ portal, actual, alAbrir }: { portal: PortalNexa; actual: string | null; alAbrir: (id: string) => void }) {
  const { c } = useTema();
  const consulta = useConsulta(senal => api.conversacionesNexa(portal, 'activas', senal), [portal], { temas: [] });
  return (
    <ScrollView contentContainerStyle={s.lista} keyboardShouldPersistTaps="handled">
      {consulta.cargando ? <ActivityIndicator accessibilityLabel="Cargando historial" color={c.primary} /> : consulta.error ? (
        <Pressable accessibilityRole="button" onPress={consulta.recargar} style={s.aviso}>
          <Texto tono="variante">No se pudo cargar el historial. Toca para reintentar.</Texto>
        </Pressable>
      ) : consulta.datos?.length ? consulta.datos.map(item => (
        <Pressable
          key={item.id} accessibilityRole="button"
          accessibilityLabel={item.vistaPrevia || 'Conversación con Nexa'}
          accessibilityState={{ selected: actual === item.id }}
          onPress={() => alAbrir(item.id)}
          style={({ pressed }) => [s.conversacion, { backgroundColor: pressed || actual === item.id ? c.surfaceContainer : 'transparent' }]}
        >
          <MessageCircle size={20} color={c.onSurfaceVariant} strokeWidth={1.75} />
          <Texto numberOfLines={1} style={s.textoConversacion}>{item.vistaPrevia || 'Conversación con Nexa'}</Texto>
        </Pressable>
      )) : (
        <Texto tono="variante" style={s.aviso}>Tus conversaciones aparecerán aquí.</Texto>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  marco: { flex: 1, overflow: 'hidden' },
  panel: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  cabecera: { minHeight: 64, paddingLeft: 16, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  nombre: { flex: 1, fontFamily: FUENTE.seminegrita, fontSize: 18, lineHeight: 26 },
  boton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  rotulo: { marginTop: 20, marginBottom: 12, marginHorizontal: 16, fontSize: 14, lineHeight: 22 },
  lista: { paddingHorizontal: 8, paddingTop: 8, paddingBottom: 20, gap: 4 },
  conversacion: { minHeight: 48, paddingHorizontal: 8, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 10 },
  textoConversacion: { flex: 1, fontSize: 14, lineHeight: 22 },
  aviso: { marginHorizontal: 8, marginTop: 16, lineHeight: 22 },
});
