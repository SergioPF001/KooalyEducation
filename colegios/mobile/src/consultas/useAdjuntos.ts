import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import {
  formatoPeso,
  subirArchivo,
  tiposAceptados,
  type AmbitoArchivo,
  type ArchivoLocal,
} from '@/api/archivos';
import { ErrorApi, mensajeAmable } from '@/api/errores';

/** Un archivo en cola de subida, con su estado para pintarlo. */
export interface AdjuntoEnCurso {
  /** Identificador local; el del servidor llega al terminar. */
  id: string;
  nombre: string;
  peso: string;
  bytes: number;
  mime: string;
  avance: number;
  archivoId: string | null;
  error: string | null;
  /** La propia imagen elegida, para verla antes de que termine de subir. */
  vistaPrevia: string | null;
}

let siguiente = 0;

/**
 * Adjuntos de un formulario, como `useAdjuntos` de la web: se suben al
 * elegirlos, no al enviar. Así «enviar» solo manda los identificadores, que
 * es instantáneo aunque el archivo pese, y un fallo de subida no se lleva el
 * mensaje entero.
 */
export function useAdjuntos(ambito: AmbitoArchivo, opciones: { pesoMaximo?: number } = {}) {
  const { pesoMaximo } = opciones;
  const [adjuntos, setAdjuntos] = useState<AdjuntoEnCurso[]>([]);
  const controles = useRef(new Map<string, AbortController>());

  useEffect(() => {
    const vivos = controles.current;
    return () => {
      for (const control of vivos.values()) control.abort();
    };
  }, []);

  const actualizar = (id: string, cambios: Partial<AdjuntoEnCurso>) =>
    setAdjuntos((lista) => lista.map((a) => (a.id === id ? { ...a, ...cambios } : a)));

  const subir = useCallback(
    (archivos: ArchivoLocal[]) => {
      for (const archivo of archivos) {
        const id = `local-${++siguiente}`;
        /* Lo que pasa del tope de esta pantalla se dice en el acto, sin subirlo. */
        if (pesoMaximo && archivo.bytes > pesoMaximo) {
          setAdjuntos((lista) => [
            ...lista,
            {
              id,
              nombre: archivo.nombre,
              peso: formatoPeso(archivo.bytes),
              bytes: archivo.bytes,
              mime: archivo.mime,
              avance: 0,
              archivoId: null,
              error: `«${archivo.nombre}» supera los ${Math.round(pesoMaximo / 1024 / 1024)} MB.`,
              vistaPrevia: null,
            },
          ]);
          continue;
        }
        const control = new AbortController();
        controles.current.set(id, control);
        setAdjuntos((lista) => [
          ...lista,
          {
            id,
            nombre: archivo.nombre,
            peso: formatoPeso(archivo.bytes),
            bytes: archivo.bytes,
            mime: archivo.mime,
            avance: 0,
            archivoId: null,
            error: null,
            vistaPrevia: /^image\//.test(archivo.mime) ? archivo.uri : null,
          },
        ]);
        subirArchivo(ambito, archivo, {
          senal: control.signal,
          alAvanzar: (avance) => actualizar(id, { avance }),
        })
          .then((guardado) => actualizar(id, { archivoId: guardado.id, avance: 100 }))
          .catch((error: unknown) => {
            if (error instanceof Error && error.name === 'AbortError') return;
            actualizar(id, {
              error:
                error instanceof ErrorApi
                  ? mensajeAmable(error)
                  : error instanceof Error
                    ? error.message
                    : 'No se pudo subir el archivo.',
            });
          })
          .finally(() => controles.current.delete(id));
      }
    },
    [ambito, pesoMaximo],
  );

  /** Documentos del teléfono, de iCloud o de Drive: el selector del sistema. */
  const elegirDocumentos = useCallback(async () => {
    const resultado = await DocumentPicker.getDocumentAsync({
      type: tiposAceptados(ambito),
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (resultado.canceled) return;
    subir(
      resultado.assets.map((a) => ({
        uri: a.uri,
        nombre: a.name,
        mime: a.mimeType ?? 'application/octet-stream',
        bytes: a.size ?? 0,
      })),
    );
  }, [ambito, subir]);

  /** Fotos de la galería. */
  const elegirFotos = useCallback(async () => {
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.85,
    });
    if (resultado.canceled) return;
    subir(resultado.assets.map(desdeImagen));
  }, [subir]);

  /** Una foto con la cámara: la hoja de trabajo hecha a mano, por ejemplo. */
  const tomarFoto = useCallback(async () => {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Sin acceso a la cámara', 'Permite el acceso a la cámara en Ajustes para tomar la foto.');
      return;
    }
    const resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (resultado.canceled) return;
    subir(resultado.assets.map(desdeImagen));
  }, [subir]);

  const quitar = useCallback((id: string) => {
    controles.current.get(id)?.abort();
    controles.current.delete(id);
    setAdjuntos((lista) => lista.filter((a) => a.id !== id));
  }, []);

  const limpiar = useCallback(() => {
    for (const control of controles.current.values()) control.abort();
    controles.current.clear();
    setAdjuntos([]);
  }, []);

  return {
    adjuntos,
    elegirDocumentos,
    elegirFotos,
    tomarFoto,
    quitar,
    limpiar,
    subiendo: adjuntos.some((a) => !a.archivoId && !a.error),
    idsListos: adjuntos.flatMap((a) => (a.archivoId ? [a.archivoId] : [])),
  };
}

/** La foto elegida como archivo para subir, con un nombre con extensión. */
export function desdeImagen(a: ImagePicker.ImagePickerAsset): ArchivoLocal {
  const mime = a.mimeType ?? 'image/jpeg';
  const extension = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const nombre = a.fileName && /\.[a-z0-9]+$/i.test(a.fileName) ? a.fileName : `foto-${Date.now()}.${extension}`;
  return { uri: a.uri, nombre: nombre.replace(/\.heic$/i, '.jpg'), mime: mime === 'image/heic' ? 'image/jpeg' : mime, bytes: a.fileSize ?? 1 };
}
