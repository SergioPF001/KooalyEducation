import type { TextStyle } from 'react-native';
import {
  coloresClaro,
  coloresOscuro,
  radios,
  sombrasClaro,
  sombrasOscuro,
  type Colores,
  type Sombras,
} from './tokens.generados';
import { usePreferenciaTema } from './preferencia';

/**
 * El tema de la app: los mismos tokens que la web, elegidos en el menú.
 *
 * La web activa el oscuro con la clase `.dark` en `<html>`; aquí lo decide el
 * selector Claro/Oscuro. Los nombres
 * son los de Tailwind en camelCase: `text-on-surface-variant` en la web es
 * `c.onSurfaceVariant` aquí, así una pantalla se traslada leyendo sus clases.
 */
export interface Tema {
  oscuro: boolean;
  c: Colores;
  sombra: Sombras;
  radio: typeof radios & {
    /** El radio de campos y botones de la web: `rounded-[7px]`. */
    control: number;
  };
  espacio: typeof ESPACIO;
  tipo: typeof TIPO;
}

/** La escala de Tailwind en puntos: `gap-4` es `espacio[4]`. */
const ESPACIO = {
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const;

/**
 * Plus Jakarta Sans, como en la web.
 *
 * En React Native el peso no se sintetiza con `fontWeight` sobre una fuente
 * cargada: cada peso es su propia familia. Por eso el peso se elige aquí y no
 * en cada pantalla.
 */
export const FUENTE = {
  normal: 'PlusJakartaSans_400Regular',
  media: 'PlusJakartaSans_500Medium',
  seminegrita: 'PlusJakartaSans_600SemiBold',
  negrita: 'PlusJakartaSans_700Bold',
} as const;

/** Los tamaños que usan los portales, con su interlineado de Tailwind. */
const TIPO = {
  /** `text-4xl font-bold leading-9`: el título de cada página («Mis tareas»). */
  display: { fontFamily: FUENTE.negrita, fontSize: 36, lineHeight: 42 },
  /** `text-2xl font-semibold`: los títulos de sección dentro de una página. */
  seccion: { fontFamily: FUENTE.seminegrita, fontSize: 24, lineHeight: 30 },
  /** `text-base font-medium leading-6`: la bajada bajo el título de la página. */
  bajada: { fontFamily: FUENTE.media, fontSize: 16, lineHeight: 24 },
  /** `text-[30px] leading-8 font-semibold`: el título de la pantalla de acceso. */
  titular: { fontFamily: FUENTE.seminegrita, fontSize: 30, lineHeight: 36 },
  /** `text-xl font-semibold`: título de sección. */
  titulo: { fontFamily: FUENTE.seminegrita, fontSize: 20, lineHeight: 28 },
  /** `text-base font-semibold`: título de tarjeta. */
  subtitulo: { fontFamily: FUENTE.seminegrita, fontSize: 16, lineHeight: 24 },
  /** `text-sm`: el cuerpo de casi todo. */
  cuerpo: { fontFamily: FUENTE.normal, fontSize: 14, lineHeight: 20 },
  /** `text-sm font-medium`: rótulos de campos y botones. */
  etiqueta: { fontFamily: FUENTE.media, fontSize: 14, lineHeight: 20 },
  /** `text-xs`: metadatos y pies. */
  detalle: { fontFamily: FUENTE.normal, fontSize: 12, lineHeight: 16 },
} as const satisfies Record<string, TextStyle>;

const RADIO = { ...radios, control: 7 };

const CLARO: Tema = {
  oscuro: false,
  c: coloresClaro,
  sombra: sombrasClaro,
  radio: RADIO,
  espacio: ESPACIO,
  tipo: TIPO,
};

const OSCURO: Tema = {
  oscuro: true,
  c: coloresOscuro,
  sombra: sombrasOscuro,
  radio: RADIO,
  espacio: ESPACIO,
  tipo: TIPO,
};

/**
 * El tema vigente según la elección persistida de la persona.
 */
export function useTema(): Tema {
  const preferencia = usePreferenciaTema();
  const oscuro = preferencia === 'oscuro';
  return oscuro ? OSCURO : CLARO;
}
