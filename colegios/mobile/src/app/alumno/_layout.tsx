import { Stack } from 'expo-router';
import BienvenidaAlumno from '@/componentes/bienvenida/BienvenidaAlumno';
import { ContextoAtrasCristal } from '@/componentes/portal/BarraSuperior';
import { entradasAlumno } from '@/componentes/portal/MenuCuenta';
import { ContextoMenuCuenta } from '@/componentes/portal/Pagina';
import { useEncuestaAbierta } from '@/datos/alumno';
import { ProveedorHorario } from '@/datos/alumno/ProveedorHorario';
import { useTema } from '@/tema/tema';

/**
 * Portal del alumno. Solo se monta si la sesión es de alumno: el guardia está
 * en el layout raíz.
 *
 * Las pestañas son Inicio, Chat, Horario y Cuenta; lo demás se abre encima
 * con su propia barra superior, que ya
 * trae «atrás»; por eso la pila no pinta cabecera.
 */
export default function LayoutAlumno() {
  const { c } = useTema();
  const encuestaAbierta = useEncuestaAbierta();

  return (
    <BienvenidaAlumno>
    <ContextoAtrasCristal value>
      <ProveedorHorario>
        <ContextoMenuCuenta value={entradasAlumno(encuestaAbierta)}>
          <Stack screenOptions={{ headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: c.background } }}>
            <Stack.Screen name="(pestanas)" />
            <Stack.Screen name="notas" />
            <Stack.Screen name="carne-digital" />
            <Stack.Screen name="actividades-semanales" />
            <Stack.Screen name="foro/index" />
            <Stack.Screen name="foro/[postId]" />
            <Stack.Screen name="nexa" />
            <Stack.Screen name="chat/[chatId]" />
            <Stack.Screen name="evaluar-docentes" />
            <Stack.Screen name="curso/[asignacionId]" options={{ gestureEnabled: false, headerBackButtonMenuEnabled: false }} />
          </Stack>
        </ContextoMenuCuenta>
      </ProveedorHorario>
    </ContextoAtrasCristal>
    </BienvenidaAlumno>
  );
}
