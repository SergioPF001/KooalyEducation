import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { mensajeAmable, type ErrorApi } from '@/api/errores';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';

/**
 * La franja de estado de los portales (`EstadoCarga` de `@kooaly/api`): va
 * sobre el contenido en vez de sustituirlo, así una recarga no vacía la
 * pantalla y un fallo de red no borra lo que se estaba mirando.
 */
export function EstadoCarga({
  cargando,
  error,
  recargar,
  que = 'la información',
}: {
  cargando: boolean;
  error: ErrorApi | null;
  recargar?: () => void;
  que?: string;
}) {
  const { c } = useTema();

  if (error) {
    return (
      <View
        accessibilityRole="alert"
        style={[estilos.error, { backgroundColor: c.errorContainer, borderColor: c.outlineVariant }]}
      >
        <Texto style={[estilos.textoError, { color: c.error }]}>
          No se pudo cargar {que}. {mensajeAmable(error)}
        </Texto>
        {recargar && (
          <Pressable
            accessibilityRole="button"
            onPress={recargar}
            style={({ pressed }) => [
              estilos.reintentar,
              {
                borderColor: c.outlineVariant,
                backgroundColor: pressed ? c.surfaceContainer : c.surface,
              },
            ]}
          >
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14 }}>Reintentar</Texto>
          </Pressable>
        )}
      </View>
    );
  }

  if (cargando) {
    return (
      <View accessibilityRole="progressbar" style={estilos.cargando}>
        <ActivityIndicator size="small" color={c.primary} />
        <Texto tono="variante">Cargando {que}…</Texto>
      </View>
    );
  }

  return null;
}

const estilos = StyleSheet.create({
  error: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  textoError: { flex: 1, minWidth: 160 },
  reintentar: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
  },
  cargando: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
