import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Check, Circle } from 'lucide-react-native';
import { TextoConEnlaces } from '@/componentes/curso/Contenido';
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
import { LineasEsqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useClase } from '@/datos/docente/ContextoClase';
import { criteriosDeActividad, NOTA_MAXIMA, useEntregaDe, useRevision } from '@/datos/docente/revision';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * Corrección de una tarea, alumno por alumno (`TareaRevisionPage`). La lista
 * recorre la nómina del aula —aparece también quien no entregó— y «Guardar
 * calificación» escribe la nota, de donde sale después la libreta.
 *
 * En la web la corrección y la entrega van lado a lado; en el teléfono se
 * apilan: primero lo entregado y debajo la nota, que es el orden en que se
 * corrige.
 */
export default function RevisionTarea() {
  const { actividadId } = useLocalSearchParams<{ actividadId: string }>();
  const { c, oscuro } = useTema();
  const { asignacionId, titulo: tituloClase, noExiste } = useClase();
  const { actividad, consigna, alumnos, miembrosGrupo, grupal, alumno, indice, calificados, elegir, irA, calificar, calificarGrupo, cargando, error, recargar } =
    useRevision(asignacionId, actividadId);
  const entrega = useEntregaDe(alumno?.entregaId ?? null);

  /* Nota, comentario y criterios por alumno: cambiar de alumno no pierde lo escrito. */
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [comentarios, setComentarios] = useState<Record<string, string>>({});
  const [criteriosPorAlumno, setCriteriosPorAlumno] = useState<Record<string, string[]>>({});
  const [editandoNotaDe, setEditandoNotaDe] = useState<string | null>(null);

  if (noExiste) return <ClaseNoEncontrada />;

  const alumnoId = alumno?.alumnoId ?? '';
  /* Lo ya corregido se precarga: recalificar parte de la nota que hay. */
  const notaEscrita = notas[alumnoId] ?? (alumno?.nota !== null && alumno?.nota !== undefined ? String(alumno.nota) : '');
  const comentario = comentarios[alumnoId] ?? entrega.entrega?.retroalimentacion ?? '';
  const intentos = entrega.entrega?.intentos ?? [];
  const criterios = criteriosDeActividad(actividad?.consigna ?? []);
  const criteriosCumplidos = criteriosPorAlumno[alumnoId] ?? entrega.entrega?.criteriosCumplidos ?? [];
  const editandoNota = editandoNotaDe === alumnoId;
  const notasGrupoCompletas = miembrosGrupo.length > 0 && miembrosGrupo.every((miembro) =>
    (notas[miembro.alumnoId] ?? (miembro.nota !== null ? String(miembro.nota) : '')).trim() !== '',
  );

  /** Solo enteros dentro de la escala; vacío borra la nota. */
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
    if (grupal) {
      if (!alumno?.grupoId || !actividadId || !notasGrupoCompletas) return;
      const listo = await calificarGrupo.ejecutar({
        actividadId, grupoId: alumno.grupoId,
        notas: miembrosGrupo.map((miembro) => ({ alumnoId: miembro.alumnoId, nota: Number(notas[miembro.alumnoId] ?? miembro.nota) })),
        ...(comentario.trim() ? { retroalimentacion: comentario.trim() } : {}),
        criteriosCumplidos,
      });
      if (listo) irA(1);
      return;
    }
    if (!alumno?.entregaId || !notaEscrita.trim()) return;
    const listo = await calificar.ejecutar({
      entregaId: alumno.entregaId,
      nota: Number(notaEscrita),
      ...(comentario.trim() ? { retroalimentacion: comentario.trim() } : {}),
      criteriosCumplidos,
    });
    /* Corregir es una fila: al cerrar uno se pasa al que sigue. */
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
        titulo={actividad?.titulo ?? 'Revisión de entregas'}
        subtitulo={`${actividad?.tipo === 'tarea_libre' ? 'Tarea no calificada' : 'Tarea calificada'}${consigna ? ` · ${consigna}` : ''}`}
        calificados={calificados}
        total={alumnos.length}
        grupal={grupal}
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
            grupal={grupal}
          />

          {/* Lo que entregó el alumno. */}
          <View style={[estilos.entrega, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>
            {!alumno.entrego ? (
              <SinEntrega texto={`${alumno.nombre} todavía no entregó esta tarea.`} />
            ) : (
              <View style={estilos.articulo}>
                <QuienEntrego alumno={{ ...alumno, nombre: grupal && entrega.entrega?.presentadoPor ? `Presentó ${entrega.entrega.presentadoPor.nombre}` : alumno.nombre }} detalle={alumno.entregadoEl} />
                {entrega.cargando && !entrega.entrega ? (
                  <ZonaEsqueleto que="la entrega">
                    <LineasEsqueleto lineas={3} />
                  </ZonaEsqueleto>
                ) : intentos.length > 0 ? (
                  intentos.map((intento) => (
                    <View key={intento.id} style={[estilos.intento, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
                      <View style={estilos.filaIntento}>
                        <Texto style={{ fontFamily: FUENTE.negrita }}>Intento {intento.numero}</Texto>
                        <Texto variante="detalle" tono="variante">
                          {new Date(intento.entregadoEn).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' })}
                        </Texto>
                      </View>
                      {intento.texto && <TextoConEnlaces texto={intento.texto} />}
                      {intento.archivos.map((a) => (
                        <FichaArchivo key={a.id} archivo={{ id: a.id, nombre: a.nombre, bytes: a.bytes }} tarjeta={false} />
                      ))}
                    </View>
                  ))
                ) : (entrega.entrega?.archivos.length ?? 0) > 0 || entrega.entrega?.texto ? (
                  /* Las entregas anteriores al historial de intentos conservan aquí lo suyo. */
                  <View style={{ gap: 8 }}>
                    {entrega.entrega?.texto && <TextoConEnlaces texto={entrega.entrega.texto} />}
                    {entrega.entrega?.archivos.map((a) => (
                      <FichaArchivo key={a.id} archivo={{ id: a.id, nombre: a.nombre, bytes: a.bytes }} tarjeta={false} />
                    ))}
                  </View>
                ) : (
                  <Texto tono="variante" style={{ lineHeight: 24 }}>
                    La entrega no trae archivos ni texto.
                  </Texto>
                )}
              </View>
            )}
          </View>

          {/* Todo lo que el docente completa para poner la nota. */}
          <PanelCalificacion titulo="Calificación" estado={alumno.estado}>
            {grupal ? (
              <View style={{ gap: 12 }}>
                <Texto style={{ fontFamily: FUENTE.seminegrita }}>Nota de cada integrante</Texto>
                {miembrosGrupo.map((miembro) => (
                  <View key={miembro.alumnoId} style={{ gap: 4 }}>
                    <Texto variante="detalle">{miembro.lider ? '👑 ' : ''}{miembro.nombre}</Texto>
                    <CampoNota
                      etiqueta={`Nota de ${miembro.nombre}`}
                      valor={notas[miembro.alumnoId] ?? (miembro.nota !== null ? String(miembro.nota) : '')}
                      alCambiar={(valor) => {
                        if (valor !== '' && (!Number.isInteger(Number(valor)) || Number(valor) < 0 || Number(valor) > NOTA_MAXIMA)) return;
                        setNotas((prev) => ({ ...prev, [miembro.alumnoId]: valor }));
                      }}
                      deshabilitado={!alumno.entrego}
                    />
                  </View>
                ))}
              </View>
            ) : editandoNota || notaEscrita ? (
              <CampoNota
                etiqueta="Nota de la entrega"
                valor={notaEscrita}
                alCambiar={escribirNota}
                deshabilitado={!alumno.entrego}
                autoFocus={editandoNota && !notaEscrita}
              />
            ) : (
              <Boton rotulo="Ingresar nota" disabled={!alumno.entrego} onPress={() => setEditandoNotaDe(alumno.alumnoId)} />
            )}

            <CampoComentario
              valor={comentario}
              alCambiar={(texto) => setComentarios((prev) => ({ ...prev, [alumno.alumnoId]: texto }))}
              deshabilitado={!alumno.entrego}
            />

            {criterios.length > 0 && (
              <View style={{ gap: 8 }}>
                <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 20 }}>Criterios de evaluación</Texto>
                {criterios.map((criterio) => {
                  const marcado = criteriosCumplidos.includes(criterio);
                  return (
                    <Pressable
                      key={criterio}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: marcado, disabled: !alumno.entrego }}
                      disabled={!alumno.entrego}
                      onPress={() =>
                        setCriteriosPorAlumno((prev) => ({
                          ...prev,
                          [alumnoId]: marcado ? criteriosCumplidos.filter((x) => x !== criterio) : [...criteriosCumplidos, criterio],
                        }))
                      }
                      style={({ pressed }) => [
                        estilos.criterio,
                        { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface, opacity: alumno.entrego ? 1 : 0.5 },
                      ]}
                    >
                      {marcado ? (
                        <Check size={16} strokeWidth={2.5} color={c.primary} />
                      ) : (
                        <Circle size={16} strokeWidth={2} color={c.onSurfaceVariant} />
                      )}
                      <Texto style={{ flex: 1, fontSize: 13, lineHeight: 20 }}>{criterio}</Texto>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {(calificar.error || calificarGrupo.error) && <FalloNota />}

            <Boton
              rotulo={calificar.enCurso || calificarGrupo.enCurso ? 'Guardando…' : grupal ? 'Guardar notas del grupo' : 'Guardar calificación'}
              cargando={calificar.enCurso || calificarGrupo.enCurso}
              disabled={!alumno.entrego || (grupal ? !notasGrupoCompletas : !notaEscrita.trim())}
              onPress={() => void guardar()}
            />
          </PanelCalificacion>
        </>
      )}
    </Pagina>
  );
}

const estilos = StyleSheet.create({
  contenido: { paddingTop: 16, gap: 16 },
  entrega: { borderRadius: 20, overflow: 'hidden' },
  articulo: { padding: 20, gap: 16 },
  intento: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  filaIntento: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  criterio: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderWidth: 1, borderRadius: 10, padding: 12 },
});
