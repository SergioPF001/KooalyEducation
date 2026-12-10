import { Stack, useLocalSearchParams } from 'expo-router';
import { ProveedorCurso } from '@/datos/alumno/ContextoCurso';
import { useTema } from '@/tema/tema';

/**
 * Un curso: la portada con el temario y, encima, cada pieza que se abre. El
 * esquema vive aquí, en la ruta padre, como en la web: navegar dentro del
 * curso no lo vuelve a pedir.
 */
export default function LayoutCurso() {
  const { asignacionId } = useLocalSearchParams<{ asignacionId: string }>();
  const { c } = useTema();
  return (
    <ProveedorCurso asignacionId={asignacionId}>
      <Stack screenOptions={{ headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: c.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="leccion/[leccionId]" />
        <Stack.Screen name="tarea/[actividadId]" />
        <Stack.Screen name="evaluacion/[actividadId]" />
        <Stack.Screen name="anuncio/[anuncioId]" />
        <Stack.Screen name="quiz/[actividadId]" options={{ gestureEnabled: false, headerBackButtonMenuEnabled: false }} />
      </Stack>
    </ProveedorCurso>
  );
}
