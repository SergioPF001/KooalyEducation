import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { ImageIcon, Paperclip } from 'lucide-react-native';
import type { ChatResumen } from '@contrato';
import { Resaltado } from '@/componentes/mensajeria/Resaltado';
import { Texto } from '@/componentes/ui/Texto';
import { adelanto, autorDelUltimo, rotuloAdjunto } from '@/datos/adelantoChat';
import { useSesion } from '@/sesion/ProveedorSesion';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * La línea bajo el nombre de un chat: «Tú: ¿Qué tal?» o «Lucía: [Imagen
 * adjunta]». El adjunto va en una píldora gris en lugar del nombre del
 * archivo, como en la web.
 */
export function AdelantoChat({
  chat,
  termino,
  tamano,
  alto,
  style,
}: {
  chat: ChatResumen;
  termino: string;
  tamano: number;
  alto: number;
  /** Cómo ocupa el espacio de quien la contiene (en una fila, `flex: 1`). */
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTema();
  const { usuario } = useSesion();
  const autor = autorDelUltimo(chat, usuario?.id);
  const texto = adelanto(chat);
  const tipo = { fontSize: tamano, lineHeight: alto };

  return (
    <View style={[estilos.fila, style]}>
      {autor && (
        <Texto tono="variante" style={tipo}>
          {autor}:
        </Texto>
      )}
      {chat.ultimoAdjunto && (
        <View style={[estilos.pildora, { backgroundColor: c.surfaceContainer }]}>
          {chat.ultimoAdjunto.tipo === 'imagen' ? (
            <ImageIcon size={12} strokeWidth={2} color={c.onSurfaceVariant} />
          ) : (
            <Paperclip size={12} strokeWidth={2} color={c.onSurfaceVariant} />
          )}
          <Texto numberOfLines={1} style={[estilos.rotulo, { color: c.onSurfaceVariant }]}>
            {rotuloAdjunto(chat.ultimoAdjunto)}
          </Texto>
        </View>
      )}
      {texto !== '' && (
        <Texto numberOfLines={1} tono="variante" style={[tipo, estilos.texto]}>
          <Resaltado texto={texto} termino={termino} />
        </Texto>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  pildora: { height: 20, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 8, flexShrink: 0 },
  rotulo: { fontFamily: FUENTE.media, fontSize: 11, lineHeight: 14 },
  texto: { flexShrink: 1 },
});
