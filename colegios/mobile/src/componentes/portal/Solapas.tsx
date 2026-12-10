import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';
import { Esqueleto } from '@/componentes/ui/Esqueleto';

export interface Solapa<T extends string> {
  id: T;
  rotulo: string;
  /** El número de la pastilla; `null` = todavía no se sabe (va el hueco gris). */
  cuenta?: number | null;
}

/**
 * Las solapas subrayadas de los portales: filete inferior `border-outline-
 * variant`, la activa con raya de 2 en `on-surface` y semibold. Se desplazan
 * de lado si no caben, como en la web en un teléfono.
 */
export function Solapas<T extends string>({
  solapas,
  activa,
  alElegir,
  extremo,
  pildoras = false,
}: {
  solapas: readonly Solapa<T>[];
  activa: T;
  alElegir: (id: T) => void;
  /** Algo al final de la fila, fuera del desplazamiento. */
  extremo?: ReactNode;
  pildoras?: boolean;
}) {
  const { c } = useTema();
  return (
    <View style={[estilos.fila, { borderBottomColor: c.outlineVariant }, pildoras && { borderBottomWidth: 0 }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[estilos.desplazable, pildoras && { gap: 6, alignItems: 'center' }]}
        style={estilos.flex}
      >
        {solapas.map(s => {
          const elegida = s.id === activa;
          return (
            <Pressable
              key={s.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: elegida }}
              onPress={() => alElegir(s.id)}
              style={[
                pildoras ? estilos.pildora : estilos.solapa,
                !pildoras && { borderBottomColor: elegida ? c.onSurface : 'transparent' },
                pildoras && {
                  borderColor: elegida ? c.primary : 'transparent',
                  backgroundColor: elegida ? c.primaryContainer : c.surfaceContainer,
                },
              ]}
            >
              <Texto
                style={{
                  fontFamily: elegida ? FUENTE.seminegrita : FUENTE.media,
                  fontSize: 14,
                  lineHeight: 20,
                  ...(pildoras && { textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false }),
                  color: pildoras && elegida ? c.primary : elegida ? c.onSurface : c.onSurfaceVariant,
                }}
              >
                {s.rotulo}
              </Texto>
              {s.cuenta !== undefined && (
                <View style={[estilos.cuenta, { backgroundColor: c.surfaceContainer }]}>
                  {s.cuenta === null ? (
                    <Esqueleto ancho={8} alto={10} radio={3} />
                  ) : (
                    <Texto
                      style={{
                        fontFamily: FUENTE.negrita,
                        fontSize: 11,
                        lineHeight: 16,
                        color: pildoras && elegida ? c.primary : elegida ? c.onSurface : c.onSurfaceVariant,
                      }}
                    >
                      {s.cuenta}
                    </Texto>
                  )}
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      {extremo}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1 },
  flex: { flexGrow: 1 },
  desplazable: { flexDirection: 'row' },
  solapa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: 2,
    marginBottom: -1,
  },
  cuenta: {
    minWidth: 20,
    height: 16,
    paddingHorizontal: 6,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Separado de «solapa»: paddingVertical no anula sus paddingTop/paddingBottom en Yoga.
  pildora: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 9,
    paddingBottom: 9,
    borderWidth: 1,
    borderRadius: 99,
  },
});
