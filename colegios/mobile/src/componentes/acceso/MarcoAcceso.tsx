import { useState, type ReactNode } from 'react';
import { Dimensions, Platform, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { Logo } from '@/componentes/marca/Logo';
import { Texto } from '@/componentes/ui/Texto';
import { MODO_OCULTAR_TECLADO } from '@/componentes/ui/teclado';
import { FUENTE, useTema } from '@/tema/tema';

/** Disposición limpia que comparten todos los pasos de acceso. */
export function MarcoAcceso({
  titulo,
  descripcion,
  alVolver,
  pie,
  centrarContenido = false,
  children,
}: {
  titulo?: string;
  descripcion?: string;
  alVolver?: () => void;
  pie?: ReactNode;
  centrarContenido?: boolean;
  children: ReactNode;
}) {
  const { c } = useTema();
  const margenes = useSafeAreaInsets();
  // La altura de la ventana cambia al abrir el teclado en Android. Fijar la
  // disposición inicial evita una segunda recolocación al cerrarlo.
  const [compacto] = useState(() => Dimensions.get(Platform.OS === 'web' ? 'window' : 'screen').height < 700);

  return (
    <SafeAreaView edges={['top']} style={[estilos.raiz, { backgroundColor: c.surface }]}>
      <KeyboardAwareScrollView
        style={estilos.raiz}
        mode="insets"
        bottomOffset={32}
        contentContainerStyle={[
          estilos.contenido,
          { paddingBottom: 24 + margenes.bottom },
          compacto && estilos.contenidoCompacto,
          centrarContenido && estilos.contenidoCentrado,
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={MODO_OCULTAR_TECLADO}
      >
        <View
          style={[estilos.cabecera, compacto && estilos.cabeceraCompacta, centrarContenido && estilos.cabeceraCentrada]}
        >
          {alVolver && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Volver al paso anterior"
              onPress={alVolver}
              style={estilos.volver}
            >
              <ArrowLeft size={23} strokeWidth={2} color={c.onSurface} />
            </Pressable>
          )}
          <Logo alto={alVolver ? 26 : 32} />
        </View>
        {(titulo || descripcion) && (
          <View
            style={[
              estilos.encabezado,
              compacto && estilos.encabezadoCompacto,
              centrarContenido && estilos.encabezadoCentrado,
            ]}
          >
            {titulo && (
              <Texto accessibilityRole="header" style={estilos.titulo}>
                {titulo}
              </Texto>
            )}
            {descripcion && (
              <Texto tono="variante" style={estilos.descripcion}>
                {descripcion}
              </Texto>
            )}
          </View>
        )}
        <View style={[estilos.formulario, compacto && estilos.formularioCompacto]}>{children}</View>
        {pie && (
          <View style={[estilos.pie, compacto && estilos.pieCompacto, centrarContenido && estilos.pieCentrado]}>
            {pie}
          </View>
        )}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  raiz: { flex: 1 },
  contenido: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 28, paddingTop: 34 },
  contenidoCompacto: { paddingTop: 20 },
  contenidoCentrado: { justifyContent: 'center' },
  cabecera: { minHeight: 52, alignItems: 'center', justifyContent: 'center', marginBottom: 64 },
  cabeceraCompacta: { marginBottom: 16 },
  cabeceraCentrada: { marginBottom: 32 },
  volver: {
    position: 'absolute',
    left: 0,
    top: 4,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  encabezado: { alignItems: 'center', gap: 12, marginBottom: 48 },
  encabezadoCompacto: { marginBottom: 16 },
  encabezadoCentrado: { marginBottom: 32 },
  titulo: { fontFamily: FUENTE.negrita, fontSize: 28, lineHeight: 36, textAlign: 'center' },
  descripcion: { fontFamily: FUENTE.normal, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  formulario: { gap: 24 },
  formularioCompacto: { gap: 18 },
  pie: { marginTop: 'auto', gap: 16, paddingTop: 32 },
  pieCompacto: { paddingTop: 20 },
  pieCentrado: { marginTop: 0, paddingTop: 32 },
});
