import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import {
  Circle,
  CircleCheck,
  ClipboardCheck,
  ListChecks,
  Megaphone,
  Presentation,
  SquarePen,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import { Texto } from '@/componentes/ui/Texto';
import type { GrupoTarea } from '@contrato';
import { api } from '@/api/endpoints';
import { useConsulta } from '@/consultas/useConsulta';
import type { MaterialNuevo } from '@/datos/docente/material/guardado';
import type {
  Actividad,
  ActividadTipo,
  ArchivoAdjunto,
  Bimestre,
  BloqueEditable,
  BloqueTexto,
  ContenidoTipo,
  CursoAnuncio,
  Opcion,
  Pregunta,
  PreguntaTipo,
} from '@/datos/docente/material/tipos';
import { conHuecosDeTexto, esGuardable, esImagen, etiquetaFecha } from '@/datos/docente/material/util';
import { useRotuloPeriodo } from '@/datos/periodos';
import { FUENTE, useTema } from '@/tema/tema';
import { CuerpoMaterial } from './cuerpos';
import { MarcoEditor } from './MarcoEditor';
import { EditorGrupos } from './EditorGrupos';
import {
  AvisoFallo,
  BotonFila,
  BotonPunteado,
  CabeceraLector,
  Campo,
  CampoMaterial,
  CamposArchivos,
  Casilla,
  SelectorFechaHora,
  SelectorTipo,
} from './piezas';

export type TipoNuevo = 'Clase' | 'Tarea calificada' | 'Tarea no calificada' | 'Evaluación' | 'Anuncio';

const OPCIONES_TIPO: { id: TipoNuevo; rotulo: string; Icono: LucideIcon }[] = [
  { id: 'Clase', rotulo: 'Clase', Icono: Presentation },
  { id: 'Tarea calificada', rotulo: 'Tarea calificada', Icono: ClipboardCheck },
  { id: 'Tarea no calificada', rotulo: 'Tarea no calificada', Icono: SquarePen },
  { id: 'Evaluación', rotulo: 'Evaluación', Icono: ListChecks },
  { id: 'Anuncio', rotulo: 'Anuncio', Icono: Megaphone },
];

/** Editando una actividad solo se ofrecen los tres tipos de actividad. */
const OPCIONES_ACTIVIDAD = OPCIONES_TIPO.filter((o) => o.id !== 'Clase' && o.id !== 'Anuncio');

const TIPO_DESDE_ACTIVIDAD: Record<ActividadTipo, TipoNuevo> = {
  calificada: 'Tarea calificada',
  'no-calificada': 'Tarea no calificada',
  evaluacion: 'Evaluación',
};

const TIPOS_PREGUNTA: { id: PreguntaTipo; rotulo: string }[] = [
  { id: 'marcar', rotulo: 'Marcar la correcta' },
  { id: 'escribir', rotulo: 'Escribir' },
  { id: 'adjuntar', rotulo: 'Adjuntar archivo' },
];

/** Lo más que puede valer una evaluación: la nota va sobre veinte. */
const PUNTAJE_TOPE = 20;
const ENUNCIADO_MAXIMO = 2000;

let siguiente = 0;
const idLocal = (prefijo: string) => `${prefijo}${Date.now()}-${++siguiente}`;
const opcionesIniciales = (): Opcion[] => [
  { id: idLocal('o'), texto: '' },
  { id: idLocal('o'), texto: '' },
];

/**
 * Alta y edición de material dentro de un bimestre (`FormularioMaterial` de
 * la web): el tipo se elige con las pastillas de arriba y cada uno abre los
 * campos que le tocan —la clase su cuerpo, las tareas requisitos e intentos
 * y la evaluación su cuestionario—.
 */
export function FormularioMaterial({
  bimestre,
  asignacionId,
  actividad,
  anuncio,
  tipoInicial = 'Clase',
  alEnviar,
  alCancelar,
  alEliminar,
  guardando,
  fallo,
}: {
  bimestre: Bimestre;
  asignacionId: string;
  actividad?: Actividad;
  anuncio?: CursoAnuncio;
  tipoInicial?: TipoNuevo;
  alEnviar: (resultado: MaterialNuevo) => void;
  alCancelar: () => void;
  alEliminar?: () => void;
  guardando: boolean;
  fallo: string | null;
}) {
  const { c } = useTema();
  const { singular } = useRotuloPeriodo();
  const editando = Boolean(actividad || anuncio);

  const [tipo, setTipo] = useState<TipoNuevo>(
    actividad ? TIPO_DESDE_ACTIVIDAD[actividad.tipo] : anuncio ? 'Anuncio' : tipoInicial,
  );
  const [titulo, setTitulo] = useState(actividad?.titulo ?? anuncio?.titulo ?? '');
  const [contenido, setContenido] = useState(
    actividad?.indicaciones ??
      anuncio?.mensaje ??
      anuncio?.cuerpo
        .filter((b): b is BloqueTexto => b.tipo === 'texto')
        .map((b) => b.texto)
        .join('\n\n') ??
      '',
  );
  const [archivos, setArchivos] = useState<ArchivoAdjunto[]>(
    actividad?.archivos ??
      anuncio?.archivos ??
      anuncio?.cuerpo.flatMap((b) =>
        b.tipo === 'archivo' || b.tipo === 'imagen' ? [{ id: b.clave, archivoId: b.archivoId, nombre: b.nombre, peso: b.peso }] : [],
      ) ??
      [],
  );
  const [publicado, setPublicado] = useState(actividad?.publicado ?? anuncio?.visible ?? tipoInicial === 'Anuncio');

  /* Clase: el cuerpo real de la lección nueva; nace con un renglón para escribir. */
  const [claseTipo, setClaseTipo] = useState<ContenidoTipo>('clase');
  const [claseBloques, setClaseBloques] = useState<BloqueEditable[]>(() => conHuecosDeTexto([]));

  /* Tareas y evaluación */
  const [desde, setDesde] = useState(actividad?.desdeValor ?? '');
  const [hasta, setHasta] = useState(actividad?.hastaValor ?? '');
  const [intentos, setIntentos] = useState(String(actividad?.intentos ?? 1));
  const [grupal, setGrupal] = useState(actividad?.grupal ?? false);
  const [grupos, setGrupos] = useState<GrupoTarea[]>(actividad?.grupos ?? []);
  const [puntaje, setPuntaje] = useState(String(actividad?.puntajeMaximo ?? 20));
  const [requisitos, setRequisitos] = useState<string[]>(actividad?.entregables.length ? actividad.entregables : ['']);

  /* Evaluación */
  const [tiempoLimite, setTiempoLimite] = useState(String(actividad?.tiempoLimite ?? 60));
  const [preguntas, setPreguntas] = useState<Pregunta[]>(actividad?.preguntas ?? []);

  const firma = JSON.stringify([tipo, titulo, contenido, archivos, publicado, claseTipo, claseBloques, desde, hasta, intentos, grupal, grupos, puntaje, requisitos, tiempoLimite, preguntas]);
  const [firmaInicial] = useState(firma);

  const esClase = tipo === 'Clase';
  const esAnuncio = tipo === 'Anuncio';
  const esEvaluacion = tipo === 'Evaluación';
  const alumnosGrupos = useConsulta(
    (senal) => grupal && !esEvaluacion ? api.alumnosParaGrupos(asignacionId, senal) : Promise.resolve([]),
    [asignacionId, grupal, esEvaluacion],
    { temas: ['matricula'] },
  );
  const alumnos = alumnosGrupos.datos ?? [];
  const asignados = grupos.flatMap((g) => g.alumnoIds);
  const gruposValidos = !grupal || esEvaluacion || (!alumnosGrupos.cargando && !alumnosGrupos.error &&
    alumnos.length > 0 && grupos.length > 0 && asignados.length === alumnos.length && new Set(asignados).size === alumnos.length &&
    grupos.every((g) => g.nombre.trim() && g.alumnoIds.length && g.alumnoIds.includes(g.liderAlumnoId)));
  const esCalificada = tipo === 'Tarea calificada';
  const sinTitulo = !titulo.trim();
  /* Un adjunto sin identificador es una subida en curso: guardar ahora lo dejaría fuera. */
  const subiendoArchivos =
    archivos.some((a) => !a.archivoId) ||
    claseBloques.some((b) => 'subiendo' in b && b.subiendo) ||
    preguntas.some((p) => (p.adjuntos ?? []).some((a) => !a.archivoId));

  const cambiarPregunta = (id: string, parche: Partial<Pregunta>) =>
    setPreguntas((prev) => prev.map((p) => (p.id === id ? { ...p, ...parche } : p)));

  /** Cambiar de tipo reacomoda la pregunta; los puntos se conservan. */
  const cambiarTipoPregunta = (id: string, nuevo: PreguntaTipo) =>
    setPreguntas((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        return nuevo === 'marcar'
          ? { ...p, tipo: nuevo, opciones: p.opciones ?? opcionesIniciales(), puntos: p.puntos ?? 1, adjuntos: undefined, detalle: undefined }
          : { ...p, tipo: nuevo, opciones: undefined, correctaId: undefined, puntos: p.puntos ?? 1, adjuntos: p.adjuntos ?? [], detalle: p.detalle ?? '' };
      }),
    );

  const cambiarOpcion = (preguntaId: string, opcionId: string, texto: string) =>
    setPreguntas((prev) =>
      prev.map((p) => (p.id === preguntaId ? { ...p, opciones: p.opciones?.map((o) => (o.id === opcionId ? { ...o, texto } : o)) } : p)),
    );

  const agregarOpcion = (preguntaId: string) =>
    setPreguntas((prev) =>
      prev.map((p) => (p.id === preguntaId ? { ...p, opciones: [...(p.opciones ?? []), { id: idLocal('o'), texto: '' }] } : p)),
    );

  const quitarOpcion = (preguntaId: string, opcionId: string) =>
    setPreguntas((prev) =>
      prev.map((p) =>
        p.id === preguntaId
          ? { ...p, opciones: p.opciones?.filter((o) => o.id !== opcionId), correctaId: p.correctaId === opcionId ? undefined : p.correctaId }
          : p,
      ),
    );

  const agregarPregunta = () =>
    setPreguntas((prev) => [...prev, { id: idLocal('p'), enunciado: '', tipo: 'marcar', opciones: opcionesIniciales(), puntos: 1 }]);

  /* El puntaje es la suma de lo que vale cada pregunta; aparte, lo que se califica solo. */
  const puntajeEvaluacion = preguntas.reduce((total, p) => total + (p.puntos ?? 0), 0);
  const puntajeAutomatico = preguntas.filter((p) => p.tipo === 'marcar').reduce((total, p) => total + (p.puntos ?? 0), 0);
  const puntajeExcedido = esEvaluacion && puntajeEvaluacion > PUNTAJE_TOPE;

  const enviar = () => {
    const base = titulo.trim();
    if (!base) return;

    if (esAnuncio) {
      alEnviar({
        clase: 'anuncio',
        anuncio: {
          id: anuncio?.id ?? `nuevo-${Date.now()}`,
          titulo: base,
          fecha: anuncio?.fecha ?? 'Recién publicado',
          cuerpo: [
            ...contenido
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .map((texto, i) => ({ clave: `texto-${i}`, tipo: 'texto' as const, texto })),
            ...archivos.flatMap((archivo) =>
              archivo.archivoId
                ? [
                    {
                      clave: archivo.id,
                      tipo: esImagen(archivo.nombre) ? ('imagen' as const) : ('archivo' as const),
                      archivoId: archivo.archivoId,
                      nombre: archivo.nombre,
                      peso: archivo.peso,
                    },
                  ]
                : [],
            ),
          ],
          mensaje: contenido,
          archivos,
          leido: anuncio?.leido ?? false,
          visible: publicado,
        },
      });
      return;
    }

    if (esClase) {
      alEnviar({
        clase: 'contenido',
        contenido: { id: `nuevo-${Date.now()}`, titulo: base, tipo: claseTipo, publicado, bloques: claseBloques.filter(esGuardable) },
      });
      return;
    }

    const tipoActividad: ActividadTipo = esEvaluacion ? 'evaluacion' : esCalificada ? 'calificada' : 'no-calificada';
    alEnviar({
      clase: 'actividad',
      actividad: {
        id: actividad?.id ?? `nuevo-${Date.now()}`,
        titulo: base,
        resumen: contenido.trim(),
        tipo: tipoActividad,
        publicado,
        desde: etiquetaFecha(desde, 'Sin fecha de apertura'),
        hasta: etiquetaFecha(hasta, 'Sin fecha de cierre'),
        desdeValor: desde,
        hastaValor: hasta,
        entregados: actividad?.entregados ?? 0,
        total: actividad?.total ?? 0,
        archivos: esEvaluacion ? undefined : archivos,
        puntajeMaximo: esEvaluacion ? puntajeEvaluacion : esCalificada ? Number(puntaje) || 0 : 0,
        grupal: esEvaluacion ? false : grupal,
        grupos: esEvaluacion || !grupal ? [] : grupos,
        intentos: Math.min(10, Math.max(1, Number(intentos) || 1)),
        criterioNota: esCalificada || esEvaluacion ? 'La más reciente' : 'No aplica',
        indicaciones: contenido.trim(),
        entregables: esEvaluacion ? [] : requisitos.map((r) => r.trim()).filter(Boolean),
        tiempoLimite: esEvaluacion ? Number(tiempoLimite) || undefined : undefined,
        preguntas: esEvaluacion ? preguntas.filter((p) => p.enunciado.trim()) : undefined,
      },
    });
  };

  return (
    <MarcoEditor
      actual={editando ? (anuncio ? 'Editar anuncio' : 'Editar actividad') : esAnuncio ? 'Nuevo anuncio' : 'Nuevo material'}
      sucio={firma !== firmaInicial}
      guardando={guardando}
      rotuloGuardar={editando ? 'Guardar cambios' : esAnuncio ? 'Publicar anuncio' : 'Añadir material'}
      puedeGuardar={!sinTitulo && !subiendoArchivos && !puntajeExcedido && gruposValidos}
      alGuardar={enviar}
      alCancelar={alCancelar}
      alEliminar={editando ? alEliminar : undefined}
    >
      <CabeceraLector estado={publicado ? 'Publicado' : 'Borrador'} publicado={publicado} alAlternar={() => setPublicado((v) => !v)} />

      {subiendoArchivos && (
        <Texto variante="detalle" tono="variante" style={{ fontFamily: FUENTE.media }}>
          Esperá a que termine la subida para guardar.
        </Texto>
      )}
      {fallo && <AvisoFallo>{fallo}</AvisoFallo>}

      <View style={{ gap: 4 }}>
        <Texto accessibilityRole="header" style={estilos.titulo}>
          {editando ? titulo || (anuncio ? 'Editar anuncio' : 'Editar actividad') : esAnuncio ? 'Nuevo anuncio' : 'Nuevo material'}
        </Texto>
        <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 }}>
          {singular} {bimestre.numero} — {bimestre.titulo}
        </Texto>
      </View>

      {!anuncio && (
        <Campo etiqueta="Tipo de material">
          <SelectorTipo opciones={actividad ? OPCIONES_ACTIVIDAD : OPCIONES_TIPO} valor={tipo} alCambiar={setTipo} />
        </Campo>
      )}

      <Campo etiqueta={esAnuncio ? 'Título del anuncio' : 'Título'}>
        <CampoMaterial
          value={titulo}
          onChangeText={setTitulo}
          placeholder={esClase ? `Ej: Presentación del ${singular.toLowerCase()}` : 'Ej: Ecuaciones de primer grado'}
        />
      </Campo>

      {esClase ? (
        <CuerpoMaterial tipo={claseTipo} bloques={claseBloques} alCambiarTipo={setClaseTipo} alCambiarBloques={setClaseBloques} />
      ) : (
        <>
          <Campo etiqueta={esAnuncio ? 'Mensaje' : 'Indicaciones'}>
            <CampoMaterial
              value={contenido}
              onChangeText={setContenido}
              multiline
              placeholder={esAnuncio ? 'Escribí el anuncio. Cada línea es un párrafo.' : 'Qué tienen que hacer y cómo se evalúa…'}
            />
          </Campo>
          {!esEvaluacion && <CamposArchivos archivos={archivos} alCambiar={setArchivos} />}
        </>
      )}

      {/* ── Tareas y evaluación ── */}
      {!esClase && !esAnuncio && (
        <>
          <Campo etiqueta="Disponibilidad">
            <SelectorFechaHora valor={desde} alCambiar={setDesde} etiqueta="Abre" placeholder="Abre" />
            <SelectorFechaHora valor={hasta} alCambiar={setHasta} etiqueta="Cierra" placeholder="Cierra" minimo={desde || undefined} />
          </Campo>

          <View style={estilos.dosColumnas}>
            <Campo etiqueta="Intentos" style={estilos.flex}>
              <CampoMaterial value={intentos} onChangeText={setIntentos} keyboardType="number-pad" maxLength={2} />
            </Campo>
            {esCalificada && (
              <Campo etiqueta="Puntaje máximo" style={estilos.flex}>
                <CampoMaterial value={puntaje} onChangeText={setPuntaje} keyboardType="number-pad" maxLength={3} />
              </Campo>
            )}
            {esEvaluacion && (
              <Campo etiqueta="Tiempo límite (min)" style={estilos.flex}>
                <CampoMaterial value={tiempoLimite} onChangeText={setTiempoLimite} keyboardType="number-pad" maxLength={3} />
              </Campo>
            )}
          </View>

          {!esEvaluacion && (
            <>
              <Campo etiqueta="Criterios de evaluación">
                {requisitos.map((r, i) => (
                  <View key={i} style={estilos.filaRequisito}>
                    <CampoMaterial
                      value={r}
                      onChangeText={(valor) => setRequisitos((prev) => prev.map((x, k) => (k === i ? valor : x)))}
                      placeholder={`Criterio ${i + 1}`}
                      style={estilos.flex}
                    />
                    <BotonFila
                      etiqueta={`Quitar criterio ${i + 1}`}
                      Icono={Trash2}
                      peligro
                      alPulsar={() => requisitos.length > 1 && setRequisitos((prev) => prev.filter((_, k) => k !== i))}
                    />
                  </View>
                ))}
                <BotonPunteado rotulo="Añadir criterio" alPulsar={() => setRequisitos((prev) => [...prev, ''])} />
              </Campo>
              <Campo etiqueta="Modalidad">
                <Casilla activo={grupal} alCambiar={() => setGrupal((v) => !v)}>
                  Se entrega en grupo
                </Casilla>
              </Campo>
              {grupal && <Campo etiqueta="Equipos de la tarea">
                {alumnosGrupos.error ? <Texto style={{ color: c.error }}>No se pudo cargar la lista de alumnos.</Texto> :
                  alumnosGrupos.cargando ? <Texto tono="variante">Cargando alumnos…</Texto> :
                    <EditorGrupos alumnos={alumnos} grupos={grupos} alCambiar={setGrupos} />}
              </Campo>}
            </>
          )}
        </>
      )}

      {/* ── Solo la evaluación ── */}
      {esEvaluacion && (
        <Campo etiqueta="Preguntas">
          {preguntas.length === 0 && (
            <Texto variante="detalle" tono="variante">
              Todavía no agregaste preguntas.
            </Texto>
          )}
          {preguntas.map((pregunta, i) => (
            <View key={pregunta.id} style={[estilos.pregunta, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
              <View style={estilos.cabeceraPregunta}>
                <Texto tono="variante" style={estilos.rotuloPregunta}>
                  PREGUNTA {i + 1}
                </Texto>
                <BotonFila
                  etiqueta={`Quitar pregunta ${i + 1}`}
                  Icono={Trash2}
                  peligro
                  alPulsar={() => setPreguntas((prev) => prev.filter((p) => p.id !== pregunta.id))}
                />
              </View>

              <CampoMaterial
                value={pregunta.enunciado}
                onChangeText={(enunciado) => cambiarPregunta(pregunta.id, { enunciado })}
                placeholder={pregunta.tipo === 'marcar' ? 'Enunciado de la pregunta' : 'Título de la pregunta'}
                accessibilityLabel={`Título de la pregunta ${i + 1}`}
                fondo="superficie"
              />

              <SelectorTipo opciones={TIPOS_PREGUNTA} valor={pregunta.tipo} alCambiar={(t) => cambiarTipoPregunta(pregunta.id, t)} />

              {pregunta.tipo === 'marcar' ? (
                <>
                  {(pregunta.opciones ?? []).map((opcion, k) => {
                    const correcta = opcion.id === pregunta.correctaId;
                    return (
                      <View key={opcion.id} style={estilos.filaRequisito}>
                        <Pressable
                          accessibilityRole="radio"
                          accessibilityState={{ checked: correcta }}
                          accessibilityLabel={`Marcar la opción ${k + 1} como correcta`}
                          hitSlop={4}
                          onPress={() => cambiarPregunta(pregunta.id, { correctaId: opcion.id })}
                          style={estilos.marcar}
                        >
                          {correcta ? (
                            <CircleCheck size={20} strokeWidth={2} color={c.success} />
                          ) : (
                            <Circle size={20} strokeWidth={2} color={c.onSurfaceVariant} />
                          )}
                        </Pressable>
                        <CampoMaterial
                          value={opcion.texto}
                          onChangeText={(texto) => cambiarOpcion(pregunta.id, opcion.id, texto)}
                          placeholder={`Opción ${k + 1}`}
                          fondo="superficie"
                          style={estilos.flex}
                        />
                        <BotonFila
                          etiqueta={`Quitar la opción ${k + 1}`}
                          Icono={Trash2}
                          peligro
                          alPulsar={() => (pregunta.opciones?.length ?? 0) > 2 && quitarOpcion(pregunta.id, opcion.id)}
                        />
                      </View>
                    );
                  })}
                  <View style={estilos.filaPuntos}>
                    <BotonPunteado rotulo="Añadir opción" alPulsar={() => agregarOpcion(pregunta.id)} />
                    <CampoPuntos pregunta={pregunta} alCambiar={(puntos) => cambiarPregunta(pregunta.id, { puntos })} />
                  </View>
                  <Texto variante="detalle" tono="variante">
                    Se califica sola al enviarse: si acierta, suma sus puntos.
                  </Texto>
                  {!pregunta.correctaId && (
                    <Texto variante="detalle" style={{ color: c.warning }}>
                      Marcá cuál es la alternativa correcta.
                    </Texto>
                  )}
                </>
              ) : (
                <>
                  <Campo etiqueta="Enunciado">
                    <CampoMaterial
                      value={pregunta.detalle ?? ''}
                      onChangeText={(detalle) => cambiarPregunta(pregunta.id, { detalle })}
                      multiline
                      maxLength={ENUNCIADO_MAXIMO}
                      placeholder="El contexto, los datos o las indicaciones para responder."
                      fondo="superficie"
                    />
                  </Campo>
                  <CamposArchivos
                    archivos={pregunta.adjuntos ?? []}
                    alCambiar={(adjuntos) => cambiarPregunta(pregunta.id, { adjuntos })}
                    etiqueta="Material del enunciado"
                    textoVacio="Adjuntar imagen o archivo al enunciado"
                  />
                  {/* En el ancho del teléfono la explicación va entera y los puntos debajo. */}
                  <Texto variante="detalle" tono="variante">
                    Se califica a mano: estos puntos los asignás al corregir y no entran en la calificación automática.
                  </Texto>
                  <CampoPuntos pregunta={pregunta} alCambiar={(puntos) => cambiarPregunta(pregunta.id, { puntos })} />
                </>
              )}
            </View>
          ))}

          <BotonPunteado rotulo="Añadir pregunta" alPulsar={agregarPregunta} />

          {preguntas.length > 0 && (
            <Texto variante="detalle" tono="variante">
              Puntaje total: <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 12 }}>{puntajeEvaluacion}</Texto> · {puntajeAutomatico} de
              marcar, que se califican solos, y {puntajeEvaluacion - puntajeAutomatico} de escribir y adjuntar, que se califican a mano.
            </Texto>
          )}
          {puntajeExcedido && (
            <Texto variante="detalle" style={{ fontFamily: FUENTE.media, color: c.error }}>
              Las preguntas suman {puntajeEvaluacion} puntos y la evaluación puede valer hasta {PUNTAJE_TOPE}. Bajá algunos puntos para
              poder guardarla.
            </Texto>
          )}
        </Campo>
      )}
    </MarcoEditor>
  );
}

/** Cuánto vale una pregunta: el mismo campo en los tres tipos. */
function CampoPuntos({ pregunta, alCambiar }: { pregunta: Pregunta; alCambiar: (puntos: number | null) => void }) {
  const { c } = useTema();
  /* El texto va aparte del número: «0,» todavía no es un número y no debe borrarse. */
  const [texto, setTexto] = useState(pregunta.puntos === null ? '' : String(pregunta.puntos));
  return (
    <View style={estilos.puntos}>
      <Texto tono="variante" style={{ fontFamily: FUENTE.seminegrita, fontSize: 12 }}>
        Puntos
      </Texto>
      <TextInput
        value={texto}
        onChangeText={(v) => {
          setTexto(v);
          alCambiar(v === '' ? null : Number(v.replace(',', '.')) || 0);
        }}
        keyboardType="decimal-pad"
        maxLength={4}
        accessibilityLabel="Puntos de la pregunta"
        style={[estilos.campoPuntos, { color: c.onSurface, borderColor: c.outlineVariant, backgroundColor: c.surface }]}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  titulo: { fontFamily: FUENTE.negrita, fontSize: 20, lineHeight: 30 },
  dosColumnas: { flexDirection: 'row', gap: 12 },
  filaRequisito: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pregunta: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  cabeceraPregunta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rotuloPregunta: { fontFamily: FUENTE.seminegrita, fontSize: 12, letterSpacing: 0.6 },
  marcar: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  filaPuntos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  puntos: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 'auto' },
  campoPuntos: {
    width: 76,
    height: 38,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 12,
    fontFamily: FUENTE.seminegrita,
    fontSize: 13,
  },
});
