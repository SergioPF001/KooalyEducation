import { DarkTheme, DefaultTheme, ThemeProvider, useSegments } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { NativeTabs } from 'expo-router/native-tabs';
import { CircleUser, House } from 'lucide-react-native';
import { Platform, View } from 'react-native';
import IconoHorario from '@/componentes/iconos/IconoHorario';
import IconoMensajeria from '@/componentes/iconos/IconoMensajeria';
import { opcionesPestanas } from '@/componentes/navegacion/opciones';
import { alturaBarra, ContextoBarraSuperpuesta, espacioBarraSuperpuesta } from '@/componentes/navegacion/barraSuperpuesta';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTema } from '@/tema/tema';
import { BarraPortal } from './BarraPortal';
import { ESPACIO_ACCESO_NEXA, PreguntaleNexa } from '@/componentes/nexa/PreguntaleNexa';
import { useTecladoVisible } from './useTecladoVisible';

/**
 * Cuatro destinos; Cursos, Tareas y Notas se seleccionan dentro de Inicio.
 */
export default function PestanasPortal() {
  const tema = useTema();
  const { bottom } = useSafeAreaInsets();
  const tecladoVisible = useTecladoVisible();
  const segmentos = useSegments();
  const mostrarNexa = !segmentos.some(segmento => segmento === 'cuenta' || segmento === 'horario');

  // iOS 26 dibuja la barra flotante y su selección Liquid Glass de forma nativa.
  if (Platform.OS === 'ios' && Number.parseInt(String(Platform.Version), 10) >= 26) {
    const colorCristal = tema.c.onSurface;
    const fondo = { backgroundColor: tema.c.background };
    return (
      <ThemeProvider value={tema.oscuro ? DarkTheme : DefaultTheme}>
        <NativeTabs
          minimizeBehavior="never"
          labelStyle={{ color: colorCristal }}
          iconColor={{ default: colorCristal, selected: tema.c.primary }}
        >
          {mostrarNexa && !tecladoVisible && (
            <NativeTabs.BottomAccessory>
              <PreguntaleNexa nativo />
            </NativeTabs.BottomAccessory>
          )}
          <NativeTabs.Trigger name="index" contentStyle={fondo}>
            <NativeTabs.Trigger.Label>Inicio</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house' }} />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="mensajes" contentStyle={fondo}>
            <NativeTabs.Trigger.Label>Chat</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon
              sf={{ default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right' }}
            />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="horario" contentStyle={fondo}>
            <NativeTabs.Trigger.Label>Horario</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={{ default: 'calendar', selected: 'calendar' }} />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="cuenta" contentStyle={fondo}>
            <NativeTabs.Trigger.Label>Cuenta</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle' }} />
          </NativeTabs.Trigger>
        </NativeTabs>
      </ThemeProvider>
    );
  }

  return (
    <ContextoBarraSuperpuesta value={(Platform.OS === 'ios' ? espacioBarraSuperpuesta(bottom) : 96 + bottom) + (mostrarNexa ? ESPACIO_ACCESO_NEXA : 0)}>
      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{ ...opcionesPestanas(tema, bottom), tabBarInactiveTintColor: tema.c.onSurface }}
          tabBar={Platform.OS === 'ios' ? undefined : props => <BarraPortal {...props} />}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: 'Inicio',
              tabBarIcon: ({ color }) => <House color={color} size={20} strokeWidth={1.75} />,
            }}
          />
          <Tabs.Screen
            name="mensajes"
            options={{
              title: 'Chat',
              tabBarIcon: ({ color }) => <IconoMensajeria color={color} size={20} strokeWidth={1.75} />,
            }}
          />
          <Tabs.Screen
            name="horario"
            options={{
              title: 'Horario',
              tabBarIcon: ({ color }) => <IconoHorario color={color} size={20} strokeWidth={1.75} />,
            }}
          />
          <Tabs.Screen
            name="cuenta"
            options={{
              title: 'Cuenta',
              tabBarIcon: ({ color }) => <CircleUser color={color} size={20} strokeWidth={1.75} />,
            }}
          />
        </Tabs>
        {Platform.OS === 'ios' && mostrarNexa && !tecladoVisible && (
          <View style={{ position: 'absolute', left: 16, right: 16, bottom: alturaBarra(bottom) + 12 }} pointerEvents="box-none">
            <PreguntaleNexa />
          </View>
        )}
      </View>
    </ContextoBarraSuperpuesta>
  );
}
