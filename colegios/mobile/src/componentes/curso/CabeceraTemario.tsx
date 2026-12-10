import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';
import { usePaletaCurso } from './Temario';

/**
 * La cabecera de la portada del curso: «atrás» y el nombre del curso en una
 * fila de 44, y debajo las pestañas a partes iguales, con la marcada
 * subrayada sobre la línea que cierra la cabecera. Medidas tomadas de la
 * referencia de diseño del curso.
 */
export function CabeceraTemario<T extends string>({
  inicio = '/alumno',
  titulo,
  pestanas,
  activa,
  alElegir,
  derecha,
}: {
  inicio?: Href;
  titulo: string;
  pestanas: readonly T[];
  activa: T;
  alElegir: (pestana: T) => void;
  derecha?: ReactNode;
}) {
  const { c } = useTema();
  const paleta = usePaletaCurso();
  const { top } = useSafeAreaInsets();

  return (
    <View
      style={{ paddingTop: top, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: paleta.borde }}
    >
      <View style={estilos.fila}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          hitSlop={6}
          onPress={() => (router.canGoBack() ? router.back() : router.replace(inicio))}
          style={({ pressed }) => [estilos.volver, { opacity: pressed ? 0.5 : 1 }]}
        >
          <ChevronLeft size={24} strokeWidth={2} color={paleta.texto} />
        </Pressable>
        <Texto
          accessibilityRole="header"
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[estilos.titulo, { color: paleta.texto }]}
        >
          {titulo}
        </Texto>
        {derecha && <View style={{ flexShrink: 0 }}>{derecha}</View>}
      </View>

      <View accessibilityRole="tablist" style={estilos.pestanas}>
        {pestanas.map(pestana => {
          const marcada = pestana === activa;
          return (
            <Pressable
              key={pestana}
              accessibilityRole="tab"
              accessibilityState={{ selected: marcada }}
              onPress={() => !marcada && alElegir(pestana)}
              style={estilos.pestana}
            >
              <View>
                <Texto style={[estilos.rotulo, { color: marcada ? paleta.texto : paleta.secundario }]}>{pestana}</Texto>
                {marcada && <View style={[estilos.subrayado, { backgroundColor: c.primary }]} />}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4, paddingRight: 16 },
  volver: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, minWidth: 0, fontFamily: FUENTE.seminegrita, fontSize: 17, lineHeight: 24 },
  pestanas: { flexDirection: 'row' },
  pestana: { flex: 1, alignItems: 'center', paddingTop: 14, height: 43 },
  rotulo: { fontFamily: FUENTE.media, fontSize: 13, lineHeight: 16 },
  /* 16 de cada lado del texto y apoyado en la línea de la cabecera. */
  subrayado: { position: 'absolute', left: -16, right: -16, top: 26, height: 3, borderRadius: 1.5 },
});
