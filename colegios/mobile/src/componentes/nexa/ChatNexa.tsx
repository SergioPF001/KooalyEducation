import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { ArrowRight, Menu, RotateCw, SendHorizontal, Square, X } from 'lucide-react-native';
import type { MensajeNexa, SeccionNexa } from '@contrato';
import { api, type PortalNexa } from '@/api/endpoints';
import { mensajeAmable } from '@/api/errores';
import { CuerpoForo } from '@/componentes/foro/Piezas';
import { Pagina } from '@/componentes/portal/Pagina';
import { Texto } from '@/componentes/ui/Texto';
import { MODO_OCULTAR_TECLADO } from '@/componentes/ui/teclado';
import { useCuenta } from '@/datos/comun';
import { FUENTE, useTema } from '@/tema/tema';
import { OrbeNexa } from './OrbeNexa';
import { TextoOruga } from './TextoOruga';
import { HistorialNexa } from './HistorialNexa';

const MAX_PREGUNTA = 2000;
const SUGERENCIAS: Record<PortalNexa, readonly string[]> = {
  alumno: ['¿Qué cursos estoy haciendo?', 'Ayúdame a retomar', '¿Qué debería estudiar hoy?'],
  docente: ['¿Qué actividades tengo por calificar?', 'Ayúdame a preparar una clase', '¿Qué clases tengo hoy?'],
  apoderado: ['¿Cómo va mi hijo en sus cursos?', '¿Qué tareas tiene pendientes?', '¿Dónde reviso sus pagos?'],
};

/** Las secciones web a las que manda Nexa, con su pantalla en cada portal de la app. */
const RUTAS: Record<string, Partial<Record<PortalNexa, Href>>> = {
  '/home': { alumno: '/alumno', docente: '/docente', apoderado: '/apoderado' },
  '/horario': { alumno: '/alumno/horario', docente: '/docente/horario', apoderado: '/apoderado/horario' },
  '/tareas': { alumno: '/alumno/tareas', docente: '/docente/tareas' },
  '/notas': { alumno: '/alumno/notas', apoderado: '/apoderado/notas' },
  '/pagos': { apoderado: '/apoderado/pagos' },
  '/mensajes': { alumno: '/alumno/mensajes', docente: '/docente/mensajes', apoderado: '/apoderado/mensajes' },
  '/perfil': { alumno: '/alumno/perfil', docente: '/docente/perfil', apoderado: '/apoderado/perfil' },
  '/foro': { alumno: '/alumno/foro', docente: '/docente/foro' },
};

/** Chat móvil de Nexa, con sugerencias y un historial que se despliega a la izquierda. */
export function ChatNexa({ portal }: { portal: PortalNexa }) {
  const { escribir } = useLocalSearchParams<{ escribir?: string }>();
  const { c, oscuro } = useTema();
  const { nombre } = useCuenta();
  const margenes = useSafeAreaInsets();
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [conversacionId, setConversacionId] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<MensajeNexa[]>([]);
  const [cargandoMensajes, setCargandoMensajes] = useState(false);
  const [pensando, setPensando] = useState(false);
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [borrador, setBorrador] = useState('');
  const enVuelo = useRef<AbortController | null>(null);
  const cargando = useRef<AbortController | null>(null);
  const scroll = useRef<ComponentRef<typeof KeyboardChatScrollView>>(null);

  useEffect(() => () => {
    enVuelo.current?.abort();
    cargando.current?.abort();
    enVuelo.current = null;
    cargando.current = null;
  }, []);

  const nuevaConversacion = () => {
    enVuelo.current?.abort();
    cargando.current?.abort();
    enVuelo.current = null;
    cargando.current = null;
    setConversacionId(null);
    setMensajes([]);
    setCargandoMensajes(false);
    setPensando(false);
    setPendiente(null);
    setFallo(null);
    setBorrador('');
    setHistorialAbierto(false);
  };

  const abrirConversacion = async (id: string) => {
    enVuelo.current?.abort();
    enVuelo.current = null;
    cargando.current?.abort();
    const control = new AbortController();
    cargando.current = control;
    setConversacionId(id);
    setHistorialAbierto(false);
    setMensajes([]);
    setCargandoMensajes(true);
    setPensando(false);
    setPendiente(null);
    setFallo(null);
    setBorrador('');
    try {
      const respuesta = await api.mensajesNexa(id, control.signal);
      if (cargando.current === control) setMensajes(respuesta);
    } catch (error) {
      if (cargando.current === control && !control.signal.aborted) setFallo(mensajeAmable(error));
    } finally {
      if (cargando.current === control) {
        cargando.current = null;
        setCargandoMensajes(false);
      }
    }
  };

  const enviar = async (texto: string) => {
    const pregunta = texto.trim();
    if (!pregunta || pensando || cargandoMensajes || enVuelo.current) return;
    Keyboard.dismiss();
    const control = new AbortController();
    enVuelo.current = control;
    setPensando(true);
    setPendiente(pregunta);
    setBorrador('');
    setFallo(null);
    try {
      const respuesta = await api.preguntarANexa(
        { portal, texto: pregunta, conversacionNexaId: conversacionId ?? undefined },
        control.signal,
      );
      if (enVuelo.current !== control) return;
      setConversacionId(respuesta.conversacion.id);
      setMensajes((anteriores) => [...anteriores, ...respuesta.mensajes]);
      setPendiente(null);
    } catch (error) {
      if (enVuelo.current === control && !control.signal.aborted) setFallo(mensajeAmable(error));
    } finally {
      if (enVuelo.current === control) {
        enVuelo.current = null;
        setPensando(false);
      }
    }
  };

  const detener = () => {
    enVuelo.current?.abort();
    enVuelo.current = null;
    setPensando(false);
    setBorrador(pendiente ?? '');
    setPendiente(null);
    setFallo(null);
  };

  const mostrarSugerencias = !conversacionId && mensajes.length === 0 && !pendiente && !cargandoMensajes;

  return (
    <HistorialNexa
      portal={portal} actual={conversacionId} abierto={historialAbierto}
      alCerrar={() => setHistorialAbierto(false)} alAbrir={id => void abrirConversacion(id)} alNueva={nuevaConversacion}
    >
      <Pagina
        migas={{ actual: 'Nexa' }}
        cabecera={
          <View style={{ paddingTop: margenes.top, backgroundColor: c.surface }}>
            <View style={[estilos.cabecera, { borderBottomColor: c.outlineVariant }]}>
              <BotonIcono etiqueta="Historial de conversaciones" onPress={() => { Keyboard.dismiss(); setHistorialAbierto(true); }}>
                <Menu size={25} color={c.onSurface} strokeWidth={1.75} />
              </BotonIcono>
              <View style={estilos.marca}>
                <OrbeNexa tamano={28} quieto />
                <Texto accessibilityRole="header" style={estilos.nombre}>Nexa</Texto>
              </View>
              <BotonIcono etiqueta="Cerrar Nexa" onPress={() => router.canGoBack() ? router.back() : router.replace(`/${portal}`)}>
                <X size={25} color={c.onSurface} strokeWidth={1.75} />
              </BotonIcono>
            </View>
          </View>
        }
        atras bordeInferior desplazable={false}
      >
        <View style={estilos.flex}>
          <View style={[estilos.panel, { backgroundColor: c.surface }]}>
            <KeyboardChatScrollView
              ref={scroll}
              style={estilos.flex}
              contentContainerStyle={estilos.mensajes}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={MODO_OCULTAR_TECLADO}
              keyboardLiftBehavior="always"
              offset={margenes.bottom}
              onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
            >
              {mostrarSugerencias && (
                <View style={[estilos.bienvenida, { backgroundColor: c.surfaceContainer }]}>
                  <Texto style={estilos.saludo}>
                    Hola{nombre ? ` ${nombre}` : ''}, soy <Texto style={[estilos.saludo, { fontFamily: FUENTE.seminegrita, color: c.primary }]}>Nexa</Texto>, tu asistente. Te ayudo a resolver tus dudas y a aprender a usar el portal. ¿En qué te ayudo hoy?
                  </Texto>
                </View>
              )}
              {cargandoMensajes && <ActivityIndicator color={c.primary} style={estilos.cargando} />}
              {mensajes.map((mensaje) => <Mensaje key={mensaje.id} mensaje={mensaje} portal={portal} />)}
              {pendiente && <BurbujaPersona texto={pendiente} />}
              {pensando && (
                <FilaNexa animada>
                  <View style={[estilos.burbujaNexa, estilos.pensando, { backgroundColor: c.surfaceContainer }]}>
                    <TextoOruga texto="Nexa está pensando…" color={oscuro ? '#ffffff' : c.onSurface} />
                  </View>
                </FilaNexa>
              )}
              {fallo && (
                <View style={[estilos.error, { borderColor: c.error, backgroundColor: c.errorContainer }]}>
                  <Texto style={[estilos.errorTexto, { color: c.onErrorContainer }]}>{fallo}</Texto>
                  {pendiente && !pensando && (
                    <Pressable accessibilityRole="button" onPress={() => void enviar(pendiente)} style={estilos.reintentarFila}>
                      <RotateCw size={14} color={c.error} />
                      <Texto style={[estilos.reintentar, { color: c.error }]}>Reintentar</Texto>
                    </Pressable>
                  )}
                  {conversacionId && !pendiente && !cargandoMensajes && (
                    <Pressable accessibilityRole="button" onPress={() => void abrirConversacion(conversacionId)} style={estilos.reintentarFila}>
                      <RotateCw size={14} color={c.error} />
                      <Texto style={[estilos.reintentar, { color: c.error }]}>Volver a cargar conversación</Texto>
                    </Pressable>
                  )}
                </View>
              )}
              {mostrarSugerencias && (
                <View style={estilos.sugerencias}>
                  {SUGERENCIAS[portal].map(pregunta => (
                    <Pressable
                      key={pregunta} accessibilityRole="button" onPress={() => void enviar(pregunta)}
                      style={({ pressed }) => [estilos.sugerencia, { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface }]}
                    >
                      <Texto style={estilos.textoSugerencia}>{pregunta}</Texto>
                    </Pressable>
                  ))}
                </View>
              )}
            </KeyboardChatScrollView>
            <KeyboardStickyView offset={{ opened: margenes.bottom }} style={[estilos.redactor, { backgroundColor: c.surface }]}>
              <View style={[estilos.campo, { backgroundColor: c.surface, borderColor: c.outlineVariant }]}>
                <TextInput
                  autoFocus={escribir === '1'}
                  value={borrador}
                  onChangeText={setBorrador}
                  placeholder="Pregúntale lo que quieras a Nexa…"
                  placeholderTextColor={c.onSurfaceVariant}
                  accessibilityLabel="Tu pregunta para Nexa"
                  multiline
                  maxLength={MAX_PREGUNTA}
                  style={[estilos.entrada, { color: c.onSurface }]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={pensando ? 'Detener respuesta' : 'Enviar pregunta'}
                  disabled={cargandoMensajes || (!pensando && !borrador.trim())}
                  onPress={pensando ? detener : () => void enviar(borrador)}
                  style={[estilos.enviar, { backgroundColor: c.action, opacity: !cargandoMensajes && (pensando || borrador.trim()) ? 1 : 0.45 }]}
                >
                  {pensando ? <Square size={16} fill={c.onAction} color={c.onAction} /> : <SendHorizontal size={20} color={c.onAction} />}
                </Pressable>
              </View>
            </KeyboardStickyView>
          </View>
        </View>
      </Pagina>
    </HistorialNexa>
  );
}

function BotonIcono({ etiqueta, onPress, children }: { etiqueta: string; onPress: () => void; children: ReactNode }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={etiqueta} onPress={onPress} style={estilos.botonIcono}>{children}</Pressable>;
}

function Mensaje({ mensaje, portal }: { mensaje: MensajeNexa; portal: PortalNexa }) {
  const { c, oscuro } = useTema();
  if (mensaje.rol === 'usuario') return <BurbujaPersona texto={mensaje.contenido} />;
  return (
    <FilaNexa>
      {mensaje.secciones.length > 0 && <Secciones secciones={mensaje.secciones} portal={portal} />}
      <View style={[estilos.burbujaNexa, { backgroundColor: c.surfaceContainer }]}>
        <CuerpoForo texto={mensaje.contenido.replace(/\[([^\]]+)\]\((\/[^)]+)\)/g, '$1')} color={oscuro ? '#ffffff' : c.onSurface} />
      </View>
    </FilaNexa>
  );
}

/** Lo que dice Nexa lleva su orbe a la izquierda; mientras piensa, el orbe se mueve. */
function FilaNexa({ animada = false, children }: { animada?: boolean; children: ReactNode }) {
  return (
    <View style={estilos.filaNexa}>
      <View style={estilos.avatarNexa}>
        <OrbeNexa tamano={28} quieto={!animada} />
      </View>
      <View style={estilos.columnaNexa}>{children}</View>
    </View>
  );
}

function BurbujaPersona({ texto }: { texto: string }) {
  const { c } = useTema();
  return (
    <View style={[estilos.burbujaPersona, { backgroundColor: c.action }]}>
      <Texto style={[estilos.textoMensaje, { color: c.onAction }]}>{texto}</Texto>
    </View>
  );
}

function Secciones({ secciones, portal }: { secciones: SeccionNexa[]; portal: PortalNexa }) {
  const { c } = useTema();
  return (
    <View style={estilos.secciones}>
      <Texto style={[estilos.seccionesTitulo, { color: c.primary }]}>Te llevo a</Texto>
      {secciones.map((seccion) => {
        const ruta = RUTAS[seccion.ruta]?.[portal];
        return (
          <Pressable
            key={seccion.id}
            accessibilityRole={ruta ? 'link' : undefined}
            disabled={!ruta}
            onPress={() => ruta && router.push(ruta)}
            style={({ pressed }) => [estilos.seccion, { backgroundColor: pressed && ruta ? c.surfaceContainerHigh : c.surface, borderColor: c.outlineVariant }]}
          >
            <View style={estilos.seccionContenido}>
              <Texto style={estilos.seccionNombre}>{seccion.titulo}</Texto>
              <Texto tono="variante" style={estilos.seccionDescripcion}>{seccion.ubicacion}</Texto>
              {Boolean(seccion.descripcion) && <Texto tono="variante" style={estilos.seccionDescripcion}>{seccion.descripcion}</Texto>}
            </View>
            {ruta && (
              <View style={[estilos.seccionAccion, { backgroundColor: c.action }]}>
                <Texto style={[estilos.seccionAccionTexto, { color: c.onAction }]}>Ir</Texto>
                <ArrowRight size={15} color={c.onAction} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  panel: { flex: 1 },
  cabecera: { minHeight: 56, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  marca: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  nombre: { fontFamily: FUENTE.seminegrita, fontSize: 18, lineHeight: 26 },
  botonIcono: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  mensajes: { padding: 16, gap: 12, flexGrow: 1 },
  bienvenida: { alignSelf: 'flex-start', maxWidth: '88%', borderRadius: 28, padding: 16 },
  saludo: { fontFamily: FUENTE.normal, fontSize: 16, lineHeight: 24 },
  sugerencias: { marginTop: 'auto', paddingTop: 24, gap: 8, alignItems: 'flex-start' },
  sugerencia: { minHeight: 44, maxWidth: '100%', borderWidth: 1, borderRadius: 15, paddingHorizontal: 16, paddingVertical: 11, justifyContent: 'center' },
  textoSugerencia: { fontFamily: FUENTE.media, fontSize: 14, lineHeight: 21 },
  burbujaNexa: { alignSelf: 'flex-start', maxWidth: '94%', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12 },
  burbujaPersona: { alignSelf: 'flex-end', maxWidth: '85%', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12 },
  textoMensaje: { fontFamily: FUENTE.media, fontSize: 14, lineHeight: 21 },
  /* El orbe baja 6 para quedar a la altura de la primera línea de la burbuja. */
  filaNexa: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  avatarNexa: { paddingTop: 6 },
  columnaNexa: { flex: 1, minWidth: 0, gap: 6 },
  pensando: { flexDirection: 'row', alignItems: 'center' },
  cargando: { marginVertical: 18 },
  error: { alignSelf: 'flex-start', maxWidth: '88%', borderWidth: 1, borderRadius: 10, padding: 12, gap: 6 },
  errorTexto: { fontFamily: FUENTE.media, fontSize: 13, lineHeight: 19 },
  reintentar: { fontFamily: FUENTE.seminegrita, fontSize: 13 },
  reintentarFila: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  redactor: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  /* Una línea mide 52, como la píldora «Pregúntale a Nexa» que abre esta
     pantalla: 40 del campo o del botón, 5 arriba y abajo, y el borde. Al
     escribir más líneas crece hasta 120 y el botón queda abajo. */
  campo: { minHeight: 52, borderWidth: 1, borderRadius: 26, flexDirection: 'row', alignItems: 'flex-end', paddingVertical: 5, paddingLeft: 16, paddingRight: 5, gap: 8 },
  entrada: { flex: 1, minHeight: 40, maxHeight: 120, paddingTop: 10, paddingBottom: 10, fontFamily: FUENTE.normal, fontSize: 14, lineHeight: 20, textAlignVertical: 'center' },
  enviar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  secciones: { alignSelf: 'flex-start', width: '100%', gap: 8 },
  seccionesTitulo: { fontFamily: FUENTE.seminegrita, fontSize: 12 },
  seccion: { width: '100%', minHeight: 64, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  seccionContenido: { flex: 1, minWidth: 0, gap: 3 },
  seccionNombre: { fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  seccionDescripcion: { fontFamily: FUENTE.media, fontSize: 12, lineHeight: 18, flexShrink: 1 },
  seccionAccion: { minWidth: 58, height: 36, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 10 },
  seccionAccionTexto: { fontFamily: FUENTE.seminegrita, fontSize: 13 },
});
