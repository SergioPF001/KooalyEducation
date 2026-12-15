import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const root = fileURLToPath(new URL('./', import.meta.url));
const repo = fileURLToPath(new URL('../../', import.meta.url));
const mobile = `${repo}/colegios/mobile`;
const requireMobile = createRequire(`${mobile}/package.json`);
const dependencies = Object.keys(requireMobile('./package.json').dependencies);
export default defineConfig({ root, define: { global: 'globalThis', __DEV__: 'false' }, cacheDir: `${mobile}/node_modules/.vite-showcase-mobile`, publicDir: false, plugins: [
  { name: 'mobile-dependencies', resolveId(source) {
    if (source.includes('NativeSvgSoundModule')) return `${root}/native-sound.ts`;
    if (dependencies.some(dep => source === dep || source.startsWith(`${dep}/`))) {
      try { return requireMobile.resolve(source); } catch { /* Otro plugin puede resolverlo. */ }
    }
  } },
  { name: 'mobile-asset-requires', enforce: 'pre', transform(code, id) {
    if (!id.includes('/mobile/src/')) return;
    return code.replaceAll('experimental_backgroundImage:', 'backgroundImage:')
      .replace(/require\(['"]([^'"]+\.(?:png|webp|jpg|ttf))['"]\)/g, (_, path) => `new URL(${JSON.stringify(path)}, import.meta.url).href`);
  } }, react(),
], resolve: { alias: [
  { find: /.*NativeSvgSoundModule(?:\.js)?$/, replacement: `${root}/native-sound.ts` },
  { find: /^@\/datos\/alumno$/, replacement: `${root}/demo.ts` },
  { find: /^@\/api\/endpoints$/, replacement: `${root}/api-mobile.ts` },
  ...['@/sesion/ProveedorSesion', '@/tema/preferencia', '@/tiempo-real/ProveedorTiempoReal', '@/api/archivos', '@/api/cliente', 'expo-image-picker', 'expo-clipboard'].map(find => ({ find, replacement: `${root}/native.ts` })),
  { find: 'react-native-keyboard-controller', replacement: `${root}/keyboard.tsx` },
  { find: 'react-native-safe-area-context', replacement: `${root}/safe-area.tsx` },
  { find: '@react-native-community/datetimepicker', replacement: `${root}/date-picker.tsx` },
  { find: 'expo-image', replacement: `${root}/image.tsx` },
  { find: 'expo-modules-core', replacement: `${root}/expo-core.ts` },
  { find: /^expo$/, replacement: `${root}/expo-core.ts` },
  { find: 'expo-blur', replacement: `${root}/glass.tsx` },
  { find: 'expo-glass-effect', replacement: `${root}/glass.tsx` },
  { find: 'expo-constants', replacement: `${root}/constants.ts` },
  { find: 'expo-router', replacement: `${root}/router.ts` },
  { find: /^react-native$/, replacement: `${root}/react-native.ts` },
  { find: /^react-native-svg$/, replacement: `${mobile}/node_modules/react-native-svg/lib/module/elements.web.js` },
  { find: 'react-dom', replacement: `${mobile}/node_modules/react-dom` },
  { find: 'react', replacement: `${mobile}/node_modules/react` },
  { find: '@', replacement: `${mobile}/src` },
], extensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js', '.json'], dedupe: ['react', 'react-dom'] },
optimizeDeps: { entries: ['mobile.html'], include: [] },
server: { host: '127.0.0.1', port: 5189, strictPort: true, fs: { allow: [repo] } } });
