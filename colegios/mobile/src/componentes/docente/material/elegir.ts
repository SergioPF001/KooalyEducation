import { Alert } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { tiposAceptados, type ArchivoLocal } from '@/api/archivos';
import { desdeImagen } from '@/consultas/useAdjuntos';

/**
 * Los tres orígenes de un adjunto en el teléfono —galería, cámara y
 * documentos—, lo que en la web es un solo `<input type="file">`. Devuelven
 * los archivos elegidos; subirlos lo decide quien llama.
 */

export async function elegirDocumentos(opciones: { multiple?: boolean; soloPdf?: boolean } = {}): Promise<ArchivoLocal[]> {
  const resultado = await DocumentPicker.getDocumentAsync({
    type: opciones.soloPdf ? ['application/pdf'] : tiposAceptados('contenido'),
    multiple: opciones.multiple ?? true,
    copyToCacheDirectory: true,
  });
  if (resultado.canceled) return [];
  return resultado.assets.map((a) => ({
    uri: a.uri,
    nombre: a.name,
    mime: a.mimeType ?? 'application/octet-stream',
    bytes: a.size ?? 0,
  }));
}

export async function elegirFotos(multiple = true): Promise<ArchivoLocal[]> {
  const resultado = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: multiple,
    quality: 0.85,
  });
  if (resultado.canceled) return [];
  return resultado.assets.map(desdeImagen);
}

export async function tomarFoto(): Promise<ArchivoLocal[]> {
  const permiso = await ImagePicker.requestCameraPermissionsAsync();
  if (!permiso.granted) {
    Alert.alert('Sin acceso a la cámara', 'Permite el acceso a la cámara en Ajustes para tomar la foto.');
    return [];
  }
  const resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
  if (resultado.canceled) return [];
  return resultado.assets.map(desdeImagen);
}
