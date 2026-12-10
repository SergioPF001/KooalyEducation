import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Circle, CircleCheck, CircleX } from 'lucide-react-native';
import type { IntentoRevision } from '@contrato';
import { ClaseNoEncontrada } from '@/componentes/docente/MarcoClase';
import {
  CabeceraRevision,
  CampoComentario,
  CampoNota,
  FalloNota,
  PanelCalificacion,
  PieRevision,
  QuienEntrego,
  SelectorAlumno,
  SinAlumnos,
  SinEntrega,
} from '@/componentes/docente/Revision';
import { FichaArchivo } from '@/componentes/portal/Archivos';
import { Boton } from '@/componentes/portal/Botones';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Pagina } from '@/componentes/portal/Pagina';
import { Texto } from '@/componentes/ui/Texto';
import { useClase } from '@/datos/docente/ContextoClase';
import { NOTA_MAXIMA, useIntentoDe, useRevision } from '@/datos/docente/revision';
import { FUENTE, useTema } from '@/tema/tema';

type PreguntaRevisada = IntentoRevision['preguntas'][number];

/** Puntos para leer: sin los restos de sumar decimales. */
const pts = (n: number) => String(Number(n.toFixed(2)));

/**
 * Corrección de una evaluación, alumno por alumno (`EvaluacionRevisionPage`).
 * Las de alternativas ya llegan corregidas; las de escribir y adjuntar las
 * evalúa el docente. Mientras el campo de la nota está vacío muestra,
 * difuminados, los puntos que el alumno ya sacó con las de marcar.
 */
export default function RevisionEvaluacion() {
  const { actividadId } = useLocalSearchParams<{ actividadId: string }>();
  const { c, oscuro } = useTema();
  const { asignacionId, titulo: tituloClase, noExiste } = useClase();
  const { actividad, consigna, alumnos, alumno, indice, calificados, elegir, irA, calificar, cargando, error, recargar } =
    useRevision(asignacionId, actividadId);

  /** El intento que se está mirando, por alumno; sin elegir, el último. */
  const [intentoElegido, setIntentoElegido] = useState<Record<string, number>>({});
  const { intento, cargando: cargandoIntento } = useIntentoDe(
    actividadId,
    alumno?.alumnoId ?? null,
    intentoElegido[alumno?.alumnoId ?? ''],
  );
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [comentarios, setComentarios] = useState<Record<string, string>>({});

  if (noExiste) return <ClaseNoEncontrada />;

  const alumnoId = alumno?.alumnoId ?? '';
  /* Lo seguro sale del último intento, que es el que cuenta para la nota. */
  const asegurado = intento?.intentos.at(-1)?.puntaje ?? alumno?.puntajeIntento ?? null;
  const escrita = notas[alumnoId];
  const guardada = alumno?.nota;
  const nota = escrita ?? (guardada === null || guardada === undefined ? '' : String(guardada));
  const comentario = comentarios[alumnoId] ?? '';

  const escribirNota = (valor: string) => {
    if (!alumno) return;
    if (valor === '') {
      setNotas((prev) => ({ ...prev, [alumno.alumnoId]: '' }));
      return;
    }
    const n = Number(valor);
    if (!Number.isInteger(n) || n < 0 || n > NOTA_MAXIMA) return;
    setNotas((prev) => ({ ...prev, [alumno.alumnoId]: String(n) }));
  };

  const guardar = async () => {
    if (!alumno?.entregaId) return;
    const listo = await calificar.ejecutar({
      entregaId: alumno.entregaId,
      nota: Number(nota),
      ...(comentario.trim() ? { retroalimentacion: comentario.trim() } : {}),
    });
    if (listo) irA(1);
  };

  const primeraCarga = cargando && alumnos.length === 0;

  return (
    <Pagina
      migas={{ grupos: [tituloClase || 'Clase'], actual: 'Calificar' }}
      atras
      alRecargar={recargar}
      contenido={estilos.contenido}
      pie={alumno ? <PieRevision indice={indice} total={alumnos.length} alAnterior={() => irA(-1)} alSiguiente={() => irA(1)} /> : undefined}
      bordeInferior={!alumno}
    >
      <CabeceraRevision
        titulo={actividad?.titulo ?? 'Revisión de la evaluación'}
        subtitulo={`Evaluación${consigna ? ` · ${consigna}` : ''}`}
        calificados={calificados}
        total={alumnos.length}
      />

      <EstadoCarga cargando={cargando && !primeraCarga} error={error} recargar={recargar} que="las entregas" />

      {!alumno ? (
        <SinAlumnos cargando={primeraCarga} />
      ) : (
        <>
          <SelectorAlumno
            alumnos={alumnos}
            alumno={alumno}
            alElegir={elegir}
            alAnterior={() => irA(-1)}
            alSiguiente={() => irA(1)}
            hayAnterior={indice > 0}
            haySiguiente={indice < alumnos.length - 1}
          />

          {/* Lo que respondió el alumno. */}
          <View style={[estilos.respuestas, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>
            {!alumno.entrego ? (
              <SinEntrega texto={`${alumno.nombre} todavía no rindió esta evaluación.`} />
            ) : cargandoIntento && !intento ? (
              <Texto tono="variante" style={estilos.aviso}>
                Cargando las respuestas…
              </Texto>
            ) : !intento ? (
              <Texto tono="variante" style={estilos.aviso}>
                No hay un intento enviado para este alumno.
              </Texto>
            ) : (
              <View style={estilos.articulo}>
                <QuienEntrego
                  alumno={alumno}
                  detalle={`${alumno.entregadoEl}${intento.intentos.length > 1 ? ` · ${intento.intentos.length} intentos` : ''}`}
                />
                {intento.intentos.length > 1 && (
                  <PestanasIntentos
                    intentos={intento.intentos}
                    actual={intento.numero}
                    alElegir={(numero) => setIntentoElegido((prev) => ({ ...prev, [alumno.alumnoId]: numero }))}
                  />
                )}
                {intento.preguntas.map((pregunta, i) => (
                  <RespuestaPregunta key={pregunta.id} pregunta={pregunta} numero={i + 1} />
                ))}
              </View>
            )}
          </View>

          <PanelCalificacion titulo="Calificación de la evaluación" estado={alumno.estado}>
            <CampoNota
              etiqueta="Nota de la evaluación"
              valor={alumno.entrego ? nota : ''}
              alCambiar={escribirNota}
              deshabilitado={!alumno.entrego}
              sugerencia={alumno.entrego && asegurado !== null && asegurado > 0 ? pts(asegurado) : undefined}
            />
            <CampoComentario
              valor={comentario}
              alCambiar={(texto) => setComentarios((prev) => ({ ...prev, [alumno.alumnoId]: texto }))}
              deshabilitado={!alumno.entrego}
            />
            {calificar.error && <FalloNota />}
            <Boton
              rotulo={calificar.enCurso ? 'Guardando…' : 'Guardar calificación'}
              cargando={calificar.enCurso}
              disabled={!alumno.entrego || nota === ''}
              onPress={() => void guardar()}
            />
          </PanelCalificacion>
        </>
      )}
    </Pagina>
  );
}

/**
 * Una pregunta con lo que contestó el alumno. Las de alternativas se corrigen
 * solas —verde la correcta, rojo la elegida si erró—; las otras quedan a la
 * vista para ponerles los puntos.
 */
function RespuestaPregunta({ pregunta, numero }: { pregunta: PreguntaRevisada; numero: number }) {
  const { c } = useTema();
  const auto = pregunta.tipo === 'opcion';
  const acerto = auto && (pregunta.obtenido ?? 0) > 0;
  const tono = !auto
    ? { fondo: c.surfaceContainer, texto: c.onSurfaceVariant }
    : acerto
      ? { fondo: c.successContainer, texto: c.onSuccessContainer }
      : { fondo: c.errorContainer, texto: c.onErrorContainer };

  return (
    <View style={[estilos.pregunta, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <View style={estilos.cabeceraPregunta}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto tono="variante" style={estilos.rotulo}>
            PREGUNTA {numero}
          </Texto>
          <Texto style={{ fontFamily: FUENTE.negrita, lineHeight: 24 }}>{pregunta.enunciado}</Texto>
          {pregunta.ayuda && (
            <Texto tono="variante" style={{ marginTop: 4, fontSize: 13, lineHeight: 20 }}>
              {pregunta.ayuda}
            </Texto>
          )}
        </View>
        <View style={[estilos.puntaje, { backgroundColor: tono.fondo }]}>
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 14, color: tono.texto }}>
            {!auto ? `A mano · ${pregunta.puntaje} pts` : `${pregunta.obtenido ?? 0} / ${pregunta.puntaje} pts`}
          </Texto>
        </View>
      </View>

      {auto &&
        pregunta.opciones.map((opcion) => (
          <View
            key={opcion.id}
            style={[
              estilos.opcion,
              opcion.esCorrecta
                ? { borderColor: c.success, backgroundColor: c.successContainer }
                : opcion.marcada
                  ? { borderColor: c.error, backgroundColor: c.errorContainer }
                  : { borderColor: c.outlineVariant, backgroundColor: c.surface },
            ]}
          >
            {opcion.esCorrecta ? (
              <CircleCheck size={16} strokeWidth={2} color={c.success} />
            ) : opcion.marcada ? (
              <CircleX size={16} strokeWidth={2} color={c.error} />
            ) : (
              <Circle size={16} strokeWidth={2} color={c.onSurfaceVariant} />
            )}
            <Texto style={{ flex: 1, fontFamily: FUENTE.media }}>{opcion.texto}</Texto>
            {opcion.marcada && (
              <Texto tono="variante" style={{ fontFamily: FUENTE.negrita, fontSize: 12 }}>
                Su respuesta
              </Texto>
            )}
          </View>
        ))}

      {pregunta.tipo === 'texto' &&
        (pregunta.texto ? (
          <View style={[estilos.texto, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
            <Texto style={{ lineHeight: 24 }}>{pregunta.texto}</Texto>
          </View>
        ) : (
          <View style={[estilos.texto, estilos.vacio, { borderColor: c.outlineVariant }]}>
            <Texto tono="variante" style={{ fontStyle: 'italic', lineHeight: 24 }}>
              La dejó en blanco.
            </Texto>
          </View>
        ))}

      {pregunta.tipo === 'archivo' &&
        (pregunta.archivos.length > 0 ? (
          pregunta.archivos.map((archivo) => (
            <FichaArchivo key={archivo.id} archivo={{ id: archivo.id, nombre: archivo.nombre, bytes: archivo.bytes }} tarjeta={false} />
          ))
        ) : (
          <View style={[estilos.texto, estilos.vacio, { borderColor: c.outlineVariant }]}>
            <Texto tono="variante" style={{ fontStyle: 'italic', lineHeight: 24 }}>
              No adjuntó ningún archivo.
            </Texto>
          </View>
        ))}
    </View>
  );
}

/** Los intentos enviados, uno por pestaña, con cuándo se envió cada uno. */
function PestanasIntentos({
  intentos,
  actual,
  alElegir,
}: {
  intentos: IntentoRevision['intentos'];
  actual: number;
  alElegir: (numero: number) => void;
}) {
  const { c } = useTema();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.pestanas}>
      {intentos.map((i) => {
        const elegido = i.numero === actual;
        const hora = new Date(i.enviadoEn).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        return (
          <Pressable
            key={i.numero}
            accessibilityRole="tab"
            accessibilityState={{ selected: elegido }}
            onPress={() => alElegir(i.numero)}
            style={({ pressed }) => [
              estilos.pestana,
              elegido
                ? { borderColor: c.primary, backgroundColor: c.primaryContainer }
                : { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface },
            ]}
          >
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 20, color: elegido ? c.primary : c.onSurface }}>
              Intento {i.numero}
            </Texto>
            <Texto style={{ fontFamily: FUENTE.media, fontSize: 11, lineHeight: 16, color: elegido ? c.primary : c.onSurfaceVariant }}>
              {hora}
            </Texto>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenido: { paddingTop: 16, gap: 16 },
  respuestas: { borderRadius: 20, overflow: 'hidden' },
  articulo: { padding: 20, gap: 16 },
  aviso: { paddingHorizontal: 20, paddingVertical: 24, fontFamily: FUENTE.media },
  pregunta: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  cabeceraPregunta: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  rotulo: { fontFamily: FUENTE.seminegrita, fontSize: 12, letterSpacing: 0.6 },
  puntaje: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  texto: { borderWidth: 1, borderRadius: 10, padding: 12 },
  vacio: { borderStyle: 'dashed' },
  pestanas: { gap: 8 },
  pestana: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
});
