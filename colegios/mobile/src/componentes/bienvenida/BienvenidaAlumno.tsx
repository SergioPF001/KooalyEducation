import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, ArrowRight, BookOpen, Compass, Lightbulb, Play, Users } from 'lucide-react-native';
import { SvgXml } from 'react-native-svg';
import type { EstadoBienvenidaAlumno, PreguntaBienvenida, RespuestasBienvenida } from '@contrato';
import { api } from '@/api/endpoints';
import { mensajeAmable } from '@/api/errores';
import { useConsulta } from '@/consultas/useConsulta';
import { useSesion } from '@/sesion/ProveedorSesion';
import { OrbeNexa } from '@/componentes/nexa/OrbeNexa';
import { MARCA_EDUCACION_PROPORCION, MARCA_EDUCACION_XML } from '@/componentes/marca/marcaEducacion.generado';
import { FUENTE } from '@/tema/tema';

const ACENTO = '#2d6ef0';
const iconos = [Play, BookOpen, Lightbulb, Users, Compass];

function useMovimientoReducido() {
  const [reducido, setReducido] = useState(false);
  useEffect(() => {
    let vigente = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(v => { if (vigente) setReducido(v); });
    const evento = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducido);
    return () => { vigente = false; evento.remove(); };
  }, []);
  return reducido;
}

export default function BienvenidaAlumno({ children }: { children: ReactNode }) {
  const { usuario } = useSesion();
  return <Puerta key={usuario?.id} nombre={usuario?.nombres ?? ''}>{children}</Puerta>;
}

function Puerta({ nombre, children }: { nombre: string; children: ReactNode }) {
  const consulta = useConsulta(senal => api.miBienvenida(senal), [], { temas: [] });
  const [terminada, setTerminada] = useState(false);
  const completada = terminada || consulta.datos?.completada;
  const { recargar } = consulta;
  useEffect(() => {
    if (completada) return;
    const evento = AppState.addEventListener('change', estado => { if (estado === 'active') recargar(); });
    return () => evento.remove();
  }, [completada, recargar]);
  if (completada) return <>{children}</>;
  if (!consulta.datos) return (
    <SafeAreaView style={[s.raiz, s.espera]}>
      <StatusBar style="light" />
      <OrbeNexa tamano={64} />
      <Text style={s.descripcion} accessibilityRole={consulta.error ? 'alert' : undefined}>{consulta.error ? mensajeAmable(consulta.error) : 'Preparando tu bienvenida…'}</Text>
      {consulta.error && <Accion texto="Reintentar" pulsar={recargar} />}
    </SafeAreaView>
  );
  return <EncuestaMovil inicial={consulta.datos} nombre={nombre} alTerminar={() => setTerminada(true)} />;
}

export function EncuestaMovil({ inicial, nombre, alTerminar }: { inicial: EstadoBienvenidaAlumno; nombre: string; alTerminar: () => void }) {
  const [paso, setPaso] = useState(inicial.paso);
  const [respuestas, setRespuestas] = useState<Partial<RespuestasBienvenida>>({ horasSemanales: 8, ...inicial.respuestas });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [x] = useState(() => new Animated.Value(0));
  const [opacidad] = useState(() => new Animated.Value(1));
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const reducido = useMovimientoReducido();
  const pregunta = inicial.preguntas[paso - 1];
  const valor = pregunta ? respuestas[pregunta.clave] : undefined;
  const final = paso === 7;

  useEffect(() => () => { x.stopAnimation(); opacidad.stopAnimation(); }, [x, opacidad]);

  const mover = (destino: number) => {
    setOcupado(true);
    Animated.parallel([
      Animated.timing(x, { toValue: -100, duration: reducido ? 0 : 260, useNativeDriver: true, easing: Easing.in(Easing.cubic) }),
      Animated.timing(opacidad, { toValue: 0, duration: reducido ? 0 : 260, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (!finished) return;
      setPaso(destino);
      scroll.current?.scrollTo({ y: 0, animated: false });
      x.setValue(100);
      Animated.parallel([
        Animated.timing(x, { toValue: 0, duration: reducido ? 0 : 420, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
        Animated.timing(opacidad, { toValue: 1, duration: reducido ? 0 : 320, useNativeDriver: true }),
      ]).start(({ finished: llego }) => { if (llego) setOcupado(false); });
    });
  };

  const continuar = async () => {
    if (ocupado || (paso > 0 && valor === undefined)) return;
    setError(null);
    if (paso === 6) { mover(7); return; }
    setOcupado(true);
    try {
      const estado = await api.guardarMiBienvenida({ respuestas: pregunta ? { [pregunta.clave]: valor } : {}, paso: paso + 1 });
      if (estado.completada) { alTerminar(); return; }
      mover(paso + 1);
    } catch (problema) { setError(mensajeAmable(problema)); setOcupado(false); }
  };

  const elegir = (dato: string | number | null) => {
    if (!pregunta || ocupado) return;
    setRespuestas(actual => ({ ...actual, [pregunta.clave]: dato }));
    setError(null);
  };

  return (
    <SafeAreaView style={s.raiz}>
      <StatusBar style="light" />
      <View style={s.cabecera}>
        {/* La marca del sidebar web, en blanco como la pinta la bienvenida web. */}
        <SvgXml xml={MARCA_EDUCACION_XML} color="#fff" height={26} width={26 * MARCA_EDUCACION_PROPORCION} accessibilityLabel="Kooaly Educación" />
        <View style={s.indicador}>
          <Text style={s.bienvenido}>Bienvenido</Text>
          <View style={s.pistaProgreso} accessibilityRole="progressbar" accessibilityLabel="Progreso de la bienvenida" accessibilityValue={{ min: 0, max: 6, now: Math.min(paso, 6) }}>
            <View style={[s.rellenoProgreso, { width: `${Math.max(8, Math.min(paso / 6, 1) * 100)}%` }]} />
          </View>
        </View>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={s.escenario} showsVerticalScrollIndicator={false}>
        <Animated.View style={[s.pregunta, { opacity: opacidad, transform: [{ translateX: x }] }]}>
          <View style={s.orbe}><OrbeNexa tamano={60} /></View>
          {final ? <Final respuestas={respuestas} alTerminar={alTerminar} volver={() => mover(6)} /> : <>
            <Text style={s.titulo} accessibilityRole="header" accessibilityLiveRegion="polite">{paso === 0 ? `¡Hola${nombre ? `, ${nombre}` : ''}!` : pregunta?.titulo}</Text>
            <Text style={s.descripcion}>{paso === 0 ? 'Soy Nexa, tu asistente de IA. Me gustaría conocerte un poco antes de empezar.' : pregunta?.descripcion}</Text>
            {paso === 0 ? <View style={s.presentacion}>
              <Accion texto="Empecemos" pulsar={() => void continuar()} deshabilitado={ocupado} />
              <Text style={s.nota}>Son 6 preguntas cortas sobre cómo te gusta estudiar.{ '\n' }Tus respuestas se guardan para tu institución.</Text>
            </View> : pregunta && <Opciones pregunta={pregunta} valor={valor} elegir={elegir} ocupado={ocupado} reducido={reducido} />}
            {error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
          </>}
        </Animated.View>
      </ScrollView>
      <View style={s.pie}>
        {paso === 0 ? <Text style={s.nota}>Tu aprendizaje, a tu manera.</Text> : !final && <View style={s.navegacion}>
          <Accion texto="Atrás" pulsar={() => mover(paso - 1)} deshabilitado={ocupado} secundaria />
          <Text style={s.nota}>{paso} de 6</Text>
          <Accion texto="Continuar" pulsar={() => void continuar()} deshabilitado={ocupado || valor === undefined} />
        </View>}
      </View>
    </SafeAreaView>
  );
}

function Accion({ texto, pulsar, deshabilitado, secundaria = false }: { texto: string; pulsar: () => void; deshabilitado?: boolean; secundaria?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={deshabilitado} onPress={pulsar} style={({ pressed }) => [s.accion, secundaria && s.secundaria, { opacity: deshabilitado ? .4 : pressed ? .75 : 1 }]}>
    {secundaria && <ArrowLeft size={15} color="#fff" />}<Text style={s.textoAccion}>{texto}</Text>{texto === 'Empecemos' && <ArrowRight size={15} color="#fff" />}
  </Pressable>;
}

function Opcion({ etiqueta, detalle, activa, pulsar, ocupado, indice, nivel, chip, reducido }: { etiqueta: string; detalle?: string; activa: boolean; pulsar: () => void; ocupado: boolean; indice: number; nivel: boolean; chip: boolean; reducido: boolean }) {
  const [relleno] = useState(() => new Animated.Value(activa ? 1 : 0));
  useEffect(() => {
    const animacion = Animated.timing(relleno, { toValue: activa ? 1 : 0, duration: reducido ? 0 : 450, useNativeDriver: true, easing: Easing.out(Easing.cubic) });
    animacion.start();
    return () => animacion.stop();
  }, [activa, reducido, relleno]);
  const Icono = iconos[indice % iconos.length] ?? Compass;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: activa, disabled: ocupado }} onPress={pulsar} disabled={ocupado}
    style={[s.opcion, nivel ? [s.nivel, { height: [48, 88, 136][indice] ?? 48 }] : chip ? s.chip : s.tarjeta, activa && { borderColor: ACENTO }]}>
    {/* Cubre la opción entera y crece desde abajo con una escala: con `height`
        en porcentaje, en el teléfono se medía sin el relleno interior y el
        color no llegaba arriba. */}
    <Animated.View pointerEvents="none" style={[s.relleno, { transform: [{ scaleY: relleno }] }]} />
    {!nivel && !chip && <View style={s.icono}><Icono size={19} color={['#8baff9', '#86adff', '#5c8ff5', '#bad0fc', '#dce8fe'][indice % 5]} /></View>}
    <Text style={s.etiqueta}>{etiqueta}</Text>
    {!nivel && !chip && detalle && <Text style={[s.detalle, activa && { color: '#f0f5ff' }]}>{detalle}</Text>}
  </Pressable>;
}

function Opciones({ pregunta, valor, elegir, ocupado, reducido }: { pregunta: PreguntaBienvenida; valor: unknown; elegir: (v: string | number | null) => void; ocupado: boolean; reducido: boolean }) {
  const [ancho, setAncho] = useState(1);
  if (pregunta.tipo === 'horas') {
    const horas = typeof valor === 'number' ? valor : 8;
    const ajustar = (n: number) => elegir(Math.max(2, Math.min(20, n)));
    return <View style={s.horas}>
      <Text style={s.numero}>{horas}</Text><Text style={s.horasTexto}>horas por semana</Text>
      <Text style={s.ritmo}>Encuentra un ritmo que funcione para ti</Text>
      <View style={s.deslizador} onLayout={e => setAncho(e.nativeEvent.layout.width)}
        accessibilityRole="adjustable" accessibilityLabel="Horas de estudio por semana" accessibilityValue={{ min: 2, max: 20, now: horas }}
        accessibilityActions={[{ name: 'increment', label: 'Una hora más' }, { name: 'decrement', label: 'Una hora menos' }]}
        onAccessibilityAction={e => ajustar(horas + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
        onStartShouldSetResponder={() => !ocupado} onMoveShouldSetResponder={() => !ocupado}
        onResponderGrant={e => ajustar(2 + Math.round(e.nativeEvent.locationX / ancho * 18))}
        onResponderMove={e => ajustar(2 + Math.round(e.nativeEvent.locationX / ancho * 18))}>
        <View pointerEvents="none" style={s.carril}><View style={[s.rellenoProgreso, { width: `${(horas - 2) / 18 * 100}%` }]} /></View>
        <View pointerEvents="none" style={[s.pulgar, { left: `${(horas - 2) / 18 * 100}%` }]} />
      </View>
      <View style={s.marcas}>{[2, 8, 14, 20].map(n => <Pressable key={n} onPress={() => elegir(n)} disabled={ocupado} style={s.marca}><Text style={s.nota}>{n} h</Text></Pressable>)}</View>
    </View>;
  }
  const nivel = pregunta.tipo === 'nivel';
  const chip = pregunta.tipo === 'cursos';
  return <View style={[s.opciones, nivel && s.niveles, chip && s.chips]}>
    {pregunta.opciones.map((o, i) => {
      const dato = o.valor === 'sin-cursos' ? null : o.valor;
      return <Opcion key={`${pregunta.clave}-${o.valor}`} etiqueta={o.etiqueta} detalle={o.detalle} activa={valor === dato} pulsar={() => elegir(dato)} ocupado={ocupado} indice={i} nivel={nivel} chip={chip} reducido={reducido} />;
    })}
  </View>;
}

function Final({ respuestas, alTerminar, volver }: { respuestas: Partial<RespuestasBienvenida>; alTerminar: () => void; volver: () => void }) {
  const [progreso] = useState(() => new Animated.Value(0));
  const [intento, setIntento] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const terminar = useRef(alTerminar);
  useEffect(() => { terminar.current = alTerminar; }, [alTerminar]);
  useEffect(() => {
    let vigente = true;
    progreso.setValue(0);
    const animacion = Animated.timing(progreso, { toValue: .9, duration: 2200, useNativeDriver: false, easing: Easing.out(Easing.cubic) });
    animacion.start();
    let salida: ReturnType<typeof setTimeout>;
    const tiempo = new Promise<void>(resolver => { salida = setTimeout(resolver, 2200); });
    void Promise.all([api.guardarMiBienvenida({ respuestas, paso: 6, finalizar: true }), tiempo])
      .then(() => {
        if (!vigente) return;
        Animated.timing(progreso, { toValue: 1, duration: 350, useNativeDriver: false }).start(({ finished }) => { if (vigente && finished) terminar.current(); });
      }).catch(problema => { if (vigente) setError(mensajeAmable(problema)); });
    return () => { vigente = false; clearTimeout(salida); animacion.stop(); progreso.stopAnimation(); };
  }, [intento, progreso, respuestas]);
  return <View style={s.final}>
    <Text style={s.tituloFinal}>Estamos personalizando tu experiencia…</Text>
    <Text style={s.descripcion}>Preparando tu espacio para aprender.</Text>
    <View style={s.carga} accessibilityRole="progressbar" accessibilityLabel="Preparando tu experiencia"><Animated.View style={[s.rellenoProgreso, { width: progreso.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
    {error && <><Text style={s.error} accessibilityRole="alert">{error}</Text><View style={s.reintento}><Accion texto="Revisar" pulsar={volver} secundaria /><Accion texto="Reintentar" pulsar={() => { setError(null); setIntento(n => n + 1); }} /></View></>}
  </View>;
}

const s = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: '#000' }, espera: { alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24 },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderColor: '#292b2e' },
  indicador: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 10, borderRadius: 24, backgroundColor: '#132343' }, bienvenido: { fontFamily: FUENTE.media, color: '#8baff9', fontSize: 10 },
  pistaProgreso: { width: 45, height: 4, backgroundColor: '#050505', borderRadius: 8, overflow: 'hidden' }, rellenoProgreso: { height: '100%', backgroundColor: ACENTO, borderRadius: 8 },
  escenario: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 38 }, pregunta: { width: '100%', maxWidth: 760, alignSelf: 'center' }, orbe: { alignSelf: 'center', marginBottom: 24 },
  titulo: { color: '#f3f5f7', fontFamily: FUENTE.seminegrita, fontSize: 26, lineHeight: 34, letterSpacing: -.7, textAlign: 'center' }, descripcion: { color: '#9298a2', fontFamily: FUENTE.normal, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 16 },
  presentacion: { alignItems: 'center', gap: 22, marginTop: 24 }, nota: { fontFamily: FUENTE.normal, fontSize: 11, lineHeight: 18, color: '#969ca5', textAlign: 'center' },
  accion: { minHeight: 44, backgroundColor: ACENTO, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }, textoAccion: { fontFamily: FUENTE.seminegrita, color: '#fff', fontSize: 13 }, secundaria: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#424448' },
  pie: { minHeight: 78, paddingHorizontal: 20, paddingVertical: 18, borderTopWidth: 1, borderColor: '#292b2e', justifyContent: 'center' }, navegacion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 28 }, niveles: { alignItems: 'flex-end', flexWrap: 'nowrap', marginTop: 40, gap: 8 }, chips: { gap: 12 },
  opcion: { backgroundColor: '#0c0d0f', borderWidth: 1, borderColor: '#303236', borderRadius: 15, overflow: 'hidden' }, nivel: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8 }, tarjeta: { width: '48%', minHeight: 132, padding: 14, gap: 10 }, chip: { borderRadius: 30, paddingHorizontal: 18, paddingVertical: 14 },
  relleno: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: ACENTO, transformOrigin: 'bottom' }, etiqueta: { fontFamily: FUENTE.seminegrita, color: '#f3f5f7', fontSize: 13, lineHeight: 19 }, detalle: { fontFamily: FUENTE.normal, color: '#a4a9b2', fontSize: 11, lineHeight: 17 }, icono: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: '#26282c', borderRadius: 9 },
  horas: { marginTop: 24, alignItems: 'center' }, numero: { color: '#f3f5f7', fontFamily: FUENTE.negrita, fontSize: 82, lineHeight: 98 }, horasTexto: { color: '#858b94', fontFamily: FUENTE.media, fontSize: 25 }, ritmo: { color: ACENTO, fontFamily: FUENTE.media, fontSize: 12, marginVertical: 24 },
  deslizador: { width: '100%', height: 44, justifyContent: 'center' }, carril: { height: 6, borderRadius: 8, backgroundColor: '#292b2e', overflow: 'hidden' }, pulgar: { position: 'absolute', marginLeft: -10, top: 12, width: 20, height: 20, borderRadius: 10, backgroundColor: '#050505', borderWidth: 2, borderColor: ACENTO }, marcas: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }, marca: { minWidth: 44, minHeight: 36, justifyContent: 'center' },
  final: { marginTop: 40 }, tituloFinal: { color: '#f3f5f7', fontFamily: FUENTE.seminegrita, fontSize: 18, lineHeight: 26, textAlign: 'center' }, carga: { marginTop: 30, height: 8, borderRadius: 10, backgroundColor: '#292b2e', overflow: 'hidden' }, error: { fontFamily: FUENTE.normal, fontSize: 13, color: '#ff8a8a', textAlign: 'center', lineHeight: 20, marginTop: 22 }, reintento: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 20 },
});
