import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';
import { BotonIcono } from './Botones';
import { Hoja } from './Hoja';

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;
const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const mesDe = (fecha: Date) => MESES[fecha.getMonth()] ?? '';
const sumarDias = (fecha: Date, dias: number) => {
  const r = new Date(fecha);
  r.setDate(r.getDate() + dias);
  return r;
};
const inicioDeSemana = (fecha: Date) => {
  const lunes = sumarDias(fecha, -((fecha.getDay() + 6) % 7));
  lunes.setHours(0, 0, 0, 0);
  return lunes;
};
const mismaFecha = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const dentro = (fecha: Date, inicio: Date, fin: Date) => {
  const valor = new Date(fecha).setHours(0, 0, 0, 0);
  return valor >= inicio.getTime() && valor <= fin.getTime();
};

function etiqueta(fechas: readonly Date[]): string {
  const desde = fechas[0];
  const hasta = fechas[fechas.length - 1];
  if (!desde || !hasta) return 'Seleccionar semana';
  if (desde.getMonth() === hasta.getMonth()) {
    return `Sem: ${desde.getDate()} – ${hasta.getDate()} ${mesDe(hasta).slice(0, 3)} ${hasta.getFullYear()}`;
  }
  return `Sem: ${desde.getDate()} ${mesDe(desde).slice(0, 3)} – ${hasta.getDate()} ${mesDe(hasta).slice(0, 3)}`;
}

/**
 * El selector de semana (`SelectorSemana`): «Sem: 12 – 16 Oct 2026 ⌄» y un
 * mes en rejilla; tocar cualquier día lleva a su semana.
 */
export function SelectorSemana({
  fechas,
  alElegir,
  hoy,
}: {
  fechas: readonly Date[];
  alElegir: (fecha: Date) => void;
  hoy: Date;
}) {
  const { c, oscuro } = useTema();
  const [abierto, setAbierto] = useState(false);
  const [mesVisible, setMesVisible] = useState(() => fechas[0] ?? hoy);
  const inicioSel = inicioDeSemana(fechas[0] ?? hoy);
  const finSel = sumarDias(inicioSel, 4);

  const celdas = useMemo(() => {
    const primero = new Date(mesVisible.getFullYear(), mesVisible.getMonth(), 1);
    const inicio = sumarDias(primero, -((primero.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => sumarDias(inicio, i));
  }, [mesVisible]);

  const mover = (n: number) => setMesVisible((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={etiqueta(fechas)}
        onPress={() => {
          if (fechas[0]) setMesVisible(fechas[0]);
          setAbierto(true);
        }}
        style={({ pressed }) => [
          estilos.boton,
          {
            backgroundColor: oscuro ? (pressed ? c.surfaceContainer : c.surface) : pressed ? c.surfaceContainerLow : '#ffffff',
            boxShadow: oscuro ? undefined : '0 1px 2px rgba(16,24,40,0.04)',
          },
        ]}
      >
        <CalendarDays size={17} strokeWidth={1.8} color={c.onSurfaceVariant} />
        <Texto numberOfLines={1} style={estilos.rotulo}>
          {etiqueta(fechas)}
        </Texto>
        <ChevronDown size={15} strokeWidth={2} color={c.primary} />
      </Pressable>

      <Hoja visible={abierto} alCerrar={() => setAbierto(false)} titulo="Seleccionar semana">
        <View style={estilos.cabecera}>
          <BotonIcono Icono={ChevronLeft} etiqueta="Mes anterior" onPress={() => mover(-1)} />
          <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 14, color: c.primary }}>
            {mesDe(mesVisible)} {mesVisible.getFullYear()}
          </Texto>
          <BotonIcono Icono={ChevronRight} etiqueta="Mes siguiente" onPress={() => mover(1)} />
        </View>
        <View style={estilos.rejilla}>
          {DIAS.map((d, i) => (
            <View key={`${d}-${i}`} style={estilos.celda}>
              <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 11, color: c.onSurfaceVariant }}>{d}</Texto>
            </View>
          ))}
          {celdas.map((fecha) => {
            const esHoy = mismaFecha(fecha, hoy);
            const elegida = dentro(fecha, inicioSel, finSel);
            const otroMes = fecha.getMonth() !== mesVisible.getMonth();
            return (
              <Pressable
                key={fecha.toISOString()}
                accessibilityRole="button"
                accessibilityLabel={fecha.toLocaleDateString('es-PE', { dateStyle: 'long' })}
                onPress={() => {
                  alElegir(fecha);
                  setAbierto(false);
                }}
                style={estilos.celda}
              >
                <View
                  style={[
                    estilos.dia,
                    elegida && { backgroundColor: c.primaryContainer },
                    esHoy && { backgroundColor: c.action },
                  ]}
                >
                  <Texto
                    style={{
                      fontFamily: esHoy || elegida ? FUENTE.negrita : FUENTE.media,
                      fontSize: 13,
                      color: esHoy ? c.onAction : elegida ? c.primary : otroMes ? c.outline : c.onSurface,
                    }}
                  >
                    {fecha.getDate()}
                  </Texto>
                </View>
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
    height: 40,
    minWidth: 224,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 7,
  },
  rotulo: { flex: 1, fontFamily: FUENTE.seminegrita, fontSize: 13 },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8 },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', paddingBottom: 8 },
  celda: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  dia: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
