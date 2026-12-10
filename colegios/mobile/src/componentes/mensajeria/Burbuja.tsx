import { StyleSheet, View } from 'react-native';
import { Clock } from 'lucide-react-native';
import { Avatar } from '@/componentes/portal/Avatar';
import { esImagen, FichaArchivo, MiniaturasImagenes } from '@/componentes/portal/Archivos';
import { Texto } from '@/componentes/ui/Texto';
import { horaCorta, type MensajeVivo } from '@/datos/mensajeria';
import { FUENTE, useTema } from '@/tema/tema';
import { Resaltado } from './Resaltado';

/**
 * Un mensaje del hilo (`Burbuja`): lo propio a la derecha, en burbuja llena
 * de color; lo ajeno a la izquierda, en blanco sin contorno. Texto, adjuntos
 * o las dos cosas.
 */
export function Burbuja({
  mensaje,
  nombre,
  avatar,
  resaltar,
}: {
  mensaje: MensajeVivo;
  nombre: string;
  avatar: string | null;
  resaltar?: string;
}) {
  const { c, oscuro, sombra } = useTema();
  const mio = mensaje.mio;
  const imagenes = mensaje.adjuntos.filter((a) => esImagen(a.nombre));
  const documentos = mensaje.adjuntos.filter((a) => !esImagen(a.nombre));

  return (
    <View style={[estilos.fila, mio && estilos.filaMia]}>
      <Avatar nombre={nombre} url={avatar} tamano={36} tono="gris" />
      <View style={[estilos.columna, { alignItems: mio ? 'flex-end' : 'flex-start' }]}>
        <View style={[estilos.quien, mio && estilos.filaMia]}>
          <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 14, lineHeight: 20 }}>{nombre}</Texto>
          <Texto variante="detalle" tono="variante">
            {horaCorta(mensaje.enviadoEn)}
          </Texto>
          {mensaje.enVuelo && <Clock size={12} strokeWidth={2} color={c.onSurfaceVariant} />}
        </View>

        {mensaje.cuerpo ? (
          <View
            style={[
              estilos.globo,
              mio
                ? { backgroundColor: c.action, borderBottomRightRadius: 3 }
                : {
                    backgroundColor: oscuro ? c.surfaceContainerLow : c.surface,
                    boxShadow: oscuro ? undefined : sombra.sm,
                    borderBottomLeftRadius: 3,
                  },
            ]}
          >
            <Texto style={{ fontSize: 14, lineHeight: 22, color: mio ? c.onAction : c.onSurface }}>
              <Resaltado texto={mensaje.cuerpo} termino={resaltar} />
            </Texto>
          </View>
        ) : null}

        <MiniaturasImagenes imagenes={imagenes} />
        {documentos.map((a) => (
          <FichaArchivo key={a.id} archivo={a} />
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', gap: 10, width: '100%' },
  filaMia: { flexDirection: 'row-reverse' },
  columna: { flexShrink: 1, maxWidth: '82%', gap: 6 },
  quien: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  globo: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
});
