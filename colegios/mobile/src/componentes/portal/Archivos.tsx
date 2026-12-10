import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Download, Eye, FileText } from 'lucide-react-native';
import { fuenteArchivo, formatoPeso } from '@/api/archivos';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';
import { VisorImagenes } from './VisorImagenes';
import { sePuedeVer, useVistaArchivo } from './VisorArchivo';

export interface ArchivoVisible {
  id: string;
  nombre: string;
  bytes?: number;
}

/** ¿Se ve como imagen? Por la extensión, como `formatoDe` de la web. */
export const esImagen = (nombre: string) => /\.(png|jpe?g|gif|webp|avif)$/i.test(nombre);

/**
 * Un documento como ficha pulsable: abre el visor o permite compartirlo
 * cuando el formato no admite vista previa.
 */
export function FichaArchivo({
  archivo,
  style,
  tarjeta = true,
}: {
  archivo: ArchivoVisible;
  style?: StyleProp<ViewStyle>;
  /** Con relieve de tarjeta (chat) o con borde (entregas). */
  tarjeta?: boolean;
}) {
  const { c, oscuro, sombra } = useTema();
  const { abrir, abriendo, vista } = useVistaArchivo(archivo.id, archivo.nombre);

  return (
    <>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir ${archivo.nombre}`}
      onPress={() => void abrir()}
      style={({ pressed }) => [
        estilos.ficha,
        tarjeta
          ? {
              backgroundColor: oscuro ? (pressed ? c.surfaceContainer : c.surfaceContainerLow) : c.surface,
              boxShadow: oscuro ? undefined : pressed ? sombra.md : sombra.sm,
            }
          : {
              borderWidth: 1,
              borderColor: c.outlineVariant,
              backgroundColor: pressed ? c.surfaceContainer : c.surface,
            },
        style,
      ]}
    >
      <FileText size={16} strokeWidth={2} color={c.onSurfaceVariant} />
      <Texto numberOfLines={1} style={estilos.nombre}>
        {archivo.nombre}
      </Texto>
      {archivo.bytes !== undefined && archivo.bytes > 0 && (
        <Texto tono="variante" style={{ fontSize: 13 }}>
          {formatoPeso(archivo.bytes)}
        </Texto>
      )}
      {abriendo ? (
        <ActivityIndicator size="small" color={c.onSurfaceVariant} />
      ) : sePuedeVer(archivo.nombre) ? (
        <Eye size={14} strokeWidth={2} color={c.onSurfaceVariant} />
      ) : (
        <Download size={14} strokeWidth={2} color={c.onSurfaceVariant} />
      )}
    </Pressable>
    {vista}
    </>
  );
}

/** Las imágenes de un mensaje o una entrega, en miniatura; se abren en grande. */
export function MiniaturasImagenes({ imagenes, tamano = 120 }: { imagenes: ArchivoVisible[]; tamano?: number }) {
  const { c } = useTema();
  const [abierta, setAbierta] = useState<number | null>(null);
  if (imagenes.length === 0) return null;

  return (
    <View style={estilos.miniaturas}>
      {imagenes.map((img, i) => (
        <Pressable
          key={img.id}
          accessibilityRole="imagebutton"
          accessibilityLabel={`Ver ${img.nombre}`}
          onPress={() => setAbierta(i)}
          style={[estilos.miniatura, { width: tamano, height: tamano, backgroundColor: c.surfaceContainer }]}
        >
          <Image source={fuenteArchivo(img.id)} resizeMode="cover" style={{ width: tamano, height: tamano }} />
        </Pressable>
      ))}
      {abierta !== null && (
        <VisorImagenes
          imagenes={imagenes.map((img) => ({ id: img.id, nombre: img.nombre }))}
          inicial={abierta}
          alCerrar={() => setAbierta(null)}
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  ficha: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  nombre: { flexShrink: 1, fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 },
  miniaturas: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniatura: { borderRadius: 12, overflow: 'hidden' },
});
