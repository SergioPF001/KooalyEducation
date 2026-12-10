import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Download, X } from 'lucide-react-native';
import { WebView } from 'react-native-webview';
import { compartirArchivo, prepararArchivo, visualizarEnAndroid } from '@/api/archivos';
import { pedirCrudo } from '@/api/cliente';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';

export const sePuedeVer = (nombre: string) => /\.(pdf|docx?|xlsx?|pptx?|png|jpe?g|gif|webp|avif)$/i.test(nombre);

/** El mismo gesto para material, entregas y mensajes. */
export function useVistaArchivo(id: string, nombre: string) {
  const [abriendo, setAbriendo] = useState(false);
  const [uri, setUri] = useState<string | null>(null);
  const { c } = useTema();
  const margenes = useSafeAreaInsets();

  const abrir = async () => {
    if (abriendo) return;
    setAbriendo(true);
    try {
      if (!sePuedeVer(nombre)) {
        await compartirArchivo(id, nombre);
      } else if (Platform.OS === 'web') {
        const respuesta = await pedirCrudo(`/archivos/${id}`);
        const url = URL.createObjectURL(await respuesta.blob());
        globalThis.open?.(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } else {
        const local = await prepararArchivo(id, nombre);
        if (Platform.OS === 'android') {
          try { await visualizarEnAndroid(local, nombre); }
          catch {
            Alert.alert('No hay un visor compatible', 'Puedes guardar o compartir el archivo para abrirlo con otra aplicación.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Guardar o compartir', onPress: () => void compartirArchivo(id, nombre).catch(() => Alert.alert('No se pudo compartir', 'Inténtalo de nuevo.')) },
            ]);
          }
        } else {
          setUri(local);
        }
      }
    } catch (error) {
      Alert.alert('No se pudo abrir', error instanceof Error ? error.message : 'Inténtalo de nuevo.');
    } finally {
      setAbriendo(false);
    }
  };

  const vista = uri ? (
    <Modal visible animationType="slide" onRequestClose={() => setUri(null)}>
      <View style={[estilos.pantalla, { backgroundColor: c.surface, paddingTop: margenes.top }]}>
        <View style={[estilos.barra, { borderBottomColor: c.outlineVariant }]}>
          <Texto numberOfLines={1} style={estilos.nombre}>{nombre}</Texto>
          <Pressable accessibilityRole="button" accessibilityLabel="Guardar o compartir" onPress={() => void compartirArchivo(id, nombre).catch(() => Alert.alert('No se pudo compartir', 'Inténtalo de nuevo.'))} style={estilos.boton}>
            <Download size={20} color={c.onSurface} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar vista previa" onPress={() => setUri(null)} style={estilos.boton}>
            <X size={22} color={c.onSurface} />
          </Pressable>
        </View>
        <WebView
          source={{ uri }}
          allowingReadAccessToURL={uri}
          originWhitelist={['file://*']}
          startInLoadingState
          renderLoading={() => <ActivityIndicator style={StyleSheet.absoluteFill} color={c.primary} />}
          onError={() => Alert.alert('No se pudo mostrar', 'Puedes guardar el archivo y abrirlo con otra aplicación.')}
          style={{ flex: 1, backgroundColor: c.surface }}
        />
      </View>
    </Modal>
  ) : null;
  return { abrir, abriendo, vista };
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1 },
  barra: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  nombre: { flex: 1, fontFamily: FUENTE.seminegrita, fontSize: 14 },
  boton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
