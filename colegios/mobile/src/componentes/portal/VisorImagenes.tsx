import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Download, X } from 'lucide-react-native';
import { compartirArchivo, fuenteArchivo } from '@/api/archivos';
import { FUENTE } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';

export interface ImagenVisor {
  /** Id del archivo en el servidor; sin él, `uri` es una imagen local. */
  id?: string;
  uri?: string;
  nombre: string;
}

const fuente = (img: ImagenVisor): ImageSourcePropType =>
  img.id ? fuenteArchivo(img.id) : { uri: img.uri ?? '' };

/**
 * Las imágenes a pantalla completa (`VisorImagenes`): se pasan deslizando, se
 * acercan pellizcando y se guardan con el botón de arriba.
 */
export function VisorImagenes({
  imagenes,
  inicial,
  alCerrar,
}: {
  imagenes: ImagenVisor[];
  inicial: number;
  alCerrar: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const margenes = useSafeAreaInsets();
  const [actual, setActual] = useState(inicial);
  const imagen = imagenes[actual];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={alCerrar} statusBarTranslucent>
      <View style={estilos.fondo}>
        <FlatList
          data={imagenes}
          horizontal
          pagingEnabled
          initialScrollIndex={inicial}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          keyExtractor={(img, i) => img.id ?? img.uri ?? String(i)}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setActual(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => (
            <ScrollView
              style={{ width, height }}
              contentContainerStyle={estilos.centro}
              maximumZoomScale={4}
              minimumZoomScale={1}
              centerContent
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
            >
              <Imagen fuente={fuente(item)} ancho={width} alto={height} />
            </ScrollView>
          )}
        />

        <View style={[estilos.barra, { paddingTop: margenes.top + 8 }]}>
          <Texto numberOfLines={1} style={estilos.nombre}>
            {imagen?.nombre ?? ''}
            {imagenes.length > 1 ? `  ·  ${actual + 1} de ${imagenes.length}` : ''}
          </Texto>
          {imagen?.id && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Guardar o compartir"
              hitSlop={10}
              onPress={() => imagen.id && void compartirArchivo(imagen.id, imagen.nombre).catch(() => Alert.alert('No se pudo compartir', 'Inténtalo de nuevo.'))}
              style={estilos.boton}
            >
              <Download size={20} strokeWidth={2} color="#ffffff" />
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={10} onPress={alCerrar} style={estilos.boton}>
            <X size={22} strokeWidth={2} color="#ffffff" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function Imagen({ fuente: origen, ancho, alto }: { fuente: ImageSourcePropType; ancho: number; alto: number }) {
  const [cargada, setCargada] = useState(false);
  return (
    <View style={{ width: ancho, height: alto, alignItems: 'center', justifyContent: 'center' }}>
      {!cargada && <ActivityIndicator color="#ffffff" style={StyleSheet.absoluteFill} />}
      <Image
        source={origen}
        resizeMode="contain"
        onLoad={() => setCargada(true)}
        style={{ width: ancho, height: alto }}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' },
  centro: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  barra: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  nombre: { flex: 1, color: '#ffffff', fontFamily: FUENTE.seminegrita, fontSize: 14 },
  boton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
