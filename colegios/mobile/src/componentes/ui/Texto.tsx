import { Text, type TextProps } from 'react-native';
import { useTema, type Tema } from '@/tema/tema';

type Variante = keyof Tema['tipo'];

/** Los colores de texto de la web: `text-on-surface`, `text-on-surface-variant`… */
type Tono = 'principal' | 'variante' | 'primario' | 'error' | 'enAccion' | 'exito' | 'aviso';

export interface PropsTexto extends TextProps {
  variante?: Variante;
  tono?: Tono;
}

export function Texto({ variante = 'cuerpo', tono = 'principal', style, ...resto }: PropsTexto) {
  const { c, tipo } = useTema();
  const color = {
    principal: c.onSurface,
    variante: c.onSurfaceVariant,
    primario: c.primary,
    error: c.error,
    enAccion: c.onAction,
    exito: c.success,
    aviso: c.warning,
  }[tono];
  return <Text style={[tipo[variante], { color }, style]} {...resto} />;
}
