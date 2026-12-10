import { Fragment } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Coffee, Radio, UserRound, UtensilsCrossed } from 'lucide-react-native';
import { FUENTE, useTema } from '@/tema/tema';
import { Texto } from '@/componentes/ui/Texto';
import { Esqueleto } from '@/componentes/ui/Esqueleto';
import type { Bloque, ColorBloque } from '@/datos/alumno/horario';

/**
 * El calendario semanal de los portales (`CalendarioHorarioSemanal`): la
 * misma rejilla de 7:00 a 21:00, 112 por hora y 720 de ancho mínimo, con
 * desplazamiento lateral como en la web en un teléfono. Cada clase en el
 * color sólido de su curso; las pausas, de lado a lado de la semana.
 */

const COLORES_SOLIDOS: Record<ColorBloque, string> = {
  blue: '#2563EB',
  green: '#15803D',
  purple: '#7C3AED',
  orange: '#C2410C',
  red: '#DC2626',
  cyan: '#0E7490',
  yellow: '#A16207',
  pink: '#BE185D',
  teal: '#0F766E',
};
const COLOR_VIRTUAL = '#B31D64';

const INICIO = 7 * 60;
const FIN = 21 * 60;
const HORAS = Array.from({ length: 15 }, (_, i) => (7 + i) * 60);
const ALTO_HORA = 112;
const ALTO_CABECERA = 48;
const ANCHO_HORAS = 58;
const ANCHO_MINIMO = 720;
const ALTO_CUERPO = ((FIN - INICIO) / 60) * ALTO_HORA;

const aHora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const posicion = (minutos: number) => ((minutos - INICIO) / (FIN - INICIO)) * ALTO_CUERPO;
const mismoDia = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function CalendarioSemanal({
  bloques,
  dias,
  fechas,
  hoy,
  alPulsar,
  esqueleto = false,
}: {
  bloques: readonly Bloque[];
  dias: readonly string[];
  fechas: readonly Date[];
  hoy: Date;
  alPulsar?: (bloque: Bloque) => void;
  /** La rejilla con clases fingidas mientras llegan las de verdad. */
  esqueleto?: boolean;
}) {
  const { c, oscuro } = useTema();
  const fondo = oscuro ? c.surface : '#ffffff';
  const columnaHoy = fechas.findIndex((f) => mismoDia(f, hoy));
  const anchoDia = 100 / dias.length;

  return (
    <View style={[estilos.marco, { backgroundColor: fondo }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ minWidth: ANCHO_MINIMO, width: ANCHO_MINIMO, backgroundColor: fondo }}>
          {/* Cabecera de días */}
          <View style={[estilos.cabecera, { height: ALTO_CABECERA }]}>
            <View style={{ width: ANCHO_HORAS }} />
            {dias.map((dia, i) => {
              const fecha = fechas[i];
              const esHoy = i === columnaHoy;
              return (
                <View
                  key={dia}
                  style={[
                    estilos.celdaDia,
                    {
                      borderColor: c.outlineVariant,
                      borderRightWidth: i < dias.length - 1 ? 1 : 0,
                    },
                  ]}
                >
                  <Texto
                    numberOfLines={1}
                    style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, color: esHoy ? c.primary : c.onSurface }}
                  >
                    {dia}
                  </Texto>
                  {fecha && (
                    <View style={[estilos.numeroDia, esHoy && { backgroundColor: c.action }]}>
                      <Texto
                        style={{
                          fontFamily: FUENTE.seminegrita,
                          fontSize: 12,
                          color: esHoy ? c.onAction : c.onSurfaceVariant,
                        }}
                      >
                        {fecha.getDate()}
                      </Texto>
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          {/* Cuerpo */}
          <View style={{ flexDirection: 'row', height: ALTO_CUERPO, marginBottom: 8 }}>
            <View style={{ width: ANCHO_HORAS }}>
              {HORAS.map((hora, i) => (
                <View key={hora} style={[estilos.hora, { top: posicion(hora) - 8 + (i === 0 ? 8 : 0) }]}>
                  <Texto style={{ fontFamily: FUENTE.media, fontSize: 10, color: oscuro ? c.onSurface : '#000000' }}>
                    {aHora(hora)}
                  </Texto>
                  <View style={{ width: 10, height: 1, backgroundColor: c.outlineVariant }} />
                </View>
              ))}
            </View>

            <View style={[estilos.dias, { borderLeftColor: c.outlineVariant }]}>
              {HORAS.slice(1).map((hora) => (
                <View key={hora} style={[estilos.linea, { top: posicion(hora), backgroundColor: c.outlineVariant }]} />
              ))}
              {HORAS.slice(0, -1).map((hora) => (
                <View
                  key={`${hora}-m`}
                  style={[
                    estilos.lineaMedia,
                    { top: posicion(hora + 30), borderColor: c.outlineVariant },
                  ]}
                />
              ))}
              {dias.slice(1).map((dia, i) => (
                <View
                  key={dia}
                  style={[estilos.columna, { left: `${(i + 1) * anchoDia}%`, backgroundColor: c.outlineVariant }]}
                />
              ))}
              {columnaHoy >= 0 && (
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    { left: `${columnaHoy * anchoDia}%`, width: `${anchoDia}%`, backgroundColor: c.brandA5 },
                  ]}
                />
              )}

              {esqueleto
                ? FINGIDAS.map((b, i) => (
                    <View
                      key={i}
                      style={{
                        position: 'absolute',
                        top: posicion(b.inicio),
                        height: posicion(b.fin) - posicion(b.inicio),
                        left: `${b.dia * anchoDia}%`,
                        width: `${anchoDia}%`,
                        padding: 3,
                      }}
                    >
                      <Esqueleto ancho="100%" alto="100%" radio={7} />
                    </View>
                  ))
                : bloques.map((b) => <BloqueHorario key={b.id} bloque={b} anchoDia={anchoDia} alPulsar={alPulsar} />)}

              {columnaHoy >= 0 && <LineaActual hoy={hoy} columna={columnaHoy} anchoDia={anchoDia} />}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** Las clases que finge el esqueleto: un martes y un jueves con su forma. */
const FINGIDAS = [
  { dia: 0, inicio: 8 * 60, fin: 9 * 60 + 30 },
  { dia: 1, inicio: 9 * 60, fin: 10 * 60 + 30 },
  { dia: 2, inicio: 8 * 60, fin: 9 * 60 },
  { dia: 3, inicio: 11 * 60, fin: 12 * 60 + 30 },
  { dia: 4, inicio: 10 * 60, fin: 11 * 60 },
];

function BloqueHorario({
  bloque,
  anchoDia,
  alPulsar,
}: {
  bloque: Bloque;
  anchoDia: number;
  alPulsar?: (bloque: Bloque) => void;
}) {
  const ubicacion = {
    position: 'absolute' as const,
    top: posicion(bloque.inicio),
    height: posicion(bloque.fin) - posicion(bloque.inicio),
    left: bloque.dia === null ? ('0%' as const) : (`${bloque.dia * anchoDia}%` as const),
    width: bloque.dia === null ? ('100%' as const) : (`${anchoDia}%` as const),
    padding: 3,
  };

  if (bloque.tipo !== 'clase') {
    const Icono = bloque.tipo === 'receso' ? Coffee : UtensilsCrossed;
    const fondo = bloque.tipo === 'receso' ? '#B45309' : '#0F766E';
    return (
      <View style={ubicacion}>
        <View style={[estilos.pausa, { backgroundColor: fondo }]}>
          <View style={estilos.chipPausa}>
            <Icono size={10} strokeWidth={2} color="#1e293b" />
            <Texto style={estilos.textoChip}>{bloque.tipo === 'receso' ? 'Descanso' : 'Pausa'}</Texto>
          </View>
          <Texto numberOfLines={1} style={estilos.tituloPausa}>
            {bloque.titulo}
          </Texto>
          <Texto style={estilos.horaPausa}>
            {aHora(bloque.inicio)} – {aHora(bloque.fin)}
          </Texto>
        </View>
      </View>
    );
  }

  const modalidad = bloque.modalidad ?? 'presencial';
  const fondo = modalidad === 'virtual' ? COLOR_VIRTUAL : COLORES_SOLIDOS[bloque.color ?? 'blue'];
  const tarjeta = (
    <View style={[estilos.clase, { backgroundColor: fondo }]}>
      <View style={estilos.chip}>
        {modalidad === 'virtual' && <Radio size={9} strokeWidth={2.4} color="#1e293b" />}
        <Texto style={estilos.textoChipClase}>{modalidad === 'virtual' ? 'Virtual' : 'Presencial'}</Texto>
      </View>
      <Texto numberOfLines={1} style={estilos.tituloClase}>
        {bloque.titulo}
      </Texto>
      <Texto style={estilos.horaClase}>
        {aHora(bloque.inicio)} – {aHora(bloque.fin)}
      </Texto>
      {bloque.profesor && (
        <View style={estilos.docente}>
          <View style={estilos.discoDocente}>
            <UserRound size={9} strokeWidth={2} color="#ffffff" />
          </View>
          <Texto numberOfLines={1} style={estilos.nombreDocente}>
            {bloque.profesor}
          </Texto>
        </View>
      )}
    </View>
  );

  return (
    <View style={ubicacion}>
      {alPulsar && bloque.asignacionId ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${bloque.titulo}, ${aHora(bloque.inicio)} a ${aHora(bloque.fin)}`}
          onPress={() => alPulsar(bloque)}
          style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.85 }]}
        >
          {tarjeta}
        </Pressable>
      ) : (
        tarjeta
      )}
    </View>
  );
}

function LineaActual({ hoy, columna, anchoDia }: { hoy: Date; columna: number; anchoDia: number }) {
  const { c } = useTema();
  const minutos = hoy.getHours() * 60 + hoy.getMinutes();
  if (minutos < INICIO || minutos > FIN) return null;
  const top = posicion(minutos);
  return (
    <Fragment>
      <View
        pointerEvents="none"
        style={[estilos.lineaMedia, { top, borderColor: c.error, opacity: 0.3 }]}
      />
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top, left: `${columna * anchoDia}%`, width: `${anchoDia}%`, height: 1, backgroundColor: c.error }}
      >
        <View style={[estilos.puntoActual, { backgroundColor: c.error }]} />
      </View>
    </Fragment>
  );
}

const estilos = StyleSheet.create({
  marco: { borderRadius: 7, overflow: 'hidden' },
  cabecera: { flexDirection: 'row' },
  celdaDia: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
  },
  numeroDia: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hora: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  dias: { flex: 1, borderLeftWidth: 1 },
  linea: { position: 'absolute', left: 0, right: 0, height: 1 },
  lineaMedia: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed', opacity: 0.7 },
  columna: { position: 'absolute', top: 0, bottom: 0, width: 1 },
  pausa: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 7,
    overflow: 'hidden',
    boxShadow: '0 2px 8px rgba(15,23,42,0.12)',
  },
  chipPausa: {
    height: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    borderRadius: 9,
    backgroundColor: '#ffffff',
  },
  textoChip: { fontFamily: FUENTE.negrita, fontSize: 9, color: '#1e293b' },
  tituloPausa: { flexShrink: 1, fontFamily: FUENTE.negrita, fontSize: 11, color: '#ffffff' },
  horaPausa: { fontFamily: FUENTE.seminegrita, fontSize: 10, color: 'rgba(255,255,255,0.9)' },
  clase: {
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    overflow: 'hidden',
    boxShadow: '0 2px 8px rgba(15,23,42,0.12)',
  },
  chip: {
    alignSelf: 'flex-start',
    height: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  textoChipClase: { fontFamily: FUENTE.negrita, fontSize: 8, color: '#1e293b' },
  tituloClase: { marginTop: 2, fontFamily: FUENTE.negrita, fontSize: 10.5, lineHeight: 13, color: '#ffffff' },
  horaClase: { fontFamily: FUENTE.seminegrita, fontSize: 9.5, lineHeight: 12, color: 'rgba(255,255,255,0.9)' },
  docente: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 2 },
  discoDocente: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nombreDocente: { flexShrink: 1, fontFamily: FUENTE.media, fontSize: 8.5, lineHeight: 12, color: 'rgba(255,255,255,0.95)' },
  puntoActual: { position: 'absolute', left: 0, top: -4, width: 8, height: 8, borderRadius: 4 },
});
