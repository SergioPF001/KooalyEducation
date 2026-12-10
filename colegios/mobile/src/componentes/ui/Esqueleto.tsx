import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, View, type DimensionValue, type ViewStyle } from 'react-native';
import { useTema } from '@/tema/tema';

/**
 * Esqueletos de carga, como los de `@kooaly/api`: el molde de lo que está por
 * llegar, con la misma forma, para que nada se mueva cuando entren los datos.
 *
 * Van solo en la primera carga. En una recarga ya hay algo que mirar y manda
 * `AvisoCarga`, que no toca el contenido.
 */
export function Esqueleto({
  ancho = '100%',
  alto = 14,
  radio = 6,
  style,
}: {
  ancho?: DimensionValue;
  alto?: DimensionValue;
  radio?: number;
  style?: ViewStyle;
}) {
  const { c } = useTema();
  const [opacidad] = useState(() => new Animated.Value(1));

  /* El latido de `animate-pulse`: se apaga si el sistema pide menos movimiento. */
  useEffect(() => {
    let animacion: Animated.CompositeAnimation | null = null;
    let vigente = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reducir) => {
      if (!vigente || reducir) return;
      animacion = Animated.loop(
        Animated.sequence([
          Animated.timing(opacidad, { toValue: 0.5, duration: 1000, useNativeDriver: true }),
          Animated.timing(opacidad, { toValue: 1, duration: 1000, useNativeDriver: true }),
        ]),
      );
      animacion.start();
    });
    return () => {
      vigente = false;
      animacion?.stop();
    };
  }, [opacidad]);

  return (
    <Animated.View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { width: ancho, height: alto, borderRadius: radio, backgroundColor: c.surfaceContainerHigh },
        { opacity: opacidad },
        style,
      ]}
    />
  );
}

/** Varias líneas, como un párrafo: la última más corta. */
export function LineasEsqueleto({ lineas = 3 }: { lineas?: number }) {
  const anchos: DimensionValue[] = ['100%', '92%', '97%', '88%'];
  return (
    <View style={{ gap: 8 }}>
      {Array.from({ length: lineas }, (_, i) => (
        <Esqueleto key={i} alto={14} ancho={i === lineas - 1 ? '50%' : anchos[i % anchos.length]} />
      ))}
    </View>
  );
}

/** Anuncia una sola vez «Cargando …» a quien usa lector de pantalla. */
export function ZonaEsqueleto({ que = 'la información', children }: { que?: string; children: ReactNode }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={`Cargando ${que}…`} accessibilityState={{ busy: true }}>
      {children}
    </View>
  );
}

/**
 * Si toca enseñar el esqueleto de una recarga: espera 200 ms antes de
 * aparecer —una recarga rápida no llega a verse— y se queda al menos 450 ms,
 * como `useRefrescoVisible` de la web.
 */
export function useRefrescoVisible(refrescando: boolean, retraso = 200, minimo = 450): boolean {
  const [visible, setVisible] = useState(false);
  const puestoEn = useRef(0);

  useEffect(() => {
    if (refrescando) {
      if (visible) return;
      const temporizador = setTimeout(() => {
        puestoEn.current = Date.now();
        setVisible(true);
      }, retraso);
      return () => clearTimeout(temporizador);
    }
    if (!visible) return;
    const falta = Math.max(0, minimo - (Date.now() - puestoEn.current));
    const temporizador = setTimeout(() => setVisible(false), falta);
    return () => clearTimeout(temporizador);
  }, [refrescando, visible, retraso, minimo]);

  return visible;
}
