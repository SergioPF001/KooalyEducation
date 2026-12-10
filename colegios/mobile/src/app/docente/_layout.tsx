import { ContextoDisenoPortal } from '@/componentes/portal/contextoDiseno';
import { Stack } from 'expo-router';
import { ContextoAtrasCristal } from '@/componentes/portal/BarraSuperior';
import { entradasDocente } from '@/componentes/portal/MenuCuenta';
import { ContextoMenuCuenta } from '@/componentes/portal/Pagina';
import { useMiAulaForo } from '@/datos/docente';
import { useEstadoTutoria } from '@/datos/docente/tutoria';
import { useTema } from '@/tema/tema';

/**
 * Portal del docente. Solo se monta si la sesión es de docente: el guardia
 * está en el layout raíz.
 *
 * Las pestañas son Inicio, Chat, Horario y Cuenta y lo demás se abre encima con su propia barra superior. El rail
 * web tiene además «Administración» para quien tiene módulos del panel
 * delegados; en la app no existe: ni rutas, ni enlaces, ni pantallas.
 */
export default function LayoutDocente() {
  const { c } = useTema();
  const { aulas } = useMiAulaForo();
  const { estado } = useEstadoTutoria();

  return (
    <ContextoDisenoPortal value="docente">
      <ContextoAtrasCristal value>
        <ContextoMenuCuenta value={entradasDocente({ tieneForo: aulas.length > 0, esTutor: estado?.tutor === true })}>
          <Stack
            screenOptions={{
              headerShown: false,
              gestureEnabled: false,
              contentStyle: { backgroundColor: c.background },
            }}
          >
            <Stack.Screen name="(pestanas)" />
            <Stack.Screen name="clase/[asignacionId]" />
            <Stack.Screen name="tareas" />
            <Stack.Screen name="calificaciones" />
            <Stack.Screen name="actividades-semanales" />
            <Stack.Screen name="tutoria" />
            <Stack.Screen name="foro/index" />
            <Stack.Screen name="foro/[postId]" />
            <Stack.Screen name="chat/[chatId]" />
            <Stack.Screen name="perfil" />
            <Stack.Screen name="apariencia" />
            <Stack.Screen name="seguridad" />
            <Stack.Screen name="nexa" />
            <Stack.Screen name="escanear-asistencia" />
          </Stack>
        </ContextoMenuCuenta>
      </ContextoAtrasCristal>
    </ContextoDisenoPortal>
  );
}
