import { Stack, useLocalSearchParams } from 'expo-router';
import { ProveedorClase } from '@/datos/docente/ContextoClase';
import { useTema } from '@/tema/tema';

/**
 * Una clase: la portada con el temario y, encima, cada pieza, su formulario
 * y su revisión. El temario vive aquí, en la ruta padre, como en la web:
 * abrir una pieza o volver de editarla no lo vuelve a pedir.
 */
export default function LayoutClase() {
  const { asignacionId } = useLocalSearchParams<{ asignacionId: string }>();
  const { c } = useTema();
  return (
    <ProveedorClase asignacionId={asignacionId}>
      <Stack screenOptions={{ headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: c.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="contenido/[contenidoId]" />
        <Stack.Screen name="actividad/[actividadId]" />
        <Stack.Screen name="anuncio/[anuncioId]" />
        <Stack.Screen name="editar" />
        <Stack.Screen name="tarea/[actividadId]" />
        <Stack.Screen name="evaluacion/[actividadId]" />
      </Stack>
    </ProveedorClase>
  );
}
