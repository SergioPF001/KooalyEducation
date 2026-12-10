import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTema } from '@/tema/tema';

/** Iconos decorativos del diseño de acceso; no representan métodos activos. */
export function OpcionesSociales() {
  const { c } = useTema();
  const caja = [estilos.caja, { backgroundColor: c.surface, borderColor: c.border }];

  return (
    <View style={estilos.fila} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={caja}>
        <Svg width={26} height={26} viewBox="0 0 24 24">
          <Path fill="#4285F4" d="M21.35 11.1H12v3.84h5.35c-.23 1.24-.93 2.29-1.98 2.99v2.5h3.2c1.87-1.72 2.95-4.25 2.95-7.25 0-.61-.06-1.2-.17-1.78Z" />
          <Path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.57-2.45l-3.2-2.5c-.88.6-2.01.96-3.37.96-2.62 0-4.84-1.77-5.64-4.15H3.05v2.6A10 10 0 0 0 12 22Z" />
          <Path fill="#FBBC05" d="M6.36 13.86A6 6 0 0 1 6.05 12c0-.64.11-1.26.31-1.86v-2.6H3.05A10 10 0 0 0 2 12c0 1.61.39 3.14 1.05 4.46l3.31-2.6Z" />
          <Path fill="#EA4335" d="M12 5.99c1.48 0 2.8.51 3.84 1.52l2.88-2.88C16.96 2.99 14.69 2 12 2a10 10 0 0 0-8.95 5.54l3.31 2.6C7.16 7.76 9.38 5.99 12 5.99Z" />
        </Svg>
      </View>
      <View style={caja}>
        <Svg width={25} height={25} viewBox="0 0 24 24">
          <Path fill={c.onSurface} d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
        </Svg>
      </View>
      <View style={caja}>
        <Svg width={25} height={25} viewBox="0 0 24 24">
          <Path fill="#1877F2" d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z" />
        </Svg>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  caja: { width: 68, height: 54, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 11 },
});
