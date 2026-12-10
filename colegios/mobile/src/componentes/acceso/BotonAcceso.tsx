import { StyleSheet } from 'react-native';
import { Boton, type PropsBoton } from '@/componentes/ui/Boton';
import { FUENTE } from '@/tema/tema';

/** Acción principal de los formularios de acceso. */
export function BotonAcceso(props: Omit<PropsBoton, 'variante' | 'style' | 'textoEstilo'>) {
  return <Boton {...props} style={estilos.boton} textoEstilo={estilos.texto} />;
}

const estilos = StyleSheet.create({
  boton: { minHeight: 62, borderRadius: 999 },
  texto: { fontFamily: FUENTE.seminegrita, fontSize: 17, lineHeight: 23 },
});
