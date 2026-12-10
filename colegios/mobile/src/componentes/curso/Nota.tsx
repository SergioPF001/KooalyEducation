import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { CircleCheck } from 'lucide-react-native';
import { Boton } from '@/componentes/portal/Botones';
import { Hoja } from '@/componentes/portal/Hoja';
import { Texto } from '@/componentes/ui/Texto';
import { formatearNota } from '@/datos/alumno/notas';
import type { CriterioEvaluacion } from '@/datos/alumno/curso';
import { FUENTE, useTema } from '@/tema/tema';

/** La nota con su icono de hoja calificada (`IndicadorNota`). */
export function IndicadorNota({ nota, sobre = 20, grande = false }: { nota: number; sobre?: number; grande?: boolean }) {
  const { c } = useTema();
  return (
    <View style={[estilos.nota, { gap: grande ? 12 : 8 }]} accessibilityLabel={`Nota ${formatearNota(nota)} de ${sobre}`}>
      <Svg width={grande ? 48 : 36} height={grande ? 56 : 40} viewBox="0 0 40 46" fill="none">
        <Path d="M7 5h20l7 7v28H7zM27 5v8h7" stroke={c.primary} strokeWidth={2} strokeLinejoin="round" />
        <Path
          d="m12 17 2 2 3-4m-5 10 2 2 3-4m-5 10 2 2 3-4M20 18h9m-9 8h9m-9 8h9"
          stroke={c.primary}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path d="M3 10H1v34h26v-2" stroke={c.primary} strokeWidth={2} strokeLinecap="round" />
      </Svg>
      <View>
        <Texto style={{ fontFamily: FUENTE.negrita, fontSize: grande ? 14 : 12, color: c.primary }}>Nota</Texto>
        <Texto style={{ fontFamily: FUENTE.negrita, fontSize: grande ? 30 : 20, lineHeight: grande ? 36 : 26, color: c.primary }}>
          {formatearNota(nota)}/{sobre}
        </Texto>
      </View>
    </View>
  );
}

/**
 * Con qué se corrige la entrega (`ModalCriterios`): el mínimo para aprobar y
 * cada criterio con lo que pesa. En el teléfono sube como hoja.
 */
export function ModalCriterios({
  abierto,
  tipo,
  criterios,
  minimoAprobacion,
  alCerrar,
}: {
  abierto: boolean;
  tipo: string;
  criterios: CriterioEvaluacion[];
  minimoAprobacion: number;
  alCerrar: () => void;
}) {
  const { c } = useTema();
  const posicion = Math.min(100, Math.max(0, minimoAprobacion * 5));

  return (
    <Hoja visible={abierto} alCerrar={alCerrar} titulo="Criterios de evaluación" alto="85%">
      <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 12, marginTop: -4, marginBottom: 12, paddingHorizontal: 4 }}>
        {tipo} · Cada criterio indica qué se tendrá en cuenta al corregir tu entrega y cuánto aporta a la nota final.
      </Texto>

      <View style={[estilos.caja, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
        <Texto style={{ fontFamily: FUENTE.seminegrita }}>Nota mínima para aprobar</Texto>
        <View style={{ height: 24, marginTop: 12 }}>
          <View style={[estilos.globo, { left: `${posicion}%`, backgroundColor: c.inverseSurface }]}>
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 11, color: c.inverseOnSurface }}>Aprobado</Texto>
          </View>
        </View>
        <View style={[estilos.barra, { backgroundColor: c.surfaceContainerHighest }]}>
          <View style={{ width: `${posicion}%`, height: '100%', borderRadius: 3, backgroundColor: c.action }} />
        </View>
        <View style={estilos.escala}>
          <Texto variante="detalle" tono="variante">
            0
          </Texto>
          <Texto variante="detalle" style={{ fontFamily: FUENTE.seminegrita, color: c.action }}>
            {minimoAprobacion}
          </Texto>
          <Texto variante="detalle" tono="variante">
            20
          </Texto>
        </View>
      </View>

      <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 16, marginTop: 20, marginBottom: 10, paddingHorizontal: 4 }}>
        Criterios de evaluación
      </Texto>
      {criterios.length === 0 ? (
        <Texto tono="variante" style={{ paddingHorizontal: 4 }}>
          El docente no detalló criterios para esta tarea.
        </Texto>
      ) : (
        <View style={{ gap: 10 }}>
          {criterios.map((cr) => (
            <View
              key={cr.titulo}
              style={[
                estilos.criterio,
                cr.cumplido
                  ? { borderColor: c.brandA30, backgroundColor: c.brandA10 }
                  : { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow },
              ]}
            >
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                  {cr.cumplido && <CircleCheck size={18} color={c.primary} />}
                  <Texto style={{ flex: 1, fontFamily: FUENTE.negrita, fontSize: 14, lineHeight: 20 }}>{cr.titulo}</Texto>
                </View>
                {cr.cumplido && (
                  <View style={[estilos.cumplido, { backgroundColor: c.primaryContainer }]}>
                    <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 11, color: c.primary }}>Criterio cumplido</Texto>
                  </View>
                )}
              </View>
              <Texto tono="variante" style={{ fontFamily: FUENTE.negrita }}>
                {cr.peso} %
              </Texto>
            </View>
          ))}
        </View>
      )}
      <View style={{ marginTop: 20 }}>
        <Boton rotulo="Entendido" onPress={alCerrar} />
      </View>
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  nota: { flexDirection: 'row', alignItems: 'center' },
  caja: { borderWidth: 1, borderRadius: 16, padding: 16 },
  globo: { position: 'absolute', top: 0, transform: [{ translateX: -32 }], borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  barra: { height: 6, borderRadius: 3, overflow: 'hidden' },
  escala: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  criterio: { flexDirection: 'row', gap: 16, borderWidth: 1, borderRadius: 16, padding: 16 },
  cumplido: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
});
