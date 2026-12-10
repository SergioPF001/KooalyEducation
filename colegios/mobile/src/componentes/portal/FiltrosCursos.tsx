import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { SlidersHorizontal } from 'lucide-react-native';
import { Hoja } from './Hoja';
import { PuntoLatiendo } from './EnVivo';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';

export function FiltrosCursos({
  enVivo = false,
  alEnVivo,
  todosActivo = !enVivo,
  alTodos,
  children,
}: {
  enVivo?: boolean;
  alEnVivo?: (valor: boolean) => void;
  todosActivo?: boolean;
  alTodos?: () => void;
  children: ReactNode;
}) {
  const { c } = useTema();
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 20 }}
      >
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(alEnVivo ? ['En vivo', 'Todos'] : ['Todos']).map(label => {
            const activo = label === 'En vivo' ? enVivo : todosActivo;
            return (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityState={{ selected: activo }}
                onPress={() => {
                  alEnVivo?.(label === 'En vivo');
                  if (label === 'Todos') alTodos?.();
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                  minHeight: 36,
                  paddingHorizontal: 13,
                  borderRadius: 99,
                  borderWidth: 1,
                  borderColor: activo ? c.primary : 'transparent',
                  backgroundColor: activo ? c.primaryContainer : c.surfaceContainer,
                }}
              >
                {label === 'En vivo' && <PuntoLatiendo color={c.error} />}
                <Texto style={{ fontFamily: FUENTE.media, fontSize: 13, color: activo ? c.primary : c.onSurface }}>
                  {label}
                </Texto>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filtros de cursos"
          onPress={() => setAbierto(true)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            borderWidth: 1,
            borderColor: c.outlineVariant,
            borderRadius: 99,
            paddingHorizontal: 13,
            minHeight: 36,
          }}
        >
          <SlidersHorizontal size={17} color={c.onSurface} />
          <Texto style={{ fontSize: 13, fontFamily: FUENTE.media }}>Filtros</Texto>
        </Pressable>
      </View>
      <Hoja visible={abierto} alCerrar={() => setAbierto(false)} titulo="Filtrar cursos">
        {children}
      </Hoja>
    </>
  );
}
