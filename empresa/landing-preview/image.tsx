import { Image as Imagen } from 'react-native';
export function Image({ source, contentFit, onLoad, ...props }: { source: string | object; contentFit?: string; onLoad?: (e: object) => void; [key: string]: unknown }) {
  return <Imagen {...props} source={typeof source === 'string' ? { uri: source } : source} resizeMode={contentFit === 'cover' ? 'cover' : 'contain'} onLoad={e => onLoad?.({ source: e.nativeEvent.source })} />;
}
