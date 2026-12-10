import { createContext, use, type ReactNode, type Ref } from 'react';
import { RefreshControl, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTema } from '@/tema/tema';
import { ContextoBarraSuperpuesta } from '@/componentes/navegacion/barraSuperpuesta';
import { Texto } from '@/componentes/ui/Texto';
import { MODO_OCULTAR_TECLADO } from '@/componentes/ui/teclado';
import { ContextoDisenoPortal, ContextoIntegrado } from './contextoDiseno';
import { CabeceraPortal } from './CabeceraPortal';
import { ContextoAccesoBarra } from './BarraSuperior';
import { BarraSuperior, type Migas } from './BarraSuperior';
import type { EntradaCuenta } from './MenuCuenta';

/** Lo que ofrece el menú de cuenta en este portal; lo fija su layout. */
export const ContextoMenuCuenta = createContext<EntradaCuenta[]>([]);

/**
 * El marco de cada pantalla con sesión: la barra superior y debajo el
 * `<main>` de la web —`bg-background`, `px-6 pt-8 pb-10` y `gap-6` entre
 * bloques—, con su desplazamiento y «deslizar para recargar».
 */
export function Pagina({
  migas,
  atras = false,
  children,
  alRecargar,
  recargando = false,
  desplazable = true,
  /** Las pestañas ya dejan sitio abajo; una pantalla apilada, no. */
  bordeInferior = false,
  contenido,
  pie,
  propsDesplazable,
  refDesplazable,
  cabecera,
  fondo,
}: {
  migas: Migas;
  atras?: boolean;
  children: ReactNode;
  alRecargar?: () => void;
  recargando?: boolean;
  desplazable?: boolean;
  bordeInferior?: boolean;
  /** Para cambiar los márgenes del contenido (el inicio usa `pt-5`). */
  contenido?: StyleProp<ViewStyle>;
  /** Algo fijo al pie, fuera del desplazamiento: el redactor del chat. */
  pie?: ReactNode;
  propsDesplazable?: Omit<ScrollViewProps, 'contentContainerStyle' | 'refreshControl'>;
  /** Para llevar a la vista lo que el teclado tapa y no es un `TextInput` (el editor con formato). */
  refDesplazable?: Ref<KeyboardAwareScrollViewRef>;
  cabecera?: ReactNode;
  fondo?: string;
}) {
  const { c } = useTema();
  const entradas = use(ContextoMenuCuenta);
  const portal = use(ContextoDisenoPortal);
  const acceso = use(ContextoAccesoBarra);
  const margenes = useSafeAreaInsets();
  const barraSuperpuesta = use(ContextoBarraSuperpuesta);
  const abajo = bordeInferior ? margenes.bottom : 0;

  return (
    <View style={[estilos.raiz, { backgroundColor: fondo ?? (portal ? c.surface : c.background) }]}>
      {cabecera ??
        (portal ? (
          <CabeceraPortal inicio={`/${portal}`} titulo={migas.actual} atras={atras}>
            {!atras && acceso && <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>{acceso}</View>}
          </CabeceraPortal>
        ) : (
          <BarraSuperior migas={migas} atras={atras} entradas={entradas} />
        ))}
      {desplazable ? (
        <KeyboardAwareScrollView
          ref={refDesplazable}
          bottomOffset={16}
          keyboardDismissMode={MODO_OCULTAR_TECLADO}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            estilos.contenido,
            { paddingBottom: 40 + abajo },
            portal && { paddingHorizontal: 20, paddingTop: 20 },
            contenido,
            barraSuperpuesta > 0 && { paddingBottom: 40 + abajo + barraSuperpuesta },
          ]}
          refreshControl={
            alRecargar ? (
              <RefreshControl
                refreshing={recargando}
                onRefresh={alRecargar}
                tintColor={c.primary}
                colors={[c.action]}
              />
            ) : undefined
          }
          {...propsDesplazable}
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <View style={[estilos.fijo, { paddingBottom: (pie ? 0 : abajo) + barraSuperpuesta }]}>{children}</View>
      )}
      {pie}
    </View>
  );
}

/**
 * El encabezado de una página: `text-4xl font-bold` y debajo la bajada
 * `text-base font-medium text-on-surface-variant`.
 */
export function Encabezado({ titulo, bajada }: { titulo: string; bajada?: string }) {
  const portal = use(ContextoDisenoPortal);
  const integrado = use(ContextoIntegrado);
  if (portal || integrado) return null;
  return (
    <View style={estilos.encabezado}>
      <Texto variante="display" accessibilityRole="header">
        {titulo}
      </Texto>
      {bajada && (
        <Texto variante="bajada" tono="variante">
          {bajada}
        </Texto>
      )}
    </View>
  );
}

/** Título de sección: `text-2xl font-semibold`. */
export function TituloSeccion({ children }: { children: string }) {
  return (
    <Texto variante="seccion" accessibilityRole="header">
      {children}
    </Texto>
  );
}

const estilos = StyleSheet.create({
  raiz: { flex: 1 },
  contenido: { paddingHorizontal: 24, paddingTop: 32, gap: 24 },
  fijo: { flex: 1 },
  encabezado: { gap: 8, maxWidth: 768 },
});
