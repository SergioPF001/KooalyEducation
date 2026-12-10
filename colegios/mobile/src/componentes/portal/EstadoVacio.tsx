import { StyleSheet, View } from 'react-native';
import { FileText, type LucideIcon } from 'lucide-react-native';
import { useTema } from '@/tema/tema';
import { Boton } from './Botones';
import { Texto } from '@/componentes/ui/Texto';

/**
 * El vacío de los portales (`EstadoVacio` de `@kooaly/api`): el icono en un
 * disco gris, el título, la explicación y, si hay algo que hacer, el botón.
 */
export function EstadoVacio({
  titulo,
  descripcion,
  accion,
  alAccion,
  Icono = FileText,
  compacto = false,
}: {
  titulo: string;
  descripcion: string;
  accion?: string;
  alAccion?: () => void;
  Icono?: LucideIcon;
  compacto?: boolean;
}) {
  const { c } = useTema();
  const disco = compacto ? 56 : 80;
  return (
    <View style={[estilos.raiz, compacto ? estilos.compacto : estilos.amplio]}>
      <View
        style={{
          width: disco,
          height: disco,
          borderRadius: disco / 2,
          backgroundColor: c.surfaceContainerHighest,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icono size={compacto ? 24 : 32} strokeWidth={1.75} color={c.onSurfaceVariant} />
      </View>
      <View style={estilos.textos}>
        <Texto
          variante={compacto ? 'subtitulo' : 'seccion'}
          style={[estilos.centrado, { fontFamily: 'PlusJakartaSans_700Bold' }]}
          accessibilityRole="header"
        >
          {titulo}
        </Texto>
        <Texto
          tono="variante"
          style={[estilos.centrado, compacto ? { fontSize: 12, lineHeight: 20 } : { fontSize: 16, lineHeight: 24 }]}
        >
          {descripcion}
        </Texto>
      </View>
      {accion && alAccion && <Boton rotulo={accion} onPress={alAccion} />}
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  amplio: { minHeight: 320, gap: 16, paddingHorizontal: 24, paddingVertical: 48 },
  compacto: { minHeight: 176, gap: 12, paddingHorizontal: 16, paddingVertical: 24 },
  textos: { maxWidth: 460, gap: 6 },
  centrado: { textAlign: 'center' },
});
