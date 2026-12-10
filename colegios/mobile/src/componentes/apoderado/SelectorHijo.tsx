import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown } from 'lucide-react-native';
import { Avatar } from '@/componentes/portal/Avatar';
import { ALTO_BARRA } from '@/componentes/portal/BarraSuperior';
import { Texto } from '@/componentes/ui/Texto';
import { useHijo } from '@/datos/apoderado/ContextoHijo';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * El selector del hijo de la barra superior (`TopNavBar` de padres): el
 * retrato del activo sobre el azul suave y, al tocarlo, «Cambiar estudiante»
 * con la lista. En el teléfono la web esconde el nombre junto al retrato y
 * aquí también: los títulos de cada pantalla ya dicen de quién son.
 */
export function SelectorHijo({ extendido = false }: { extendido?: boolean }) {
  const { c, oscuro } = useTema();
  const margenes = useSafeAreaInsets();
  const { hijos, hijo, elegir } = useHijo();
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={hijo ? `Estudiante: ${hijo.nombre}. Cambiar estudiante` : 'Cambiar estudiante'}
        accessibilityState={{ expanded: abierto }}
        hitSlop={6}
        onPress={() => setAbierto(true)}
        style={({ pressed }) => [
          estilos.boton,
          extendido && { padding: 8, borderRadius: 14 },
          {
            backgroundColor: c.primaryContainer,
            borderColor: abierto || pressed ? c.primary : c.outlineVariant,
          },
        ]}
      >
        <Avatar nombre={hijo?.nombre ?? ''} url={hijo?.avatar} tamano={28} tono="gris" />
        {extendido && (
          <View style={{ flex: 1, gap: 2 }}>
            <Texto numberOfLines={1} style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: c.primary }}>
              {hijo?.nombre ?? 'Seleccionar estudiante'}
            </Texto>
            {!!hijo?.grado && (
              <Texto tono="variante" style={{ fontSize: 11 }}>
                {hijo.grado}
              </Texto>
            )}
          </View>
        )}
        <ChevronDown
          size={14}
          strokeWidth={2}
          color={c.primary}
          style={{ transform: [{ rotate: abierto ? '180deg' : '0deg' }] }}
        />
      </Pressable>

      <Modal
        visible={abierto}
        transparent
        animationType="fade"
        onRequestClose={() => setAbierto(false)}
        statusBarTranslucent
      >
        <Pressable accessibilityLabel="Cerrar" style={StyleSheet.absoluteFill} onPress={() => setAbierto(false)} />
        <View
          accessibilityRole="menu"
          style={[
            estilos.panel,
            {
              top: margenes.top + ALTO_BARRA + 8,
              right: Math.max(margenes.right, 16),
              backgroundColor: c.surface,
              borderColor: c.outlineVariant,
              boxShadow: oscuro ? '0 16px 48px -12px rgba(0,0,0,0.9)' : '0 16px 48px -12px rgba(0,0,0,0.35)',
            },
          ]}
        >
          <Texto tono="variante" style={estilos.rotulo}>
            CAMBIAR ESTUDIANTE
          </Texto>
          <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: c.outlineVariant }} />
          <View style={estilos.lista}>
            {hijos.length === 0 ? (
              <Texto tono="variante" style={{ fontSize: 13, padding: 10 }}>
                No hay estudiantes vinculados a esta cuenta.
              </Texto>
            ) : (
              hijos.map(h => {
                const activo = h.id === hijo?.id;
                return (
                  <Pressable
                    key={h.id}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected: activo }}
                    onPress={() => {
                      elegir(h.id);
                      setAbierto(false);
                    }}
                    style={({ pressed }) => [
                      estilos.fila,
                      (activo || pressed) && { backgroundColor: c.surfaceContainer },
                    ]}
                  >
                    <Avatar nombre={h.nombre} url={h.avatar} tamano={36} tono="gris" />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Texto numberOfLines={1} style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 20 }}>
                        {h.nombre}
                      </Texto>
                      <Texto numberOfLines={1} tono="variante" style={{ fontSize: 12, lineHeight: 16 }}>
                        {h.grado}
                      </Texto>
                    </View>
                    {activo && <Check size={16} strokeWidth={2} color={c.primary} />}
                  </Pressable>
                );
              })
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const estilos = StyleSheet.create({
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 3,
    paddingLeft: 3,
    paddingRight: 8,
  },
  panel: { position: 'absolute', width: 280, borderRadius: 10, borderWidth: 1, overflow: 'hidden' },
  rotulo: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    fontFamily: FUENTE.seminegrita,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  lista: { padding: 6, gap: 2 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
