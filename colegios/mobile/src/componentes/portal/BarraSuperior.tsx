import { createContext, Fragment, use, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useSesion } from '@/sesion/ProveedorSesion';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';
import { Avatar } from './Avatar';
import { MenuCuenta, type EntradaCuenta } from './MenuCuenta';

export interface Migas {
  /** Tramos previos, en gris («Académico»). */
  grupos?: string[];
  /** La pantalla actual, en negro («Tareas»). */
  actual: string;
}

/** Alto de la barra sin el margen del sistema: el `h-16` de la web. */
export const ALTO_BARRA = 64;

/** El botón de volver de ambos portales comparte el material de la barra iOS. */
export const ContextoAtrasCristal = createContext(false);

/**
 * Lo que un portal suma a la barra antes del avatar: en el de padres, el
 * selector del hijo, porque todo el portal se lee desde él.
 */
export const ContextoAccesoBarra = createContext<ReactNode>(null);

/**
 * La barra superior de los portales (`TopNavBar`): migas de pan a la
 * izquierda y el avatar de cuenta a la derecha, `h-16`, filete inferior y
 * fondo `surface` en claro y `background` en oscuro, que es lo que la separa
 * de las tarjetas.
 *
 * En las pantallas que se abren encima suma «atrás»: la web vuelve por el
 * rail o el navegador; el teléfono necesita su flecha.
 */
export function BarraSuperior({
  migas,
  atras = false,
  entradas,
}: {
  migas: Migas;
  atras?: boolean;
  entradas: EntradaCuenta[];
}) {
  const { c, oscuro } = useTema();
  const atrasCristal = use(ContextoAtrasCristal) && Platform.OS === 'ios';
  const cristalNativo = atrasCristal && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
  const { usuario } = useSesion();
  const margenes = useSafeAreaInsets();
  const acceso = use(ContextoAccesoBarra);
  const [menu, setMenu] = useState(false);
  const nombre = usuario ? `${usuario.nombres} ${usuario.apellidos}`.trim() : '';

  return (
    <View
      style={{
        paddingTop: margenes.top,
        backgroundColor: oscuro ? c.background : c.surface,
        borderBottomWidth: 1,
        borderBottomColor: c.outlineVariant,
      }}
    >
      <View style={[estilos.barra, { paddingLeft: atras ? 8 : 24 }]}>
        {atras && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Atrás"
            hitSlop={8}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            style={({ pressed }) => [
              estilos.atras,
              atrasCristal && [
                estilos.atrasCristal,
                {
                  borderColor: oscuro ? 'rgba(255,255,255,0.2)' : 'rgba(67,83,112,0.2)',
                  boxShadow: oscuro ? '0 4px 16px rgba(0,0,0,0.24)' : '0 4px 16px rgba(23,42,70,0.15)',
                },
                pressed && { transform: [{ scale: 0.94 }] },
              ],
              !atrasCristal && pressed && { backgroundColor: c.surfaceContainer },
            ]}
          >
            {cristalNativo ? (
              <GlassView
                pointerEvents="none"
                glassEffectStyle="regular"
                colorScheme={oscuro ? 'dark' : 'light'}
                style={[StyleSheet.absoluteFill, estilos.materialCristal]}
              />
            ) : atrasCristal ? (
              <BlurView
                pointerEvents="none"
                intensity={75}
                tint={oscuro ? 'systemThinMaterialDark' : 'systemThinMaterialLight'}
                style={[StyleSheet.absoluteFill, estilos.materialCristal]}
              />
            ) : null}
            <ChevronLeft size={24} strokeWidth={2} color={c.onSurface} />
          </Pressable>
        )}

        <View accessibilityRole="header" style={estilos.migas}>
          {(migas.grupos ?? []).map((g) => (
            <Fragment key={g}>
              <Texto tono="variante" numberOfLines={1} style={estilos.grupo}>
                {g}
              </Texto>
              <ChevronRight size={14} strokeWidth={2} color={c.onSurfaceVariant} />
            </Fragment>
          ))}
          <Texto numberOfLines={1} style={estilos.actual}>
            {migas.actual}
          </Texto>
        </View>

        {acceso}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cuenta"
          accessibilityState={{ expanded: menu }}
          onPress={() => setMenu(true)}
          hitSlop={6}
          style={[
            estilos.avatar,
            {
              borderColor: c.primary,
              transform: [{ scale: menu ? 1.1 : 1 }],
              boxShadow: menu ? `0 0 14px 4px ${c.brandA30}` : undefined,
            },
          ]}
        >
          <Avatar nombre={nombre} url={usuario?.avatarUrl} tamano={30} />
        </Pressable>
      </View>

      <MenuCuenta
        visible={menu}
        alCerrar={() => setMenu(false)}
        entradas={entradas}
        arriba={margenes.top + ALTO_BARRA}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    height: ALTO_BARRA,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingRight: 20,
  },
  atras: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -4,
  },
  atrasCristal: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  materialCristal: { borderRadius: 22 },
  migas: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  grupo: { flexShrink: 1, fontSize: 14 },
  actual: { flexShrink: 1, fontSize: 14, fontFamily: FUENTE.normal },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
