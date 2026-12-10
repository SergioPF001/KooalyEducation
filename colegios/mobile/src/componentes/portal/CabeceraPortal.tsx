import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';

export function CabeceraPortal({
  inicio = '/alumno',
  titulo,
  atras = false,
  derecha,
  progreso,
  children,
}: {
  inicio?: Href;
  titulo?: string;
  atras?: boolean;
  derecha?: ReactNode;
  progreso?: number;
  children?: ReactNode;
}) {
  const { c } = useTema();
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: top, backgroundColor: c.surface }}>
      <View style={[s.fila, !atras && s.principal]}>
        {atras && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={() => (router.canGoBack() ? router.back() : router.replace(inicio))}
            style={s.volver}
          >
            <ChevronLeft color={c.onSurface} size={26} />
          </Pressable>
        )}
        {progreso !== undefined ? (
          <>
            <View
              accessible
              accessibilityLabel="Progreso del curso"
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: progreso }}
              style={[s.barra, { backgroundColor: c.surfaceContainer }]}
            >
              <View
                style={{
                  width: `${Math.max(0, Math.min(100, progreso))}%`,
                  height: '100%',
                  backgroundColor: c.primary,
                  borderRadius: 8,
                }}
              />
            </View>
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 16 }}>{progreso}%</Texto>
          </>
        ) : (
          <Texto
            accessibilityRole="header"
            numberOfLines={atras ? 1 : 2}
            style={[s.titulo, { fontSize: atras ? 18 : 30, lineHeight: atras ? 26 : 38 }]}
          >
            {titulo}
          </Texto>
        )}
        {derecha}
      </View>
      {children}
    </View>
  );
}

type SeccionAcademica = 'Cursos' | 'Tareas' | 'Notas';
const SECCIONES: SeccionAcademica[] = ['Cursos', 'Tareas', 'Notas'];

export function SegmentosPortal<T extends string>({
  opciones,
  activo,
  alElegir,
}: {
  opciones: readonly T[];
  activo: T;
  alElegir: (seccion: T) => void;
}) {
  const { c, sombra, oscuro } = useTema();
  const [ancho, setAncho] = useState(0);
  const [posicion] = useState(() => new Animated.Value(opciones.indexOf(activo)));
  useEffect(() => {
    let vigente = true;
    let animacion: Animated.CompositeAnimation | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then(reducir => {
      if (!vigente) return;
      if (reducir) posicion.setValue(opciones.indexOf(activo));
      else {
        animacion = Animated.spring(posicion, {
          toValue: opciones.indexOf(activo),
          damping: 24,
          stiffness: 240,
          mass: 0.8,
          useNativeDriver: true,
        });
        animacion.start();
      }
    });
    return () => {
      vigente = false;
      animacion?.stop();
    };
  }, [activo, posicion, opciones]);
  const anchoOpcion = Math.max(0, (ancho - 8) / opciones.length);
  return (
    <View
      accessibilityRole="tablist"
      onLayout={e => setAncho(e.nativeEvent.layout.width)}
      style={[s.segmentos, { backgroundColor: c.surfaceContainer }]}
    >
      {ancho > 0 && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 4,
            bottom: 4,
            left: 4,
            width: anchoOpcion,
            borderRadius: 99,
            backgroundColor: c.surface,
            boxShadow: oscuro ? undefined : sombra.sm,
            transform: [
              {
                translateX: posicion.interpolate({
                  inputRange: opciones.map((_, i) => i),
                  outputRange: opciones.map((_, i) => anchoOpcion * i),
                }),
              },
            ],
          }}
        />
      )}
      {opciones.map(titulo => (
        <Pressable
          key={titulo}
          accessibilityRole="tab"
          accessibilityState={{ selected: titulo === activo }}
          onPress={() => titulo !== activo && alElegir(titulo)}
          style={[s.segmento, ancho === 0 && titulo === activo && { backgroundColor: c.surface }]}
        >
          <Texto
            style={{
              fontFamily: titulo === activo ? FUENTE.seminegrita : FUENTE.media,
              fontSize: 14,
              color: titulo === activo ? c.onSurface : c.onSurfaceVariant,
            }}
          >
            {titulo}
          </Texto>
        </Pressable>
      ))}
    </View>
  );
}

export function SegmentosAcademicos(props: {
  activo: SeccionAcademica;
  alElegir: (seccion: SeccionAcademica) => void;
}) {
  return <SegmentosPortal opciones={SECCIONES} {...props} />;
}

const s = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  principal: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 12 },
  titulo: { flex: 1, fontFamily: FUENTE.negrita },
  volver: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  barra: { flex: 1, height: 6, borderRadius: 8, overflow: 'hidden' },
  segmentos: { flexDirection: 'row', padding: 4, borderRadius: 99, minHeight: 48 },
  segmento: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 99,
    minHeight: 40,
    paddingHorizontal: 8,
  },
});
