import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { TriangleAlert } from 'lucide-react-native';
import { Boton } from '@/componentes/ui/Boton';
import { Texto } from '@/componentes/ui/Texto';
import { reportarFallo } from '@/fallos';
import { useTema } from '@/tema/tema';

/**
 * Lo que se ve cuando una pantalla se rompe al pintarse.
 *
 * Sin esto, en una versión publicada un `undefined.map` en cualquier pantalla
 * cierra la app entera. Expo Router lo monta en el lugar de la pantalla rota
 * (`unstable_settings.screenErrorBoundary` en el layout raíz), así que las
 * pestañas y la sesión siguen en pie y se puede salir por otro lado.
 *
 * No usa la sesión ni el área segura: tiene que poder pintarse aunque lo que
 * se rompió sea justamente uno de esos proveedores.
 */
export function PantallaFallo({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => reportarFallo(error, 'pantalla rota'), [error]);
  return <AvisoFallo error={error} retry={retry} conVolver={router.canGoBack()} />;
}

/**
 * La última red: se rompió la raíz —un proveedor, las fuentes—. Puede pasar
 * antes de saber si hay sesión, con la bienvenida del sistema todavía encima,
 * así que la retira: si no, la app se quedaría congelada en el logo.
 */
export function FalloRaiz({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    void SplashScreen.hideAsync();
    reportarFallo(error, 'raíz rota');
  }, [error]);
  return <AvisoFallo error={error} retry={retry} conVolver={false} />;
}

function AvisoFallo({ error, retry, conVolver }: ErrorBoundaryProps & { conVolver: boolean }) {
  const { c } = useTema();
  return (
    <View accessibilityRole="alert" style={[estilos.centro, { backgroundColor: c.background }]}>
      <TriangleAlert size={28} strokeWidth={2} color={c.onSurfaceVariant} />
      <Texto variante="subtitulo">Algo salió mal</Texto>
      <Texto tono="variante" style={estilos.texto}>
        Esta pantalla no se pudo mostrar. Vuelve a intentarlo y, si se repite, sal y vuelve a entrar.
      </Texto>
      {__DEV__ && (
        <Texto variante="detalle" style={[estilos.texto, { color: c.error }]}>
          {error.message}
        </Texto>
      )}
      <View style={estilos.botones}>
        <Boton rotulo="Volver a intentar" onPress={() => void retry()} />
        {conVolver && <Boton rotulo="Volver" variante="secundario" onPress={() => router.back()} />}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  texto: { textAlign: 'center' },
  botones: { alignSelf: 'stretch', gap: 8, marginTop: 4 },
});
