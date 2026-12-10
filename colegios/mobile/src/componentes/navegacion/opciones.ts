import { createElement } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import type { NativeStackNavigationOptions } from 'expo-router';
import type { BottomTabNavigationOptions } from 'expo-router/js-tabs';
import { FUENTE, type Tema } from '@/tema/tema';
import { alturaBarra } from './barraSuperpuesta';

/**
 * Barra inferior de los portales. En iOS el material nativo se superpone
 * al contenido; en las demás plataformas conserva la superficie sólida.
 */
export function opcionesPestanas({ c, oscuro }: Tema, margenInferior = 0): BottomTabNavigationOptions {
  return {
    headerShown: false,
    tabBarHideOnKeyboard: true,
    tabBarActiveTintColor: c.primary,
    tabBarInactiveTintColor: c.onSurfaceVariant,
    /* `py-2.5` con icono de 20, `gap-1` y el rótulo: unos 58 de alto, más lo
       que reserve el sistema abajo (la barra de inicio del iPhone). */
    tabBarStyle: {
      height: alturaBarra(margenInferior),
      paddingTop: 8,
      paddingBottom: margenInferior > 0 ? margenInferior : 8,
      backgroundColor: c.surface,
      borderTopColor: c.outlineVariant,
      borderTopWidth: 1,
      ...(Platform.OS === 'ios' ? {
        position: 'absolute' as const,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'transparent',
        borderTopColor: oscuro ? 'rgba(255, 255, 255, 0.16)' : 'rgba(78, 88, 106, 0.18)',
      } : {}),
    },
    ...(Platform.OS === 'ios' ? {
      tabBarBackground: () => createElement(BlurView, {
        intensity: 75,
        tint: oscuro ? 'systemThinMaterialDark' : 'systemThinMaterialLight',
        style: StyleSheet.absoluteFill,
      }),
    } : {}),
    tabBarLabelStyle: { fontFamily: FUENTE.seminegrita, fontSize: 10, lineHeight: 14, marginTop: 4 },
  };
}

/** Las pantallas que se abren encima de las pestañas: cabecera con «atrás». */
export function opcionesPila({ c }: Tema): NativeStackNavigationOptions {
  return {
    headerShadowVisible: false,
    headerStyle: { backgroundColor: c.background },
    headerTintColor: c.primary,
    headerTitleStyle: { fontFamily: FUENTE.seminegrita, color: c.onSurface },
    headerBackButtonDisplayMode: 'minimal',
    contentStyle: { backgroundColor: c.background },
  };
}
