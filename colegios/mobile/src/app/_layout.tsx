import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useFonts } from 'expo-font';
/* Por peso y no desde el índice del paquete: el índice arrastra los dieciséis
   archivos de la familia al empaquetado, y la app usa cuatro. */
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { FalloRaiz, PantallaFallo } from '@/componentes/portal/PantallaFallo';
import { Boton } from '@/componentes/ui/Boton';
import { Texto } from '@/componentes/ui/Texto';
import { ProveedorSesion, useSesion } from '@/sesion/ProveedorSesion';
import { ProveedorTiempoReal } from '@/tiempo-real/ProveedorTiempoReal';
import { useTema } from '@/tema/tema';

/* La bienvenida del sistema se queda hasta saber si hay sesión: sin esto se
   vería un instante el acceso antes de saltar al inicio. */
void SplashScreen.preventAutoHideAsync();

/* Si una pantalla se rompe al pintarse, se cambia solo esa pantalla por el
   aviso: las pestañas y la sesión siguen en pie. Lo heredan todos los layouts
   de debajo. */
export const unstable_settings = { screenErrorBoundary: PantallaFallo };

/* Y si lo roto es la raíz misma —un proveedor—, este es el último aviso antes
   de que la app se cierre sola. */
export const ErrorBoundary = FalloRaiz;

export default function Raiz() {
  const [fuentesListas, errorFuentes] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  /* Si las fuentes fallan se sigue con la del sistema: no es motivo para
     dejar a nadie fuera. */
  if (!fuentesListas && !errorFuentes) return null;

  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <ProveedorSesion>
          <ProveedorTiempoReal>
            <Navegacion />
          </ProveedorTiempoReal>
        </ProveedorSesion>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}

/**
 * Los cuatro flujos de la app y quién puede entrar a cada uno.
 *
 *  · `(acceso)`: sin sesión.
 *  · `alumno`: cuentas con rol de alumno.
 *  · `docente`: cuentas con rol de docente.
 *  · `apoderado`: cuentas de padres y apoderados.
 *
 * No hay un quinto. La administración no tiene rutas, pantallas ni enlaces en
 * la app; una dirección desconocida (`kooaly://admin`) cae en `+not-found`,
 * que devuelve al inicio. Cuando un guardia deja de cumplirse —se cerró la
 * sesión, cambió el rol—, Expo Router saca a la persona de ese flujo y borra
 * su historial, así que «atrás» no vuelve a una pantalla ajena.
 */
function Navegacion() {
  const { fase, usuario, portal } = useSesion();
  const { c, oscuro } = useTema();

  /* Lo que queda detrás de las pantallas —la ventana nativa y el marco de la
     navegación— sigue el tema de la app, no el del sistema. Si no, al abrir
     una pantalla encima se ve claro por sus esquinas redondeadas mientras
     entra, y en oscuro parecen esquinas blancas. */
  const temaNavegacion = useMemo(() => {
    const base = oscuro ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, background: c.background, card: c.surface, text: c.onSurface, border: c.outlineVariant, primary: c.primary },
    };
  }, [c, oscuro]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.background);
  }, [c.background]);

  useEffect(() => {
    if (fase !== 'comprobando') void SplashScreen.hideAsync();
  }, [fase]);

  if (fase === 'comprobando') return null;
  if (fase === 'sin-conexion') return <SinConexion />;

  return (
    <ThemeProvider value={temaNavegacion}>
      <StatusBar style={oscuro ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          // Se vuelve solo con el «atrás» de la barra superior, no deslizando desde el borde.
          gestureEnabled: false,
          contentStyle: { backgroundColor: c.background },
        }}
      >
        <Stack.Screen name="index" />

        <Stack.Protected guard={!usuario}>
          <Stack.Screen name="(acceso)" options={{ gestureEnabled: false, fullScreenGestureEnabled: false }} />
        </Stack.Protected>

        <Stack.Protected guard={portal === 'alumno'}>
          <Stack.Screen name="alumno" />
        </Stack.Protected>

        <Stack.Protected guard={portal === 'docente'}>
          <Stack.Screen name="docente" options={{ gestureEnabled: false }} />
        </Stack.Protected>

        <Stack.Protected guard={portal === 'apoderado'}>
          <Stack.Screen name="apoderado" options={{ gestureEnabled: false }} />
        </Stack.Protected>

        <Stack.Screen name="+not-found" />
      </Stack>
    </ThemeProvider>
  );
}

/** Había sesión guardada, pero el servidor no contestó al abrir. */
function SinConexion() {
  const { reintentar } = useSesion();
  const { c } = useTema();
  return (
    <View style={[estilos.centro, { backgroundColor: c.background }]}>
      <Texto variante="subtitulo">Sin conexión</Texto>
      <Texto tono="variante" style={estilos.texto}>
        No pudimos contactar con el colegio. Revisa tu red y vuelve a intentarlo.
      </Texto>
      <Boton rotulo="Reintentar" onPress={reintentar} />
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  texto: { textAlign: 'center' },
});
