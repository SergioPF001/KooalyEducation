import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';
import { Hoja } from './Hoja';

export interface OpcionSelector<T extends string> {
  valor: T;
  rotulo: string;
  /** Una línea gris bajo el rótulo: las fechas de un bimestre, por ejemplo. */
  detalle?: string;
}

/**
 * El desplegable de los portales —`h-9 rounded-[7px] border bg-surface`,
 * «Filtrar por: Periodo actual ⌄»—. Las opciones suben en una hoja: un menú
 * anclado queda chico para el dedo.
 */
export function Selector<T extends string>({
  etiqueta,
  valor,
  opciones,
  alElegir,
  Icono,
  titulo,
}: {
  /** Lo gris de delante: «Filtrar por:». */
  etiqueta?: string;
  valor: T;
  opciones: readonly OpcionSelector<T>[];
  alElegir: (valor: T) => void;
  Icono?: LucideIcon;
  /** El título de la hoja; sin él, la etiqueta. */
  titulo?: string;
}) {
  const { c } = useTema();
  const [abierto, setAbierto] = useState(false);
  const actual = opciones.find((o) => o.valor === valor);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta ?? titulo ?? 'Elegir'} ${actual?.rotulo ?? ''}`}
        onPress={() => setAbierto(true)}
        style={({ pressed }) => [
          estilos.boton,
          {
            borderColor: c.outlineVariant,
            backgroundColor: pressed ? c.surfaceContainer : c.surface,
          },
        ]}
      >
        {Icono && <Icono size={16} strokeWidth={2} color={c.onSurfaceVariant} />}
        {etiqueta && <Texto tono="variante">{etiqueta}</Texto>}
        <Texto numberOfLines={1} style={[estilos.valor, Icono && !etiqueta ? { fontFamily: FUENTE.media } : null]}>
          {actual?.rotulo ?? '—'}
        </Texto>
        <ChevronDown size={16} strokeWidth={1.5} color={c.onSurface} style={{ opacity: 0.5 }} />
      </Pressable>

      <Hoja visible={abierto} alCerrar={() => setAbierto(false)} titulo={titulo ?? etiqueta?.replace(/:$/, '')}>
        <View style={estilos.lista}>
          {opciones.map((o) => {
            const elegida = o.valor === valor;
            return (
              <Pressable
                key={o.valor}
                accessibilityRole="radio"
                accessibilityState={{ checked: elegida }}
                onPress={() => {
                  alElegir(o.valor);
                  setAbierto(false);
                }}
                style={({ pressed }) => [
                  estilos.opcion,
                  (pressed || elegida) && { backgroundColor: c.surfaceContainer },
                ]}
              >
                <View style={estilos.flex}>
                  <Texto style={{ fontFamily: elegida ? FUENTE.seminegrita : FUENTE.media, fontSize: 15 }}>
                    {o.rotulo}
                  </Texto>
                  {o.detalle && (
                    <Texto variante="detalle" tono="variante">
                      {o.detalle}
                    </Texto>
                  )}
                </View>
                {elegida && <Check size={18} strokeWidth={2} color={c.primary} />}
              </Pressable>
            );
          })}
        </View>
      </Hoja>
    </>
  );
}

const estilos = StyleSheet.create({
  boton: {
    minHeight: 40,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 7,
    borderWidth: 1,
    maxWidth: '100%',
  },
  valor: { flexShrink: 1 },
  lista: { gap: 2, paddingTop: 4 },
  opcion: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  flex: { flex: 1, gap: 2 },
});
