import { useState, type ReactNode } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { usePreventRemove } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2 } from 'lucide-react-native';
import { Pagina } from '@/componentes/portal/Pagina';
import { useClase } from '@/datos/docente/ContextoClase';
import { useTema } from '@/tema/tema';
import { ContextoCursorVisible, useCursorVisible } from './EditorTextoEnriquecido';
import { BotonFila, BotonLector } from './piezas';

/**
 * El marco del formulario de material: el mismo panel del lector, ahora en
 * modo edición. En la web «Eliminar», «Cancelar» y «Guardar» van en la
 * cabecera; en el teléfono no caben junto al estado, así que van fijos al
 * pie, siempre a mano mientras se escribe.
 *
 * Salir con cambios sin guardar pregunta antes: en el teléfono basta un
 * gesto de «atrás» para perder un formulario entero.
 */
export function MarcoEditor({
  actual,
  sucio,
  guardando,
  rotuloGuardar,
  puedeGuardar,
  alGuardar,
  alCancelar,
  alEliminar,
  children,
}: {
  /** El tramo final de las migas: «Nuevo material», «Editar actividad»… */
  actual: string;
  sucio: boolean;
  guardando: boolean;
  rotuloGuardar: string;
  puedeGuardar: boolean;
  alGuardar: () => void;
  alCancelar: () => void;
  alEliminar?: () => void;
  children: ReactNode;
}) {
  const { c, oscuro } = useTema();
  const margenes = useSafeAreaInsets();
  const { titulo } = useClase();
  const cursor = useCursorVisible();

  /* Al descartar se apaga el bloqueo antes de repetir la salida; si no, el
     mismo bloqueo la vuelve a frenar. */
  const [descartando, setDescartando] = useState(false);
  usePreventRemove(sucio && !guardando && !descartando, ({ repeat }) => {
    Alert.alert('¿Descartar los cambios?', 'Lo que escribiste todavía no se guardó.', [
      { text: 'Seguir editando', style: 'cancel' },
      {
        text: 'Descartar',
        style: 'destructive',
        onPress: () => {
          setDescartando(true);
          repeat();
        },
      },
    ]);
  });

  return (
    <ContextoCursorVisible value={cursor.asegurar}>
      <Pagina
        migas={{ grupos: [titulo || 'Clase'], actual }}
        atras
        contenido={estilos.contenido}
        refDesplazable={cursor.ref}
        propsDesplazable={cursor.props}
        pie={
          <View
            style={[
              estilos.pie,
              { borderTopColor: c.outlineVariant, backgroundColor: c.background, paddingBottom: 12 + margenes.bottom },
            ]}
          >
            {alEliminar && <BotonFila etiqueta="Eliminar" Icono={Trash2} alPulsar={alEliminar} peligro />}
            <BotonLector rotulo="Cancelar" alPulsar={alCancelar} style={estilos.flex} />
            <BotonLector
              rotulo={guardando ? 'Guardando…' : rotuloGuardar}
              principal
              cargando={guardando}
              deshabilitado={!puedeGuardar}
              alPulsar={alGuardar}
              style={estilos.principal}
            />
          </View>
        }
      >
        <View style={[estilos.lector, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>{children}</View>
      </Pagina>
    </ContextoCursorVisible>
  );
}

const estilos = StyleSheet.create({
  contenido: { paddingTop: 16, gap: 16 },
  lector: { borderRadius: 20, padding: 20, gap: 20 },
  pie: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12 },
  flex: { flex: 1 },
  principal: { flex: 1.6 },
});
