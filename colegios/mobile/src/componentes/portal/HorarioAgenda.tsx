import { Fragment, useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { ChevronDown, ChevronLeft, ChevronRight, Clock3, School, UserRound } from 'lucide-react-native';
import { Esqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import {
  diaSemana,
  diasCortos,
  etiquetaHora,
  inicioDeSemana,
  mismoDia,
  nombreMes,
  sumarDias,
  type Bloque,
} from '@/datos/alumno/horario';
import { FUENTE, useTema } from '@/tema/tema';

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;
const nombreFecha = (fecha: Date) => `${nombreMes(fecha).replace(/^./, (letra) => letra.toUpperCase())} ${fecha.getFullYear()}`;

const primerDiaDelMes = (fecha: Date) => new Date(fecha.getFullYear(), fecha.getMonth(), 1);

/** 2026-12-08 → 20261108: compara días sin que importe la hora. */
const claveDia = (fecha: Date) => fecha.getFullYear() * 10000 + fecha.getMonth() * 100 + fecha.getDate();

/** Días del calendario que suma cada tramo de la agenda: dos semanas. */
export const DIAS_POR_TRAMO = 14;
/** Cuántos píxeles antes del final de la página se agrega el tramo siguiente. */
const ANTICIPO = 800;

export interface DiaAgenda {
  fecha: Date;
  clases: Bloque[];
  /** Las clases y, si las hay, las pausas del día, por hora. */
  bloques: Bloque[];
}

/**
 * La agenda desde el día elegido: ese día siempre, aunque no tenga clases, y
 * después solo los días con clase, hasta `hasta` inclusive. Recorre a lo sumo
 * `dias` días del calendario; `completa` dice si ya llegó a `hasta`.
 */
export function armarAgenda(
  bloques: Bloque[],
  desde: Date,
  hasta: Date,
  dias: number,
): { dias: DiaAgenda[]; completa: boolean } {
  /* El horario es semanal: cada día de la semana se arma una sola vez. */
  const porDia = Array.from({ length: 7 }, (_, dia) => {
    const clases = bloques
      .filter((bloque) => bloque.tipo === 'clase' && bloque.dia === dia)
      .sort((a, b) => a.inicio - b.inicio);
    const pausas = clases.length
      ? bloques.filter((bloque) => bloque.tipo !== 'clase' && (bloque.dia === dia || (bloque.dia === null && dia < 5)))
      : [];
    return { clases, bloques: [...clases, ...pausas].sort((a, b) => a.inicio - b.inicio) };
  });

  const ultimo = claveDia(hasta);
  const agenda: DiaAgenda[] = [];
  let indice = 0;
  for (; indice < dias; indice++) {
    const fecha = sumarDias(desde, indice);
    if (indice > 0 && claveDia(fecha) > ultimo) break;
    const delDia = porDia[diaSemana(fecha)];
    if (delDia && (indice === 0 || delDia.clases.length > 0)) agenda.push({ fecha, ...delDia });
  }
  return { dias: agenda, completa: claveDia(sumarDias(desde, indice)) > ultimo };
}

export interface CargaProgresiva {
  /** Cuántos tramos de `DIAS_POR_TRAMO` días se dibujan. */
  tramos: number;
  /** Vuelve al primer tramo: al elegir otro día, la agenda empieza de nuevo. */
  reiniciar: () => void;
  /** Para `propsDesplazable` de `Pagina`. */
  props: {
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
    onContentSizeChange: (ancho: number, alto: number) => void;
    scrollEventThrottle: number;
  };
}

/**
 * El horario llega hasta el final del año, pero no se dibuja de una vez: al
 * acercarse al final de la página se agregan dos semanas más. Si lo dibujado no
 * alcanza a llenar la pantalla, se agrega otro tramo sin esperar a desplazarse.
 * Mientras la agenda `cargando` no se pide nada: el esqueleto es corto y
 * pediría un tramo de más.
 */
export function useCargaProgresiva(cargando: boolean): CargaProgresiva {
  const [tramos, setTramos] = useState(1);
  const desplazado = useRef(0);
  const visible = useRef(Dimensions.get('window').height);
  /* El alto del contenido al pedir el último tramo: hasta que crezca no se
     pide otro, y si ya no crece es que la agenda llegó al final del año. */
  const altoPedido = useRef(0);

  const pedirSiCerca = useCallback((alto: number) => {
    if (cargando) return;
    if (desplazado.current + visible.current < alto - ANTICIPO) return;
    if (alto <= altoPedido.current) return;
    altoPedido.current = alto;
    setTramos((anteriores) => anteriores + 1);
  }, [cargando]);

  const reiniciar = useCallback(() => {
    altoPedido.current = 0;
    setTramos(1);
  }, []);

  const props = useMemo(
    () => ({
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
        desplazado.current = contentOffset.y;
        visible.current = layoutMeasurement.height;
        pedirSiCerca(contentSize.height);
      },
      onContentSizeChange: (_ancho: number, alto: number) => pedirSiCerca(alto),
      scrollEventThrottle: 100,
    }),
    [pedirSiCerca],
  );

  return { tramos, reiniciar, props };
}

/**
 * Agenda vertical para leer las clases sin desplazarse lateralmente: desde el
 * día elegido hasta `hasta`, el último día del año, por tramos (`carga`).
 */
export function HorarioAgenda({
  bloques,
  hoy,
  hasta,
  fechaSeleccionada,
  alElegirFecha,
  alPulsarClase,
  cargando,
  carga,
}: {
  bloques: Bloque[];
  hoy: Date;
  hasta: Date;
  fechaSeleccionada: Date;
  alElegirFecha: (fecha: Date) => void;
  alPulsarClase: (bloque: Bloque) => void;
  cargando: boolean;
  carga: CargaProgresiva;
}) {
  const { c } = useTema();
  const [mesAbierto, setMesAbierto] = useState(false);
  const [mesVisible, setMesVisible] = useState(() => primerDiaDelMes(fechaSeleccionada));
  const lunes = useMemo(() => inicioDeSemana(fechaSeleccionada), [fechaSeleccionada]);
  const diasSemana = useMemo(() => Array.from({ length: 7 }, (_, indice) => sumarDias(lunes, indice)), [lunes]);
  const diasMes = useMemo(() => {
    const inicio = inicioDeSemana(mesVisible);
    return Array.from({ length: 42 }, (_, indice) => sumarDias(inicio, indice));
  }, [mesVisible]);
  const { dias: agenda, completa } = useMemo(
    () => armarAgenda(bloques, fechaSeleccionada, hasta, carga.tramos * DIAS_POR_TRAMO),
    [bloques, fechaSeleccionada, hasta, carga.tramos],
  );

  const elegir = (fecha: Date) => {
    alElegirFecha(fecha);
    setMesVisible(primerDiaDelMes(fecha));
    carga.reiniciar();
  };
  const moverSemana = (sentido: number) => elegir(sumarDias(fechaSeleccionada, sentido * 7));
  const mesNombre = nombreFecha(fechaSeleccionada);

  return (
    <View style={estilos.raiz}>
      <View style={[estilos.calendario, { backgroundColor: c.surface, borderColor: c.outlineVariant }]}>
        <View style={estilos.cabecera}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Seleccionar fecha, ${mesNombre}`}
            onPress={() => {
              setMesVisible(primerDiaDelMes(fechaSeleccionada));
              setMesAbierto((abierto) => !abierto);
            }}
            style={estilos.mesBoton}
          >
            <Texto tono="variante" style={estilos.sobreTitulo}>ESTÁS VIENDO</Texto>
            <View style={estilos.mesLinea}>
              <Texto style={estilos.mesTitulo}>{mesNombre}</Texto>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ir a hoy"
            disabled={mismoDia(fechaSeleccionada, hoy)}
            onPress={() => elegir(hoy)}
            style={({ pressed }) => [
              estilos.hoy,
              { borderColor: c.primary, backgroundColor: pressed ? c.primaryContainer : c.surface },
              mismoDia(fechaSeleccionada, hoy) && { opacity: 0.55 },
            ]}
          >
            <Texto style={[estilos.hoyTexto, { color: c.primary }]}>Hoy</Texto>
          </Pressable>
        </View>

        <View style={estilos.semana}>
          <Pressable accessibilityRole="button" accessibilityLabel="Semana anterior" onPress={() => moverSemana(-1)} style={estilos.flecha}>
            <ChevronLeft size={18} color={c.primary} />
          </Pressable>
          <View style={estilos.diasSemana}>
            {diasSemana.map((fecha, indice) => {
              const elegida = mismoDia(fecha, fechaSeleccionada);
              const esHoy = mismoDia(fecha, hoy);
              return (
                <Pressable
                  key={`${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`}
                  accessibilityRole="button"
                  accessibilityLabel={fecha.toLocaleDateString('es-PE', { dateStyle: 'full' })}
                  accessibilityState={{ selected: elegida }}
                  onPress={() => elegir(fecha)}
                  style={estilos.diaSemana}
                >
                  <Texto style={[estilos.diaLetra, { color: elegida ? c.primary : c.onSurfaceVariant }]}>{DIAS[indice]}</Texto>
                  <View style={[estilos.diaCirculo, elegida && { backgroundColor: c.action }, esHoy && !elegida && { borderColor: c.primary, borderWidth: 1 }] }>
                    <Texto style={[estilos.diaNumero, { color: elegida ? c.onAction : c.onSurface }]}>{fecha.getDate()}</Texto>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Semana siguiente" onPress={() => moverSemana(1)} style={estilos.flecha}>
            <ChevronRight size={18} color={c.primary} />
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mesAbierto ? 'Cerrar calendario mensual' : 'Abrir calendario mensual'}
          accessibilityState={{ expanded: mesAbierto }}
          onPress={() => {
            setMesVisible(primerDiaDelMes(fechaSeleccionada));
            setMesAbierto((abierto) => !abierto);
          }}
          style={estilos.expandir}
        >
          <ChevronDown size={20} color={c.primary} style={mesAbierto && { transform: [{ rotate: '180deg' }] }} />
        </Pressable>

        {mesAbierto && (
          <View style={[estilos.mesDesplegado, { borderTopColor: c.outlineVariant }]}>
            <View style={estilos.mesNavegacion}>
              <Pressable accessibilityRole="button" accessibilityLabel="Mes anterior" onPress={() => setMesVisible((mes) => new Date(mes.getFullYear(), mes.getMonth() - 1, 1))} style={estilos.flecha}>
                <ChevronLeft size={18} color={c.primary} />
              </Pressable>
              <Texto style={estilos.mesDesplegadoTitulo}>{nombreFecha(mesVisible)}</Texto>
              <Pressable accessibilityRole="button" accessibilityLabel="Mes siguiente" onPress={() => setMesVisible((mes) => new Date(mes.getFullYear(), mes.getMonth() + 1, 1))} style={estilos.flecha}>
                <ChevronRight size={18} color={c.primary} />
              </Pressable>
            </View>
            <View style={estilos.rejillaMes}>
              {DIAS.map((dia, indice) => (
                <View key={indice} style={estilos.celdaMes}><Texto style={[estilos.diaLetra, { color: c.onSurfaceVariant }]}>{dia}</Texto></View>
              ))}
              {diasMes.map((fecha) => {
                const elegida = mismoDia(fecha, fechaSeleccionada);
                const otroMes = fecha.getMonth() !== mesVisible.getMonth();
                return (
                  <Pressable
                    key={`${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`}
                    accessibilityRole="button"
                    accessibilityLabel={fecha.toLocaleDateString('es-PE', { dateStyle: 'full' })}
                    accessibilityState={{ selected: elegida }}
                    onPress={() => { elegir(fecha); setMesAbierto(false); }}
                    style={estilos.celdaMes}
                  >
                    <View style={[estilos.diaCirculo, elegida && { backgroundColor: c.action }]}>
                      <Texto style={[estilos.diaNumero, { color: elegida ? c.onAction : otroMes ? c.outline : c.onSurface }]}>{fecha.getDate()}</Texto>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </View>

      <View style={estilos.lista}>
        {cargando ? (
          <View style={estilos.grupoDia}>
            <FechaLateral fecha={fechaSeleccionada} />
            <View style={estilos.tarjetas}>
              <Esqueleto ancho="100%" alto={118} radio={12} />
              <Esqueleto ancho="100%" alto={118} radio={12} />
            </View>
          </View>
        ) : (
          agenda.map(({ fecha, clases, bloques: bloquesDia }, indice) => (
            <Fragment key={`${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`}>
              {/* El mes del primer día ya lo dice el calendario; los siguientes
                  se anuncian al empezar. */}
              {indice > 0 && fecha.getMonth() !== agenda[indice - 1]?.fecha.getMonth() && (
                <Texto accessibilityRole="header" tono="variante" style={estilos.mesAgenda}>{nombreFecha(fecha)}</Texto>
              )}
              <View style={estilos.grupoDia}>
                <FechaLateral fecha={fecha} />
                <View style={estilos.tarjetas}>
                  {clases.length === 0 ? (
                    <View style={[estilos.vacio, { borderColor: c.outlineVariant }]}>
                      <Texto tono="variante" style={estilos.vacioTexto}>Día sin clases programadas</Texto>
                    </View>
                  ) : (
                    bloquesDia.map((bloque) => bloque.tipo === 'clase'
                      ? <TarjetaClase key={bloque.id} bloque={bloque} alPulsar={() => alPulsarClase(bloque)} />
                      : <Pausa key={bloque.id} bloque={bloque} />)
                  )}
                </View>
              </View>
            </Fragment>
          ))
        )}
        {!cargando && (completa ? (
          <Texto tono="variante" style={estilos.finAnio}>Aquí termina el año escolar.</Texto>
        ) : (
          <ActivityIndicator accessibilityLabel="Cargando más días" color={c.primary} style={estilos.masDias} />
        ))}
      </View>
    </View>
  );
}

function FechaLateral({ fecha }: { fecha: Date }) {
  const { c } = useTema();
  return (
    <View style={estilos.fechaLateral}>
      <Texto style={[estilos.fechaNumero, { color: c.onSurface }]}>{fecha.getDate()}</Texto>
      <Texto style={[estilos.fechaDia, { color: c.onSurfaceVariant }]}>{diasCortos[diaSemana(fecha)]}</Texto>
    </View>
  );
}

function TarjetaClase({ bloque, alPulsar }: { bloque: Bloque; alPulsar: () => void }) {
  const { c, oscuro } = useTema();
  const virtual = bloque.modalidad === 'virtual';
  return (
    <Pressable
      accessibilityRole={bloque.asignacionId ? 'link' : undefined}
      accessibilityLabel={`${bloque.titulo}, ${etiquetaHora(bloque.inicio)} a ${etiquetaHora(bloque.fin)}`}
      disabled={!bloque.asignacionId}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.tarjeta,
        { backgroundColor: pressed ? c.surfaceHover : c.surface, borderColor: c.outlineVariant },
      ]}
    >
      <View style={estilos.tarjetaContenido}>
        <View style={[estilos.modalidad, { backgroundColor: virtual ? c.areaArtesContainer : c.secondaryContainer }]}>
          <Texto style={[estilos.modalidadTexto, { color: virtual ? c.areaArtes : c.secondary }]}>{virtual ? 'Virtual' : 'Presencial'}</Texto>
        </View>
        <Texto style={[estilos.claseTitulo, { color: c.onSurface }]}>{bloque.titulo}</Texto>
        <View style={estilos.detalle}>
          <Clock3 size={14} color={c.onSurfaceVariant} />
          <Texto style={[estilos.detalleTexto, { color: c.onSurfaceVariant }]}>{etiquetaHora(bloque.inicio)} – {etiquetaHora(bloque.fin)}</Texto>
        </View>
        {bloque.profesor && (
          <View style={estilos.detalle}>
            <UserRound size={14} color={c.onSurfaceVariant} />
            <Texto numberOfLines={1} style={[estilos.detalleTexto, { color: c.onSurfaceVariant }]}>{bloque.profesor}</Texto>
          </View>
        )}
        {bloque.aula && (
          <View style={estilos.detalle}>
            <School size={14} color={c.onSurfaceVariant} />
            <Texto numberOfLines={1} style={[estilos.detalleTexto, { color: c.onSurfaceVariant }]}>{bloque.aula}</Texto>
          </View>
        )}
      </View>
      {bloque.asignacionId && <ChevronRight size={16} color={oscuro ? c.onSurfaceVariant : c.outline} />}
    </Pressable>
  );
}

function Pausa({ bloque }: { bloque: Bloque }) {
  const { c } = useTema();
  return (
    <View style={[estilos.pausa, { borderColor: c.outlineVariant }]}>
      <Texto style={[estilos.pausaTexto, { color: c.onSurfaceVariant }]}>{bloque.titulo}</Texto>
      <Texto style={[estilos.pausaHora, { color: c.onSurfaceVariant }]}>{etiquetaHora(bloque.inicio)} – {etiquetaHora(bloque.fin)}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { gap: 24 },
  calendario: { borderWidth: 1, borderRadius: 12, paddingTop: 18, overflow: 'hidden' },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  mesBoton: { flex: 1, minWidth: 0, gap: 3 },
  sobreTitulo: { fontFamily: FUENTE.seminegrita, fontSize: 10, letterSpacing: 1 },
  mesLinea: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mesTitulo: { fontFamily: FUENTE.negrita, fontSize: 18, lineHeight: 24 },
  hoy: { minHeight: 38, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  hoyTexto: { fontFamily: FUENTE.seminegrita, fontSize: 13 },
  semana: { marginTop: 20, marginBottom: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5 },
  expandir: { height: 30, alignItems: 'center', justifyContent: 'center' },
  flecha: { width: 28, height: 40, alignItems: 'center', justifyContent: 'center' },
  diasSemana: { flex: 1, flexDirection: 'row' },
  diaSemana: { flex: 1, alignItems: 'center', gap: 8 },
  diaLetra: { fontFamily: FUENTE.seminegrita, fontSize: 11, textAlign: 'center' },
  diaCirculo: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  diaNumero: { fontFamily: FUENTE.seminegrita, fontSize: 13 },
  mesDesplegado: { borderTopWidth: 1, paddingHorizontal: 12, paddingBottom: 12 },
  mesNavegacion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  mesDesplegadoTitulo: { fontFamily: FUENTE.seminegrita, fontSize: 13 },
  rejillaMes: { flexDirection: 'row', flexWrap: 'wrap' },
  celdaMes: { width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center' },
  lista: { gap: 20 },
  grupoDia: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  fechaLateral: { width: 48, alignItems: 'center', paddingTop: 9 },
  fechaNumero: { fontFamily: FUENTE.negrita, fontSize: 25, lineHeight: 29 },
  fechaDia: { fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 16 },
  mesAgenda: { fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 18, marginTop: 8 },
  tarjetas: { flex: 1, gap: 10 },
  vacio: { minHeight: 62, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' },
  vacioTexto: { fontFamily: FUENTE.media, fontSize: 13, lineHeight: 19 },
  masDias: { marginVertical: 8 },
  finAnio: { fontFamily: FUENTE.media, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 4 },
  tarjeta: { minHeight: 116, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, overflow: 'hidden' },
  tarjetaContenido: { flex: 1, minWidth: 0, gap: 6 },
  modalidad: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, marginBottom: 2 },
  modalidadTexto: { fontFamily: FUENTE.seminegrita, fontSize: 10, lineHeight: 15 },
  claseTitulo: { fontFamily: FUENTE.negrita, fontSize: 14, lineHeight: 20 },
  detalle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detalleTexto: { flex: 1, fontFamily: FUENTE.media, fontSize: 11, lineHeight: 16 },
  pausa: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  pausaTexto: { flex: 1, fontFamily: FUENTE.media, fontSize: 11 },
  pausaHora: { fontFamily: FUENTE.media, fontSize: 10 },
});
