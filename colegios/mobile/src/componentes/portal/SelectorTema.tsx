import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Moon, Sun } from 'lucide-react-native';
import { elegirTema, usePreferenciaTema } from '@/tema/preferencia';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';

/** Dos posiciones: un toque o un arrastre mueve la selección entre claro y oscuro. */
export function SelectorTema() {
  const preferencia = usePreferenciaTema();
  const { c, oscuro } = useTema();
  const [ancho, setAncho] = useState(0);
  const [posicion] = useState(() => new Animated.Value(0));
  const anchoRef = useRef(0);
  const toqueX = useRef(0);
  const inicioRef = useRef(0);
  const medido = useRef(false);
  const recorrido = (medida: number) => Math.max(0, (medida - 3) / 2);

  useEffect(() => {
    if (ancho === 0) return;
    Animated.spring(posicion, {
      toValue: preferencia === 'oscuro' ? recorrido(ancho) : 0,
      stiffness: 360,
      damping: 32,
      mass: 0.9,
      useNativeDriver: true,
    }).start();
  }, [ancho, preferencia, posicion]);

  const terminarArrastre = (x: number) => {
    const limite = recorrido(anchoRef.current);
    const oscuroElegido = inicioRef.current + x - toqueX.current > limite / 2;
    Animated.spring(posicion, {
      toValue: oscuroElegido ? limite : 0,
      stiffness: 360,
      damping: 32,
      mass: 0.9,
      useNativeDriver: true,
    }).start();
    elegirTema(oscuroElegido ? 'oscuro' : 'claro');
  };

  return (
    <View style={estilos.raiz}>
      <Texto variante="detalle" tono="variante" style={estilos.rotulo}>Tema</Texto>
      <View
        onTouchStart={(evento) => { toqueX.current = evento.nativeEvent.pageX; }}
        onMoveShouldSetResponderCapture={(evento) => Math.abs(evento.nativeEvent.pageX - toqueX.current) > 8}
        onResponderGrant={() => {
          posicion.stopAnimation();
          inicioRef.current = preferencia === 'oscuro' ? recorrido(anchoRef.current) : 0;
        }}
        onResponderMove={(evento) => {
          const limite = recorrido(anchoRef.current);
          posicion.setValue(Math.max(0, Math.min(limite, inicioRef.current + evento.nativeEvent.pageX - toqueX.current)));
        }}
        onResponderRelease={(evento) => terminarArrastre(evento.nativeEvent.pageX)}
        onResponderTerminate={() => {
          const destino = preferencia === 'oscuro' ? recorrido(anchoRef.current) : 0;
          Animated.spring(posicion, { toValue: destino, useNativeDriver: true }).start();
        }}
        onLayout={(evento) => {
          const medida = evento.nativeEvent.layout.width;
          anchoRef.current = medida;
          if (!medido.current) {
            posicion.setValue(preferencia === 'oscuro' ? recorrido(medida) : 0);
            medido.current = true;
          }
          setAncho((anterior) => anterior === medida ? anterior : medida);
        }}
        style={[estilos.segmentos, { backgroundColor: c.surfaceContainer }]}
      >
        {ancho > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              estilos.indicador,
              {
                width: (ancho - 9) / 2,
                backgroundColor: c.surface,
                boxShadow: oscuro ? undefined : '0 1px 3px rgba(15,23,42,0.16)',
                transform: [{ translateX: posicion }],
              },
            ]}
          />
        )}
        {(['claro', 'oscuro'] as const).map((valor) => {
          const activo = preferencia === valor;
          const Icono = valor === 'claro' ? Sun : Moon;
          return (
            <Pressable
              key={valor}
              accessibilityRole="radio"
              accessibilityState={{ checked: activo }}
              accessibilityLabel={`Tema ${valor}`}
              onPress={() => elegirTema(valor)}
              style={estilos.segmento}
            >
              <Icono size={16} strokeWidth={2} color={activo ? c.onSurface : c.onSurfaceVariant} />
              <Texto style={[estilos.etiqueta, { color: activo ? c.onSurface : c.onSurfaceVariant, fontFamily: activo ? FUENTE.seminegrita : FUENTE.media }]}>
                {valor === 'claro' ? 'Claro' : 'Oscuro'}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  rotulo: { paddingHorizontal: 4 },
  segmentos: { flexDirection: 'row', borderRadius: 10, padding: 3, gap: 3 },
  indicador: { position: 'absolute', left: 3, top: 3, bottom: 3, borderRadius: 8 },
  segmento: { flex: 1, minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 8 },
  etiqueta: { fontSize: 12 },
});
