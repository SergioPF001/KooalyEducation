export const router = { push() {}, replace() {}, back() {}, canGoBack: () => true, setParams() {} };
export const useLocalSearchParams = () => ({ seccion: new URLSearchParams(location.search).get('vista') === 'notas' ? 'notas' : undefined });
export const useIsFocused = () => true;
