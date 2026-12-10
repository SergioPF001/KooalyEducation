import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { ChevronDown, ChevronLeft, ChevronRight, Ellipsis, Lock, Plus, Users } from 'lucide-react-native';
import type { FilaMatriz } from '@contrato';
import { Avatar } from '@/componentes/portal/Avatar';
import { Buscador } from '@/componentes/portal/Buscador';
import { Hoja } from '@/componentes/portal/Hoja';
import { Interruptor } from '@/componentes/portal/Formulario';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import {
  colorNota,
  etiquetaNota,
  logroDe,
  NOTA_APROBATORIA,
  NOTA_MAXIMA,
  promedioCompetencia,
  promedioCurso,
  tonoLogro,
  type Competencia,
  type Criterio,
} from '@/datos/docente/calificaciones';
import { FUENTE, useTema } from '@/tema/tema';

export interface DatosMatriz {
  competencias: Competencia[];
  filas: FilaMatriz[];
  pendientes: Record<string, Record<string, number>>;
  tareas: { incluidas: boolean; actividades: { id: string; titulo: string }[] };
}

/** Una ficha por estudiante: los criterios se leen y editan sin desplazamiento horizontal. */
export function MatrizNotas({
  datos,
  bimestreCerrado,
  cambiandoTareas,
  ocupado,
  alEscribir,
  alAccionesCompetencia,
  alAccionesCriterio,
  alAgregarCompetencia,
  alAgregarCriterio,
  alCambiarTareas,
  pieExtra,
}: {
  datos: DatosMatriz;
  bimestreCerrado: boolean;
  cambiandoTareas: boolean;
  ocupado: boolean;
  alEscribir: (alumnoId: string, criterioId: string, texto: string) => void;
  alAccionesCompetencia: (competencia: Competencia) => void;
  alAccionesCriterio: (criterio: Criterio) => void;
  alAgregarCompetencia: () => void;
  alAgregarCriterio: (competenciaId: string) => void;
  alCambiarTareas: (incluir: boolean) => void;
  pieExtra?: ReactNode;
}) {
  const { c } = useTema();
  const { competencias, filas, pendientes, tareas } = datos;
  const [alumnoId, setAlumnoId] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(competencias[0]?.id ?? null);
  const [elegir, setElegir] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const indice = Math.max(
    0,
    filas.findIndex(f => f.alumnoId === alumnoId)
  );
  const alumno = filas[indice];
  const borrador = alumno ? (pendientes[alumno.alumnoId] ?? {}) : {};
  const notas: Record<string, number | null> = { ...borrador };
  if (alumno) for (const [id, nota] of Object.entries(alumno.notas)) if (nota != null) notas[id] = nota;
  const bloqueTareas = {
    id: 'tareas',
    label: 'Tareas calificadas',
    criterios: tareas.actividades.map(t => ({ id: t.id, label: t.titulo })),
  };
  const final =
    alumno?.promedioOficial ??
    (tareas.incluidas
      ? promedioCurso({ ...notas, ...alumno?.notasTareas }, [...competencias, bloqueTareas])
      : promedioCurso(notas, competencias));
  const logro = alumno?.logroOficial ?? (final !== null ? logroDe(final) : null);
  const tono = logro ? tonoLogro(c, logro) : null;
  const normalizar = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const visibles = filas.filter(f => normalizar(f.nombre + ' ' + f.codigo).includes(normalizar(busqueda)));
  const tarjeta = [estilos.tarjeta, { borderColor: c.outlineVariant, backgroundColor: c.surface }];

  return (
    <View style={{ gap: 16 }}>
      <View style={estilos.fila}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Elegir estudiante"
          onPress={() => {
            setBusqueda('');
            setElegir(true);
          }}
          style={[estilos.elegir, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}
        >
          <Users size={18} color={c.onSurfaceVariant} />
          <Texto style={{ flex: 1 }}>
            Estudiante {alumno ? indice + 1 : 0} de {filas.length}
          </Texto>
          <ChevronDown size={18} color={c.onSurfaceVariant} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Estudiante anterior"
          disabled={indice === 0}
          onPress={() => setAlumnoId(filas[indice - 1]?.alumnoId ?? null)}
          style={[estilos.icono, { opacity: indice === 0 ? 0.3 : 1 }]}
        >
          <ChevronLeft size={23} color={c.onSurface} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Estudiante siguiente"
          disabled={indice >= filas.length - 1}
          onPress={() => setAlumnoId(filas[indice + 1]?.alumnoId ?? null)}
          style={[estilos.icono, { opacity: indice >= filas.length - 1 ? 0.3 : 1 }]}
        >
          <ChevronRight size={23} color={c.onSurface} />
        </Pressable>
      </View>

      {alumno ? (
        <>
          <View style={[...tarjeta, { padding: 16, gap: 16 }]}>
            <View style={estilos.fila}>
              <Avatar nombre={alumno.nombre} url={alumno.avatarUrl} tamano={44} />
              <View style={{ flex: 1, gap: 4 }}>
                <Texto style={estilos.nombre}>{alumno.nombre}</Texto>
                <Texto tono="variante" style={estilos.pequeno}>
                  {alumno.codigo}
                </Texto>
              </View>
            </View>
            <View style={[estilos.resumen, { borderTopColor: c.outlineVariant }]}>
              <Texto tono="variante">Promedio del curso</Texto>
              <View style={[estilos.fila, { minHeight: 40 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                  <Texto
                    style={{ fontFamily: FUENTE.negrita, fontSize: 26, lineHeight: 36, color: colorNota(c, final) }}
                  >
                    {etiquetaNota(final)}
                  </Texto>
                  <Texto tono="variante" style={{ fontSize: 13, lineHeight: 20 }}>
                    / {NOTA_MAXIMA}
                  </Texto>
                </View>
                {tono && (
                  <Texto
                    style={{
                      backgroundColor: tono.fondo,
                      color: tono.texto,
                      fontSize: 14,
                      lineHeight: 20,
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 7,
                    }}
                  >
                    {logro}
                  </Texto>
                )}
              </View>
            </View>
          </View>
          <Texto tono="variante" style={estilos.pequeno}>
            Completa las notas pendientes. Las registradas tienen candado y solo administración puede cambiarlas.
          </Texto>
          {competencias.map(k => {
            const expandida = abierta === k.id;
            return (
              <View key={k.id} style={tarjeta}>
                <View style={estilos.cabecera}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={k.label}
                    accessibilityState={{ expanded: expandida }}
                    onPress={() => setAbierta(expandida ? null : k.id)}
                    style={[estilos.fila, { flex: 1 }]}
                  >
                    <View style={{ flex: 1, gap: 5 }}>
                      <Texto style={estilos.nombre}>{k.label}</Texto>
                      <Texto tono="variante" style={estilos.pequeno}>
                        {k.criterios.length} criterios · Promedio {etiquetaNota(promedioCompetencia(notas, k))}
                      </Texto>
                    </View>
                    <ChevronDown
                      size={19}
                      color={c.onSurfaceVariant}
                      style={{ transform: [{ rotate: expandida ? '180deg' : '0deg' }] }}
                    />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Opciones de competencia: ' + k.label}
                    disabled={ocupado}
                    onPress={() => alAccionesCompetencia(k)}
                    style={estilos.icono}
                  >
                    <Ellipsis size={19} color={c.onSurfaceVariant} />
                  </Pressable>
                </View>
                {expandida && (
                  <View style={{ borderTopWidth: 1, borderTopColor: c.outlineVariant }}>
                    {k.criterios.map(cr => {
                      const registrada = alumno.notas[cr.id] != null;
                      const valor = notas[cr.id] ?? null;
                      return (
                        <View key={cr.id} style={[estilos.criterio, { borderBottomColor: c.outlineVariant }]}>
                          <View style={{ flex: 1, gap: 6 }}>
                            <Texto style={{ fontSize: 13, lineHeight: 19 }}>{cr.label}</Texto>
                            <Texto tono="variante" style={{ fontSize: 11 }}>
                              {registrada ? 'Registrada' : borrador[cr.id] != null ? 'Sin guardar' : 'Sin registrar'}
                            </Texto>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={'Opciones de criterio: ' + cr.label}
                              disabled={ocupado}
                              onPress={() => alAccionesCriterio(cr)}
                              style={{ minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' }}
                            >
                              <Texto tono="principal" style={{ fontSize: 11 }}>
                                Editar criterio
                              </Texto>
                            </Pressable>
                          </View>
                          {registrada ? (
                            <View
                              accessibilityLabel={`${cr.label} de ${alumno.nombre}: ${valor}. Nota registrada`}
                              style={[estilos.nota, { backgroundColor: c.surfaceContainer }]}
                            >
                              <Texto
                                style={{ fontFamily: FUENTE.seminegrita, fontSize: 18, color: colorNota(c, valor) }}
                              >
                                {etiquetaNota(valor)}
                              </Texto>
                              <Lock size={12} color={c.onSurfaceVariant} />
                            </View>
                          ) : (
                            <TextInput
                              value={valor === null ? '' : String(valor)}
                              onChangeText={texto => alEscribir(alumno.alumnoId, cr.id, texto)}
                              editable={!ocupado}
                              selectTextOnFocus
                              keyboardType="number-pad"
                              maxLength={2}
                              placeholder="—"
                              placeholderTextColor={c.onSurfaceVariant}
                              accessibilityLabel={`${cr.label} de ${alumno.nombre}`}
                              style={[
                                estilos.entrada,
                                {
                                  color: colorNota(c, valor),
                                  borderColor: c.primary,
                                  backgroundColor: c.primaryContainer,
                                },
                              ]}
                            />
                          )}
                        </View>
                      );
                    })}
                    <Pressable
                      accessibilityRole="button"
                      disabled={ocupado}
                      onPress={() => alAgregarCriterio(k.id)}
                      style={estilos.agregar}
                    >
                      <Plus size={17} color={c.primary} />
                      <Texto tono="principal">Añadir criterio</Texto>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })}
          {tareas.actividades.length > 0 && (
            <View style={tarjeta}>
              <View style={[estilos.cabecera, { justifyContent: 'space-between' }]}>
                <View style={{ flex: 1, gap: 5 }}>
                  <Texto style={estilos.nombre}>Tareas calificadas</Texto>
                  <Texto tono="variante" style={estilos.pequeno}>
                    {tareas.incluidas ? 'Incluidas en el promedio' : 'Fuera del promedio'}
                  </Texto>
                </View>
                <Interruptor
                  activo={tareas.incluidas}
                  deshabilitado={bimestreCerrado}
                  ocupado={cambiandoTareas}
                  etiqueta="Las tareas calificadas cuentan para el promedio del curso"
                  alCambiar={() => alCambiarTareas(!tareas.incluidas)}
                />
              </View>
              {tareas.actividades.map(t => (
                <View key={t.id} style={[estilos.criterio, { borderTopWidth: 1, borderTopColor: c.outlineVariant }]}>
                  <Texto style={{ flex: 1, fontSize: 13 }}>{t.titulo}</Texto>
                  <Texto
                    style={{
                      fontFamily: FUENTE.seminegrita,
                      color: colorNota(c, (alumno.notasTareas ?? {})[t.id] ?? null),
                    }}
                  >
                    {etiquetaNota((alumno.notasTareas ?? {})[t.id] ?? null)}
                  </Texto>
                </View>
              ))}
              <Texto tono="variante" style={{ padding: 16, fontSize: 11 }}>
                Estas notas se registran desde la revisión de cada tarea.
                {bimestreCerrado ? ' El periodo está cerrado.' : ''}
              </Texto>
            </View>
          )}
        </>
      ) : (
        <Texto tono="variante">No hay estudiantes en esta sección.</Texto>
      )}

      <Pressable
        accessibilityRole="button"
        disabled={ocupado}
        onPress={alAgregarCompetencia}
        style={[
          estilos.agregar,
          { borderWidth: 1, borderColor: c.outlineVariant, borderRadius: 12, backgroundColor: c.surface },
        ]}
      >
        <Plus size={18} color={c.primary} />
        <Texto tono="principal">Añadir competencia</Texto>
      </Pressable>
      {pieExtra}
      <Texto tono="variante" style={estilos.pequeno}>
        {filas.length} estudiantes · {competencias.length} competencias · Escala de 0 a {NOTA_MAXIMA} · Aprobado desde{' '}
        {NOTA_APROBATORIA}
      </Texto>

      <Hoja visible={elegir} alCerrar={() => setElegir(false)} titulo="Elegir estudiante">
        <Buscador valor={busqueda} alCambiar={setBusqueda} placeholder="Buscar por nombre o código" />
        <View style={{ gap: 4, marginTop: 12 }}>
          {visibles.map(f => (
            <Pressable
              key={f.alumnoId}
              accessibilityRole="button"
              accessibilityLabel={f.nombre + ', ' + f.codigo}
              onPress={() => {
                setAlumnoId(f.alumnoId);
                setElegir(false);
              }}
              style={[
                estilos.cabecera,
                { backgroundColor: alumno?.alumnoId === f.alumnoId ? c.primaryContainer : c.surface, borderRadius: 12 },
              ]}
            >
              <Avatar nombre={f.nombre} url={f.avatarUrl} tamano={36} />
              <View style={{ flex: 1, gap: 4 }}>
                <Texto style={estilos.nombre}>{f.nombre}</Texto>
                <Texto tono="variante" style={estilos.pequeno}>
                  {f.codigo}
                </Texto>
              </View>
            </Pressable>
          ))}
          {visibles.length === 0 && <Texto tono="variante">No encontramos estudiantes con esa búsqueda.</Texto>}
        </View>
      </Hoja>
    </View>
  );
}

export function MatrizEsqueleto({ competencias = 2 }: { competencias?: number }) {
  const { c } = useTema();
  return (
    <ZonaEsqueleto que="las notas">
      <View style={{ gap: 16 }}>
        <Esqueleto ancho="100%" alto={44} radio={12} />
        <Esqueleto ancho="100%" alto={125} radio={12} />
        {Array.from({ length: competencias }, (_, i) => (
          <View key={i} style={[estilos.tarjeta, { borderColor: c.outlineVariant, padding: 16, gap: 18 }]}>
            <Esqueleto ancho="80%" alto={16} />
            <Esqueleto ancho="100%" alto={48} radio={8} />
            <Esqueleto ancho="100%" alto={48} radio={8} />
          </View>
        ))}
      </View>
    </ZonaEsqueleto>
  );
}
const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tarjeta: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16 },
  nombre: { fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 21 },
  pequeno: { fontSize: 12, lineHeight: 18 },
  elegir: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  icono: { width: 36, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  resumen: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  criterio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  entrada: {
    width: 64,
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    textAlign: 'center',
    fontFamily: FUENTE.seminegrita,
    fontSize: 18,
    padding: 0,
  },
  nota: { width: 64, minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 3 },
  agregar: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 },
});
