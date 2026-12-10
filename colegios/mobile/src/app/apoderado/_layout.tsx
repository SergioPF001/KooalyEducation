import { ContextoDisenoPortal } from '@/componentes/portal/contextoDiseno';
import { Stack } from 'expo-router';
import { SelectorHijo } from '@/componentes/apoderado/SelectorHijo';
import { ContextoAccesoBarra, ContextoAtrasCristal } from '@/componentes/portal/BarraSuperior';
import { entradasApoderado } from '@/componentes/portal/MenuCuenta';
import { ContextoMenuCuenta } from '@/componentes/portal/Pagina';
import { ProveedorHijo } from '@/datos/apoderado/ContextoHijo';
import { useTema } from '@/tema/tema';

const ENTRADAS = entradasApoderado();

/**
 * Portal de padres y apoderados. Solo se monta si la sesión es de apoderado:
 * el guardia está en el layout raíz.
 *
 * Todo se lee desde un hijo: el proveedor lo elige una vez y el selector de
 * la barra superior lo cambia en cualquier pantalla. Las pestañas son
 * Inicio, Chat, Horario y Cuenta y lo demás
 * (el curso, el perfil, Nexa, un chat) se abre encima con su propia barra.
 */
export default function LayoutApoderado() {
  const { c } = useTema();

  return (
    <ContextoDisenoPortal value="apoderado">
      <ProveedorHijo>
        <ContextoAtrasCristal value>
          <ContextoAccesoBarra value={<SelectorHijo extendido />}>
            <ContextoMenuCuenta value={ENTRADAS}>
              <Stack
                screenOptions={{
                  headerShown: false,
                  gestureEnabled: false,
                  contentStyle: { backgroundColor: c.background },
                }}
              >
                <Stack.Screen name="(pestanas)" />
                <Stack.Screen name="curso/[asignacionId]" />
                <Stack.Screen name="perfil" />
                <Stack.Screen name="apariencia" />
                <Stack.Screen name="seguridad" />
                <Stack.Screen name="nexa" />
                <Stack.Screen name="chat/[chatId]" />
              </Stack>
            </ContextoMenuCuenta>
          </ContextoAccesoBarra>
        </ContextoAtrasCristal>
      </ProveedorHijo>
    </ContextoDisenoPortal>
  );
}
