import { useState } from 'react';
import { Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, CircleAlert, FileText, ImageIcon, Paperclip, X } from 'lucide-react-native';
import { Avatar } from '@/componentes/portal/Avatar';
import { Hoja } from '@/componentes/portal/Hoja';
import { Texto } from '@/componentes/ui/Texto';
import type { useAdjuntos } from '@/consultas/useAdjuntos';
import { FUENTE, useTema } from '@/tema/tema';

type Adjuntos = ReturnType<typeof useAdjuntos>;

/**
 * La barra de redacción (`Redactor`): retrato, campo, adjuntar y enviar. Sin
 * micrófono ni emojis: el chat es texto y archivos.
 */
export function Redactor({
  miNombre,
  miAvatar,
  texto,
  alEscribir,
  adjuntos,
  alEnviar,
  deshabilitado,
}: {
  miNombre: string;
  miAvatar: string | null;
  texto: string;
  alEscribir: (texto: string) => void;
  adjuntos: Adjuntos;
  alEnviar: () => void;
  /** El chat bloqueado: se lee, no se escribe. */
  deshabilitado?: string;
}) {
  const { c, oscuro } = useTema();
  const margenes = useSafeAreaInsets();
  const [menu, setMenu] = useState(false);
  const imagenes = adjuntos.adjuntos.filter((a) => a.vistaPrevia);
  const documentos = adjuntos.adjuntos.filter((a) => !a.vistaPrevia);
  const conError = adjuntos.adjuntos.filter((a) => a.error);
  const puedeEnviar = Boolean(texto.trim() || adjuntos.idsListos.length) && !adjuntos.subiendo;

  const elegir = (accion: () => Promise<void>) => {
    setMenu(false);
    /* La hoja tiene que terminar de cerrarse antes de abrir el selector del
       sistema: iOS no presenta dos pantallas modales a la vez. */
    setTimeout(() => void accion(), 350);
  };

  return (
    <View
      style={[
        estilos.raiz,
        { borderTopColor: c.outlineVariant, backgroundColor: c.surface, paddingBottom: 12 + margenes.bottom },
      ]}
    >
      {imagenes.length > 0 && (
        <View style={estilos.miniaturas}>
          {imagenes.map((a) => (
            <View key={a.id}>
              <View style={[estilos.miniatura, { backgroundColor: c.surfaceContainer }, a.error && { borderWidth: 2, borderColor: c.error }]}>
                <Image source={{ uri: a.vistaPrevia ?? '' }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                {!a.archivoId && !a.error && (
                  <View style={estilos.velo}>
                    <Texto style={{ color: '#ffffff', fontFamily: FUENTE.seminegrita, fontSize: 11 }}>{a.avance}%</Texto>
                  </View>
                )}
                {a.error && (
                  <View style={estilos.velo}>
                    <CircleAlert size={18} strokeWidth={2} color="#ffffff" />
                  </View>
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Quitar ${a.nombre}`}
                hitSlop={8}
                onPress={() => adjuntos.quitar(a.id)}
                style={[estilos.quitar, { backgroundColor: c.inverseSurface }]}
              >
                <X size={12} strokeWidth={2.5} color={c.inverseOnSurface} />
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {documentos.length > 0 && (
        <View style={estilos.documentos}>
          {documentos.map((a) => (
            <View
              key={a.id}
              style={[estilos.documento, { borderColor: a.error ? c.error : c.outlineVariant, backgroundColor: c.surface }]}
            >
              <Texto numberOfLines={1} style={{ flexShrink: 1, fontFamily: FUENTE.media, fontSize: 13 }}>
                {a.nombre}
              </Texto>
              <Texto tono="variante" style={{ fontSize: 13 }}>
                {a.archivoId || a.error ? a.peso : `${a.avance}%`}
              </Texto>
              <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${a.nombre}`} hitSlop={8} onPress={() => adjuntos.quitar(a.id)}>
                <X size={14} strokeWidth={2} color={c.onSurfaceVariant} />
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {conError.map((a) => (
        <Texto key={a.id} accessibilityRole="alert" style={{ fontFamily: FUENTE.media, fontSize: 12, lineHeight: 16, color: c.error }}>
          {a.error}
        </Texto>
      ))}

      {deshabilitado ? (
        <Texto tono="variante" style={{ textAlign: 'center', paddingVertical: 12 }}>
          {deshabilitado}
        </Texto>
      ) : (
        <View
          style={[
            estilos.barra,
            { borderColor: c.outlineVariant, backgroundColor: oscuro ? c.surfaceContainerLowest : c.surfaceContainerLow },
          ]}
        >
          <Avatar nombre={miNombre} url={miAvatar} tamano={32} tono="gris" />
          <TextInput
            value={texto}
            onChangeText={alEscribir}
            placeholder="Tu mensaje"
            placeholderTextColor={c.onSurfaceVariant}
            accessibilityLabel="Escribir un mensaje"
            multiline
            style={[estilos.campo, { color: c.onSurface }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Adjuntar archivo"
            hitSlop={6}
            onPress={() => setMenu(true)}
            style={({ pressed }) => [estilos.clip, pressed && { backgroundColor: c.surfaceContainer }]}
          >
            <Paperclip size={18} strokeWidth={1.75} color={c.onSurfaceVariant} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!puedeEnviar}
            onPress={alEnviar}
            style={({ pressed }) => [
              estilos.enviar,
              {
                borderColor: c.outlineVariant,
                backgroundColor: pressed ? c.surfaceContainer : c.surface,
                opacity: puedeEnviar ? 1 : 0.4,
              },
            ]}
          >
            <Texto style={{ fontFamily: FUENTE.media, fontSize: 13 }}>Enviar</Texto>
          </Pressable>
        </View>
      )}

      <Hoja visible={menu} alCerrar={() => setMenu(false)} titulo="Adjuntar">
        <OpcionAdjuntar icono={ImageIcon} rotulo="Fotos" detalle="De la galería" alPulsar={() => elegir(adjuntos.elegirFotos)} />
        <OpcionAdjuntar icono={Camera} rotulo="Cámara" detalle="Tomar una foto ahora" alPulsar={() => elegir(adjuntos.tomarFoto)} />
        <OpcionAdjuntar
          icono={FileText}
          rotulo="Documento"
          detalle="PDF, Word, Excel, PowerPoint o ZIP"
          alPulsar={() => elegir(adjuntos.elegirDocumentos)}
        />
      </Hoja>
    </View>
  );
}

export function OpcionAdjuntar({
  icono: Icono,
  rotulo,
  detalle,
  alPulsar,
}: {
  icono: typeof Camera;
  rotulo: string;
  detalle: string;
  alPulsar: () => void;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={alPulsar}
      style={({ pressed }) => [estilos.opcion, pressed && { backgroundColor: c.surfaceContainer }]}
    >
      <Icono size={20} strokeWidth={2} color={c.onSurfaceVariant} />
      <View style={{ flex: 1 }}>
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 15 }}>{rotulo}</Texto>
        <Texto variante="detalle" tono="variante">
          {detalle}
        </Texto>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  raiz: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  miniaturas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  miniatura: { width: 64, height: 64, borderRadius: 8, overflow: 'hidden' },
  velo: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  quitar: {
    position: 'absolute',
    right: -6,
    top: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  documentos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  documento: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  barra: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 24,
    borderWidth: 1,
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 6,
  },
  campo: {
    flex: 1,
    minHeight: 36,
    maxHeight: 120,
    fontFamily: FUENTE.normal,
    fontSize: 14,
    lineHeight: 20,
    paddingTop: 8,
    paddingBottom: 8,
    textAlignVertical: 'center',
  },
  clip: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  enviar: { height: 36, paddingHorizontal: 14, borderRadius: 7, borderWidth: 1, justifyContent: 'center' },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingHorizontal: 12, borderRadius: 12 },
});
