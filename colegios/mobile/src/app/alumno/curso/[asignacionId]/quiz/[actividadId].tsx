import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, BookOpen, Check, CircleDot, FileText, Grid2x2, Timer, TriangleAlert, Upload, X } from 'lucide-react-native';
import { ArchivoBloque } from '@/componentes/curso/Contenido';
import { ResultadoEvaluacion } from '@/componentes/curso/Evaluacion';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Hoja } from '@/componentes/portal/Hoja';
import { Pagina } from '@/componentes/portal/Pagina';
import { LineasEsqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { MODO_OCULTAR_TECLADO } from '@/componentes/ui/teclado';
import { useAdjuntos } from '@/consultas/useAdjuntos';
import { useContextoCurso } from '@/datos/alumno/ContextoCurso';
import { estaRespondida, rotuloTipo, useEvaluacion, type Pregunta, type Quiz, type Respuesta } from '@/datos/alumno/evaluacion';
import { rutaItem } from '@/datos/alumno/rutas';
import { FUENTE, useTema } from '@/tema/tema';
import { CabeceraAlumno } from '@/componentes/alumno/CabeceraAlumno';

const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** La navegación que se frenó al intentar salir; se retoma tras enviar. */
type Accion = { type: string; payload?: object; source?: string; target?: string };

/** Rendir una evaluación (`QuizPage`). */
export default function Rendir() {
  const { c } = useTema();
  const { actividadId } = useLocalSearchParams<{ actividadId: string }>();
  const { asignacionId, curso } = useContextoCurso();
  const navegacion = useNavigation();
  const { quiz, fase, respuestas, restante, entrega, resumenIntento, intentosUsados, responder, abrir, enviar, cargando, error, recargar } =
    useEvaluacion(actividadId);
  const [indice, setIndice] = useState(0);
  const [salida, setSalida] = useState<Accion | null>(null);
  const [permitirSalidaSinEnviar, setPermitirSalidaSinEnviar] = useState(false);
  const [falloAlSalir, setFalloAlSalir] = useState(false);
  const accionReanudada = useRef<Accion | null>(null);

  const alTemario = () => router.replace(rutaItem(asignacionId, 'evaluacion', actividadId));

  /* El native-stack necesita conocer la protección antes de iniciar el pop.
     Un beforeRemove suelto deja que iOS retire la vista nativa y provoca que
     su estado y el de JS diverjan al usar el gesto de volver. */
  const rindiendo = fase === 'rindiendo';
  const enviando = enviar.enCurso;
  usePreventRemove(rindiendo && !permitirSalidaSinEnviar, ({ data }) => {
    setSalida((actual) => actual ?? (data.action as Accion));
  });

  /* El envío termina de actualizar la fase antes de repetir la navegación.
     Así el mismo bloqueo no vuelve a interceptar la acción confirmada. */
  useEffect(() => {
    if (!salida || (fase !== 'enviada' && !permitirSalidaSinEnviar) || accionReanudada.current === salida) return;
    accionReanudada.current = salida;
    navegacion.dispatch(salida as never);
  }, [fase, navegacion, permitirSalidaSinEnviar, salida]);

  const salirYEnviar = async () => {
    setFalloAlSalir(false);
    const enviado = await enviar.ejecutar();
    if (!enviado) {
      setFalloAlSalir(true);
      return;
    }
    /* `fase` pasa a «enviada» y el efecto retoma la acción bloqueada. */
  };

  const respondidas = quiz ? quiz.preguntas.filter((p) => estaRespondida(p, respuestas)).length : 0;

  return (
    <Pagina migas={{ grupos: ['Mis cursos'], actual: curso.titulo || 'Evaluación' }} cabecera={<CabeceraAlumno atras progreso={curso.progreso} />} fondo={c.surface} atras bordeInferior={!rindiendo} desplazable={!rindiendo} contenido={{ paddingTop: 0 }}>
      {cargando && !quiz ? (
        <View style={{ padding: 24 }}>
          <ZonaEsqueleto que="la evaluación">
            <LineasEsqueleto lineas={6} />
          </ZonaEsqueleto>
        </View>
      ) : error || !quiz ? (
        <View style={{ padding: 24, gap: 12 }}>
          <EstadoCarga cargando={false} error={error} recargar={recargar} que="la evaluación" />
          {!error && <Texto tono="variante">Esta evaluación todavía no tiene preguntas publicadas.</Texto>}
        </View>
      ) : fase === 'enviada' ? (
        <ResultadoEvaluacion
          nota={entrega?.nota ?? undefined}
          respondidas={resumenIntento?.respondidas ?? respondidas}
          total={quiz.preguntas.length}
          duracionSegundos={resumenIntento?.duracionSegundos ?? undefined}
          alReintentar={quiz.intentosMax > 1 && intentosUsados < quiz.intentosMax ? () => void abrir.ejecutar() : undefined}
          alTeoria={alTemario}
        />
      ) : fase === 'cerrando' ? (
        <Cerrando />
      ) : fase === 'antes' ? (
        <Portada quiz={quiz} enCurso={abrir.enCurso} error={abrir.error ? 'No se pudo abrir la evaluación.' : null} alEmpezar={() => void abrir.ejecutar()} alVolver={alTemario} />
      ) : (
        <Rindiendo
          quiz={quiz}
          indice={indice}
          respuestas={respuestas}
          restante={restante}
          enviando={enviando}
          alIr={setIndice}
          alResponder={responder}
          alTerminar={() => void enviar.ejecutar()}
        />
      )}

      {quiz && (
        <ModalSalir
          abierto={salida !== null && fase !== 'enviada' && !permitirSalidaSinEnviar}
          respondidas={respondidas}
          total={quiz.preguntas.length}
          intentosRestantes={Math.max(0, quiz.intentosMax - intentosUsados)}
          enviando={enviando}
          fallo={falloAlSalir}
          alQuedarse={() => {
            setFalloAlSalir(false);
            setSalida(null);
            setPermitirSalidaSinEnviar(false);
          }}
          alSalir={() => void salirYEnviar()}
          alSalirSinEnviar={() => {
            setFalloAlSalir(false);
            setPermitirSalidaSinEnviar(true);
          }}
        />
      )}
    </Pagina>
  );
}

function Cerrando() {
  const { c } = useTema();
  return (
    <View style={{ alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingVertical: 64 }}>
      <ActivityIndicator color={c.onSurfaceVariant} />
      <Texto tono="variante" style={{ textAlign: 'center', fontFamily: FUENTE.media }}>
        Saliste de esta evaluación antes de terminarla. Se está enviando con lo que habías respondido…
      </Texto>
    </View>
  );
}

/* ── Antes de empezar ─────────────────────────────────────────────── */

function Portada({
  quiz,
  enCurso,
  error,
  alEmpezar,
  alVolver,
}: {
  quiz: Quiz;
  enCurso: boolean;
  error: string | null;
  alEmpezar: () => void;
  alVolver: () => void;
}) {
  const { c } = useTema();
  const minutos = quiz.limiteSegundos ? Math.round(quiz.limiteSegundos / 60) : null;
  const datos: [string, string][] = [
    ['Preguntas', `${quiz.preguntas.length}`],
    ['Puntaje total', `${quiz.puntajeTotal} puntos`],
    ['Tiempo', minutos ? `${minutos} minutos` : 'Sin límite'],
    ['Intentos', quiz.intentosMax === 1 ? 'Uno solo' : `${quiz.intentosMax}`],
  ];

  return (
    <View style={estilos.portada}>
      <View style={{ gap: 8 }}>
        <View style={[estilos.chip, { backgroundColor: c.surfaceContainer }]}>
          <Texto style={[estilos.textoChip, { color: c.onSurfaceVariant }]}>EVALUACIÓN</Texto>
        </View>
        <Texto accessibilityRole="header" style={{ fontFamily: FUENTE.negrita, fontSize: 24, lineHeight: 32 }}>
          {quiz.titulo}
        </Texto>
      </View>
      <View style={[estilos.datos, { borderColor: c.outlineVariant }]}>
        {datos.map(([rotulo, valor], i) => (
          <View key={rotulo} style={[estilos.dato, i > 0 && { borderTopWidth: 1, borderTopColor: c.outlineVariant }]}>
            <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13 }}>
              {rotulo}
            </Texto>
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13 }}>{valor}</Texto>
          </View>
        ))}
      </View>
      <Texto tono="variante" style={{ lineHeight: 24 }}>
        {minutos
          ? `Cuando estés listo, empieza la evaluación. Tendrás ${minutos} minutos para responder todas las preguntas.`
          : 'Cuando estés listo, empieza la evaluación y responde todas las preguntas con calma.'}
      </Texto>
      <View style={[estilos.nota, { backgroundColor: c.surfaceContainerLow }]}>
        <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 }}>
          Una vez que empieces, si sales de la evaluación —con «atrás» o cerrando la app— se enviará con lo que hayas respondido hasta ese
          momento y contará como un intento.
        </Texto>
      </View>
      {error && (
        <View style={[estilos.nota, { backgroundColor: c.errorContainer }]}>
          <Texto style={{ fontFamily: FUENTE.media, color: c.onErrorContainer }}>{error}</Texto>
        </View>
      )}
      <View style={estilos.botones}>
        <Pressable
          accessibilityRole="button"
          disabled={enCurso}
          onPress={alEmpezar}
          style={({ pressed }) => [estilos.primario, { backgroundColor: pressed ? c.actionActive : c.action, opacity: enCurso ? 0.5 : 1 }]}
        >
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: c.onAction }}>{enCurso ? 'Abriendo…' : 'Empezar evaluación'}</Texto>
          <ArrowRight size={16} strokeWidth={1.5} color={c.onAction} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={alVolver}
          style={({ pressed }) => [estilos.secundario, { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface }]}
        >
          <Texto style={{ fontFamily: FUENTE.media, fontSize: 14 }}>Volver al temario</Texto>
        </Pressable>
      </View>
    </View>
  );
}

/* ── Rindiendo ───────────────────────────────────────────────────── */

function Rindiendo({
  quiz,
  indice,
  respuestas,
  restante,
  enviando,
  alIr,
  alResponder,
  alTerminar,
}: {
  quiz: Quiz;
  indice: number;
  respuestas: Record<string, Respuesta>;
  restante: number | null;
  enviando: boolean;
  alIr: (i: number) => void;
  alResponder: (preguntaId: string, respuesta: Respuesta) => void;
  alTerminar: () => void;
}) {
  const { c } = useTema();
  const margenes = useSafeAreaInsets();
  const [mapa, setMapa] = useState(false);
  const pregunta = quiz.preguntas[indice];
  const esUltima = indice === quiz.preguntas.length - 1;
  const sinTiempo = restante !== null && restante <= 0;
  const respondidas = quiz.preguntas.filter((p) => estaRespondida(p, respuestas)).length;
  const avance = Math.round((respondidas / quiz.preguntas.length) * 100);

  /* Sin tiempo se cierra solo. */
  useEffect(() => {
    if (sinTiempo && !enviando) alTerminar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sinTiempo]);

  if (!pregunta) return null;
  const apremia = restante !== null && restante <= 60;

  return (
    <KeyboardAvoidingView behavior="padding" automaticOffset style={{ flex: 1 }}>
      {/* Franja de control: tiempo, pregunta actual y el mapa. */}
      <View style={[estilos.franja, { borderBottomColor: c.outlineVariant, backgroundColor: apremia ? c.errorContainer : c.surface }]}>
        {restante !== null && (
          <View style={estilos.reloj}>
            <Timer size={16} strokeWidth={1.75} color={apremia ? c.error : c.onSurfaceVariant} />
            <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 18, color: apremia ? c.error : c.onSurface }}>
              {String(Math.floor(restante / 60)).padStart(2, '0')}:{String(restante % 60).padStart(2, '0')}
            </Texto>
          </View>
        )}
        <Texto style={{ flex: 1 }}>
          <Texto style={{ fontFamily: FUENTE.seminegrita }}>Pregunta {indice + 1} </Texto>
          <Texto tono="variante">de {quiz.preguntas.length} · {avance}%</Texto>
        </Texto>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mapa de preguntas"
          onPress={() => setMapa(true)}
          style={({ pressed }) => [estilos.botonMapa, { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface }]}
        >
          <Grid2x2 size={16} strokeWidth={1.75} color={c.onSurface} />
        </Pressable>
      </View>
      <View style={{ height: 3, backgroundColor: c.surfaceContainer }}>
        <View style={{ height: 3, width: `${avance}%`, backgroundColor: c.primary }} />
      </View>

      <KeyboardAwareScrollView style={{ flex: 1 }} bottomOffset={16} keyboardDismissMode={MODO_OCULTAR_TECLADO} keyboardShouldPersistTaps="handled">
        <View style={estilos.pregunta}>
          <View style={estilos.chips}>
            <View style={[estilos.chipPregunta, { backgroundColor: c.surfaceContainer }]}>
              <CircleDot size={14} strokeWidth={1.5} color={c.onSurface} />
              <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12 }}>{rotuloTipo(pregunta)}</Texto>
            </View>
            <View style={[estilos.chipPregunta, { borderWidth: 1, borderColor: c.outlineVariant }]}>
              <Texto tono="variante" style={{ fontFamily: FUENTE.seminegrita, fontSize: 12 }}>
                {pregunta.puntaje} {pregunta.puntaje === 1 ? 'punto' : 'puntos'}
              </Texto>
            </View>
          </View>
          <Texto accessibilityRole="header" style={{ fontFamily: FUENTE.negrita, fontSize: 22, lineHeight: 30 }}>
            {pregunta.enunciado}
          </Texto>
          {pregunta.ayuda && <Texto style={{ fontSize: 15, lineHeight: 26 }}>{pregunta.ayuda}</Texto>}
          {pregunta.archivos.map((a) => (
            <ArchivoBloque key={a.id} archivoId={a.id} nombre={a.nombre} peso={`${Math.max(1, Math.round(a.bytes / 1024))} KB`} />
          ))}

          {sinTiempo ? (
            <View style={[estilos.nota, { backgroundColor: c.errorContainer }]}>
              <Texto style={{ fontFamily: FUENTE.media, color: c.onErrorContainer }}>Se terminó el tiempo. Se están enviando tus respuestas.</Texto>
            </View>
          ) : pregunta.tipo === 'opcion' ? (
            <ListaOpciones pregunta={pregunta} respuesta={respuestas[pregunta.id]} alResponder={(r) => alResponder(pregunta.id, r)} />
          ) : pregunta.tipo === 'texto' ? (
            <TextInput
              value={respuestas[pregunta.id]?.tipo === 'texto' ? (respuestas[pregunta.id] as { texto: string }).texto : ''}
              onChangeText={(texto) => alResponder(pregunta.id, { tipo: 'texto', texto })}
              multiline
              placeholder="Escribí tu respuesta…"
              placeholderTextColor={c.onSurfaceVariant}
              style={[estilos.area, { borderColor: c.outlineVariant, color: c.onSurface }]}
            />
          ) : (
            <CampoArchivos key={pregunta.id} respuesta={respuestas[pregunta.id]} alResponder={(r) => alResponder(pregunta.id, r)} />
          )}
        </View>
      </KeyboardAwareScrollView>

      <View style={[estilos.pie, { borderTopColor: c.outlineVariant, backgroundColor: c.surface, paddingBottom: 12 + margenes.bottom }]}>
        <Pressable
          accessibilityRole="button"
          disabled={indice === 0}
          onPress={() => alIr(indice - 1)}
          style={({ pressed }) => [estilos.secundario, { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface, opacity: indice === 0 ? 0.4 : 1 }]}
        >
          <Texto style={{ fontFamily: FUENTE.media }}>Atrás</Texto>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={enviando || (!estaRespondida(pregunta, respuestas) && !esUltima)}
          onPress={() => (esUltima ? alTerminar() : alIr(indice + 1))}
          style={({ pressed }) => [
            estilos.primario,
            { flex: 1, backgroundColor: pressed ? c.actionActive : c.action, opacity: enviando || (!estaRespondida(pregunta, respuestas) && !esUltima) ? 0.5 : 1 },
          ]}
        >
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: c.onAction }}>
            {enviando ? 'Enviando…' : esUltima ? 'Terminar evaluación' : 'Siguiente pregunta'}
          </Texto>
          <ArrowRight size={16} strokeWidth={1.5} color={c.onAction} />
        </Pressable>
      </View>

      <Hoja visible={mapa} alCerrar={() => setMapa(false)} titulo="Mapa de preguntas">
        <View style={estilos.casillas}>
          {quiz.preguntas.map((p, i) => {
            const estado = i === indice ? 'actual' : estaRespondida(p, respuestas) ? 'respondida' : 'pendiente';
            return (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`Ir a la pregunta ${i + 1}`}
                onPress={() => {
                  alIr(i);
                  setMapa(false);
                }}
                style={[
                  estilos.casilla,
                  estado === 'actual'
                    ? { borderColor: c.action, backgroundColor: c.action }
                    : estado === 'respondida'
                      ? { borderColor: c.outline, backgroundColor: c.surfaceContainer }
                      : { borderColor: c.outlineVariant, backgroundColor: c.surface },
                ]}
              >
                <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 12, color: estado === 'actual' ? c.onAction : estado === 'respondida' ? c.onSurface : c.onSurfaceVariant }}>
                  {i + 1}
                </Texto>
              </Pressable>
            );
          })}
        </View>
        <View style={estilos.leyenda}>
          {[
            [c.onSurfaceVariant, 'Respondida'],
            [c.outlineVariant, 'Sin responder'],
            [c.action, 'Actual'],
          ].map(([color, texto]) => (
            <View key={texto} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
              <Texto variante="detalle" tono="variante">
                {texto}
              </Texto>
            </View>
          ))}
        </View>
        <View style={[estilos.ayuda, { borderColor: c.outlineVariant, backgroundColor: c.primaryContainer }]}>
          <BookOpen size={18} strokeWidth={1.75} color={c.primary} />
          <View style={{ flex: 1, gap: 4 }}>
            <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 12, color: c.primary }}>AYUDA</Texto>
            <Texto style={{ fontSize: 12, lineHeight: 19 }}>Equivocarse es parte de aprender. Algunas preguntas admiten más de una respuesta correcta.</Texto>
          </View>
        </View>
      </Hoja>
    </KeyboardAvoidingView>
  );
}

function ListaOpciones({ pregunta, respuesta, alResponder }: { pregunta: Pregunta; respuesta?: Respuesta; alResponder: (r: Respuesta) => void }) {
  const { c } = useTema();
  const elegidas = respuesta?.tipo === 'opcion' ? respuesta.elegidas : [];
  const alternar = (id: string) => {
    if (!pregunta.multiple) return alResponder({ tipo: 'opcion', elegidas: [id] });
    alResponder({ tipo: 'opcion', elegidas: elegidas.includes(id) ? elegidas.filter((e) => e !== id) : [...elegidas, id] });
  };
  return (
    <View style={{ gap: 12 }}>
      {(pregunta.opciones ?? []).map((o, i) => {
        const marcada = elegidas.includes(o.id);
        return (
          <Pressable
            key={o.id}
            accessibilityRole={pregunta.multiple ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: marcada }}
            onPress={() => alternar(o.id)}
            style={[
              estilos.opcion,
              marcada ? { borderColor: c.primary, backgroundColor: c.primaryContainer } : { borderColor: c.surfaceContainer, backgroundColor: c.surface },
            ]}
          >
            <View style={[estilos.letra, { backgroundColor: marcada ? c.action : c.surfaceContainer }]}>
              {marcada && pregunta.multiple ? (
                <Check size={14} strokeWidth={3} color={c.onAction} />
              ) : (
                <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 12, color: marcada ? c.onAction : c.onSurface }}>{LETRAS[i] ?? i + 1}</Texto>
              )}
            </View>
            <Texto style={{ flex: 1, fontFamily: FUENTE.media, fontSize: 14, lineHeight: 20 }}>{o.texto}</Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Pregunta que se responde adjuntando: lo subido queda como identificadores. */
function CampoArchivos({ respuesta, alResponder }: { respuesta?: Respuesta; alResponder: (r: Respuesta) => void }) {
  const { c } = useTema();
  const subida = useAdjuntos('entregas');
  const listos = subida.idsListos.join(',');
  useEffect(() => {
    if (!subida.adjuntos.length) return;
    alResponder({ tipo: 'archivo', archivoIds: subida.idsListos, nombres: subida.adjuntos.filter((a) => a.archivoId).map((a) => a.nombre) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listos]);
  const guardados = respuesta?.tipo === 'archivo' ? respuesta.nombres : [];

  return (
    <View style={{ gap: 12 }}>
      <Pressable
        accessibilityRole="button"
        onPress={() => void subida.elegirDocumentos()}
        style={({ pressed }) => [
          estilos.zona,
          pressed ? { borderColor: c.primary, backgroundColor: c.primaryContainer } : { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow },
        ]}
      >
        <Upload size={24} strokeWidth={1.75} color={c.onSurfaceVariant} />
        <Texto tono="variante" style={{ fontSize: 16, textAlign: 'center' }}>
          Tocá para elegir un archivo
        </Texto>
      </Pressable>
      {(subida.adjuntos.length > 0
        ? subida.adjuntos.map((a) => ({ clave: a.id, nombre: a.nombre, detalle: a.error ?? (a.archivoId ? a.peso : 'Subiendo…'), error: !!a.error, listo: !!a.archivoId, quitar: () => subida.quitar(a.id) }))
        : guardados.map((nombre) => ({ clave: nombre, nombre, detalle: '', error: false, listo: true, quitar: undefined }))
      ).map((fila) => (
        <View key={fila.clave} style={[estilos.adjunto, { borderColor: fila.error ? c.error : c.outlineVariant, backgroundColor: c.surface }]}>
          <FileText size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Texto numberOfLines={1} style={{ fontFamily: FUENTE.media, fontSize: 13 }}>
              {fila.nombre}
            </Texto>
            {fila.detalle ? (
              <Texto variante="detalle" style={{ color: fila.error ? c.error : c.onSurfaceVariant }}>
                {fila.detalle}
              </Texto>
            ) : null}
          </View>
          {fila.quitar ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${fila.nombre}`} hitSlop={8} onPress={fila.quitar}>
              <X size={14} strokeWidth={2} color={c.onSurfaceVariant} />
            </Pressable>
          ) : (
            fila.listo && <Check size={14} strokeWidth={2.5} color={c.success} />
          )}
        </View>
      ))}
    </View>
  );
}

/** «¿Salir de la evaluación?» (`ModalSalirEvaluacion`). */
function ModalSalir({
  abierto,
  respondidas,
  total,
  intentosRestantes,
  enviando,
  fallo,
  alQuedarse,
  alSalir,
  alSalirSinEnviar,
}: {
  abierto: boolean;
  respondidas: number;
  total: number;
  intentosRestantes: number;
  enviando: boolean;
  fallo: boolean;
  alQuedarse: () => void;
  alSalir: () => void;
  alSalirSinEnviar: () => void;
}) {
  const { c } = useTema();
  const sinResponder = total - respondidas;
  return (
    <Modal visible={abierto} transparent animationType="fade" onRequestClose={() => { if (!enviando) alQuedarse(); }} statusBarTranslucent>
      <View style={estilos.fondoModal}>
        <View accessibilityRole="alert" style={[estilos.modal, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TriangleAlert size={18} strokeWidth={2} color={c.onSurfaceVariant} />
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 18 }}>¿Salir de la evaluación?</Texto>
          </View>
          <Texto tono="variante" style={{ lineHeight: 22 }}>
            Si sales ahora, la evaluación se enviará con lo que respondiste hasta este momento:{' '}
            <Texto style={{ fontFamily: FUENTE.seminegrita }}>
              {respondidas} de {total} {total === 1 ? 'pregunta' : 'preguntas'}
            </Texto>
            .{' '}
            {sinResponder > 0 &&
              `${sinResponder === 1 ? 'La que queda sin responder se envía' : `Las ${sinResponder} que quedan sin responder se envían`} en blanco. `}
            Contará como realizada y no podrás volver a este intento.
          </Texto>
          <Texto tono="variante" style={{ lineHeight: 22 }}>
            {intentosRestantes > 0
              ? `Te ${intentosRestantes === 1 ? 'queda 1 intento' : `quedan ${intentosRestantes} intentos`} para volver a rendirla desde cero.`
              : 'No te quedan más intentos para esta evaluación.'}
          </Texto>
          {fallo && (
            <View style={[estilos.nota, { backgroundColor: c.errorContainer }]}>
              <Texto style={{ fontFamily: FUENTE.media, fontSize: 13, color: c.onErrorContainer }}>
                No se pudo enviar la evaluación. Revisa tu conexión e inténtalo de nuevo. Si sales igual, se enviará con lo que quedó guardado la próxima vez que la abras.
              </Texto>
            </View>
          )}
          <View style={{ gap: 8 }}>
            <Pressable accessibilityRole="button" disabled={enviando} onPress={alQuedarse} style={({ pressed }) => [estilos.primario, { backgroundColor: pressed ? c.actionActive : c.action }]}>
              <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: c.onAction }}>Seguir respondiendo</Texto>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={enviando}
              onPress={alSalir}
              style={({ pressed }) => [estilos.secundario, { borderColor: c.error, backgroundColor: pressed ? c.errorContainer : c.surface }]}
            >
              <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: c.error }}>
                {enviando ? 'Enviando…' : fallo ? 'Reintentar el envío' : 'Salir y enviar'}
              </Texto>
            </Pressable>
            {fallo && (
              <Pressable accessibilityRole="button" disabled={enviando} onPress={alSalirSinEnviar} style={({ pressed }) => [estilos.secundario, { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface }]}>
                <Texto style={{ fontFamily: FUENTE.media, fontSize: 14 }}>Salir igual</Texto>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  portada: { paddingHorizontal: 24, paddingVertical: 32, gap: 24 },
  chip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  textoChip: { fontFamily: FUENTE.negrita, fontSize: 10, letterSpacing: 1 },
  datos: { borderWidth: 1, borderRadius: 16 },
  dato: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  nota: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12 },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  primario: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20, borderRadius: 12 },
  secundario: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 12, borderWidth: 1 },
  franja: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1 },
  reloj: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  botonMapa: { width: 38, height: 38, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pregunta: { paddingHorizontal: 24, paddingVertical: 24, gap: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipPregunta: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  opcion: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12 },
  letra: { width: 28, height: 28, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  area: { minHeight: 160, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontFamily: FUENTE.normal, fontSize: 14, lineHeight: 24, textAlignVertical: 'top' },
  zona: { alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 2, borderStyle: 'dashed', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 32 },
  adjunto: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  pie: { flexDirection: 'row', gap: 12, borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12 },
  casillas: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  casilla: { width: '18%', height: 40, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 12 },
  ayuda: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 8, padding: 14, marginTop: 16, marginBottom: 8 },
  fondoModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  modal: { width: '100%', maxWidth: 460, borderWidth: 1, borderRadius: 16, padding: 24, gap: 16 },
});
