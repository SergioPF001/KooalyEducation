import { Stack, useLocalSearchParams } from 'expo-router';
import { ContextoTemario, type OpcionesTemario } from '@/componentes/curso/Temario';
import { ProveedorCursoHijo } from '@/datos/apoderado/curso';
import { rutaItemHijo } from '@/datos/apoderado/rutas';
import { useTema } from '@/tema/tema';

/* El temario del alumno, de consulta: sus piezas abren el lector de la
   familia y no pinta estados de entrega que el índice no conoce. */
const TEMARIO: OpcionesTemario = { rutaItem: rutaItemHijo, conEstados: false, disenoMovil: true };

/**
 * Un curso del hijo: la portada con el temario y, encima, cada pieza. El
 * esquema vive aquí, en la ruta padre: pasar de una pieza a otra no lo
 * vuelve a pedir.
 */
export default function LayoutCursoHijo() {
  const { asignacionId } = useLocalSearchParams<{ asignacionId: string }>();
  const { c } = useTema();
  return (
    <ProveedorCursoHijo asignacionId={asignacionId}>
      <ContextoTemario value={TEMARIO}>
        <Stack screenOptions={{ headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: c.background } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="leccion/[leccionId]" />
          <Stack.Screen name="actividad/[actividadId]" />
          <Stack.Screen name="anuncio/[anuncioId]" />
        </Stack>
      </ContextoTemario>
    </ProveedorCursoHijo>
  );
}
