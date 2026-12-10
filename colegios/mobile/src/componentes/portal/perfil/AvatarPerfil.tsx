import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Pencil, User } from 'lucide-react-native';
import { fuenteArchivo, subirArchivo } from '@/api/archivos';
import { renovarSesion } from '@/api/cliente';
import { api } from '@/api/endpoints';
import { ErrorApi, mensajeAmable } from '@/api/errores';
import { useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';

/**
 * La foto de la cuenta (`AvatarPerfil`): se elige de la galería con recorte
 * cuadrado, se sube al ámbito de avatares y solo entonces se vincula. Al
 * terminar se renueva la sesión, que es la que lleva la foto a la barra.
 */
export function AvatarPerfil({ avatarUrl, nombre, editable = true, bordeMarca = false }: { avatarUrl: string | null; nombre: string; editable?: boolean; bordeMarca?: boolean }) {
  const { c } = useTema();
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const elegir = async () => {
    if (subiendo) return;
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (resultado.canceled) return;
    const foto = resultado.assets[0];
    if (!foto) return;
    setError(null);
    setVistaPrevia(foto.uri);
    setSubiendo(true);
    try {
      const mime = foto.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
      const guardado = await subirArchivo('avatares', {
        uri: foto.uri,
        nombre: `avatar.${mime === 'image/png' ? 'png' : 'jpg'}`,
        mime,
        bytes: foto.fileSize ?? 1,
      });
      await api.actualizarMiAvatar(guardado.id);
      await renovarSesion();
      setVistaPrevia(null);
    } catch (problema) {
      setError(
        problema instanceof ErrorApi
          ? mensajeAmable(problema)
          : problema instanceof Error
            ? problema.message
            : 'No se pudo actualizar la foto',
      );
      setVistaPrevia(null);
    } finally {
      setSubiendo(false);
    }
  };

  const fuente = vistaPrevia ? { uri: vistaPrevia } : avatarUrl ? fuenteArchivo(avatarUrl) : null;

  return (
    <View style={estilos.raiz}>
      <View style={[estilos.disco, { backgroundColor: c.surfaceContainer, borderColor: bordeMarca ? c.primary : c.background }]}>
        {fuente ? (
          <Image source={fuente} style={StyleSheet.absoluteFill} accessibilityLabel={`Foto de ${nombre}`} />
        ) : (
          <User size={56} strokeWidth={1.5} color={c.onSurfaceVariant} />
        )}
        {subiendo && (
          <View style={[StyleSheet.absoluteFill, estilos.velo]}>
            <ActivityIndicator color="#ffffff" />
          </View>
        )}
      </View>
      {editable && <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cambiar foto de perfil"
        disabled={subiendo}
        onPress={() => void elegir()}
        style={({ pressed }) => [
          estilos.editar,
          { backgroundColor: pressed ? c.surfaceContainerHighest : c.surfaceContainerHigh, borderColor: c.background },
        ]}
      >
        <Pencil size={15} strokeWidth={2} color={c.onSurface} />
      </Pressable>}
      {error && (
        <Texto accessibilityRole="alert" style={[estilos.error, { color: c.error }]}>
          {error}
        </Texto>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { alignItems: 'center' },
  disco: {
    width: 128,
    height: 128,
    borderRadius: 64,
    borderWidth: 4,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  velo: { backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  editar: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { marginTop: 12, width: 256, textAlign: 'center', fontSize: 12 },
});
