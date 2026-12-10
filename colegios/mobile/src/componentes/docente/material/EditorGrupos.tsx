import { ScrollView, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Crown, Plus, Trash2 } from 'lucide-react-native';
import type { AlumnoParaGrupo, GrupoTarea } from '@contrato';
import { Texto } from '@/componentes/ui/Texto';
import { FUENTE, useTema } from '@/tema/tema';

export function EditorGrupos({ alumnos, grupos, alCambiar }: {
  alumnos: AlumnoParaGrupo[];
  grupos: GrupoTarea[];
  alCambiar: (grupos: GrupoTarea[]) => void;
}) {
  const { c } = useTema();
  const asignados = new Set(grupos.flatMap((g) => g.alumnoIds));
  const disponibles = alumnos.filter((a) => !asignados.has(a.alumnoId));
  const nombreDe = (id: string) => {
    const alumno = alumnos.find((a) => a.alumnoId === id);
    return alumno ? `${alumno.nombres} ${alumno.apellidos}` : 'Alumno no matriculado';
  };
  const modificar = (id: string, cambio: (grupo: GrupoTarea) => GrupoTarea) =>
    alCambiar(grupos.map((grupo) => grupo.id === id ? cambio(grupo) : grupo));

  return <View style={estilos.lista}>
    <Texto tono="variante">Asigná a todos los alumnos a un equipo y elegí un líder para cada uno.</Texto>
    {grupos.map((grupo, i) => <View key={grupo.id} style={[estilos.grupo, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
      <View style={estilos.fila}>
        <TextInput
          accessibilityLabel={`Nombre del grupo ${i + 1}`}
          value={grupo.nombre}
          onChangeText={(nombre) => modificar(grupo.id, (g) => ({ ...g, nombre }))}
          placeholder="Nombre del grupo"
          placeholderTextColor={c.onSurfaceVariant}
          style={[estilos.nombre, { color: c.onSurface, borderColor: c.outlineVariant, backgroundColor: c.surface }]}
        />
        <Pressable accessibilityRole="button" accessibilityLabel={`Eliminar ${grupo.nombre}`} onPress={() => alCambiar(grupos.filter((g) => g.id !== grupo.id))}>
          <Trash2 size={20} color={c.error} />
        </Pressable>
      </View>
      {grupo.alumnoIds.map((id) => <View key={id} style={[estilos.integrante, { backgroundColor: c.surface }]}>
        <Texto numberOfLines={1} style={{ flex: 1, fontFamily: FUENTE.media, fontSize: 13 }}>{nombreDe(id)}</Texto>
        <Pressable accessibilityRole="button" accessibilityLabel={`Elegir a ${nombreDe(id)} como líder`}
          onPress={() => modificar(grupo.id, (g) => ({ ...g, liderAlumnoId: id }))}>
          <Crown size={20} color={id === grupo.liderAlumnoId ? '#D99A00' : c.onSurfaceVariant}
            fill={id === grupo.liderAlumnoId ? '#D99A00' : 'none'} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Quitar a ${nombreDe(id)}`}
          onPress={() => modificar(grupo.id, (g) => ({ ...g, alumnoIds: g.alumnoIds.filter((x) => x !== id),
            liderAlumnoId: g.liderAlumnoId === id ? (g.alumnoIds.find((x) => x !== id) ?? '') : g.liderAlumnoId }))}>
          <Trash2 size={17} color={c.error} />
        </Pressable>
      </View>)}
      {disponibles.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.disponibles}>
        {disponibles.map((alumno) => <Pressable key={alumno.alumnoId} accessibilityRole="button"
          onPress={() => modificar(grupo.id, (g) => ({ ...g, alumnoIds: [...g.alumnoIds, alumno.alumnoId],
            liderAlumnoId: g.liderAlumnoId || alumno.alumnoId }))}
          style={[estilos.chip, { borderColor: c.primary, backgroundColor: c.surface }]}>
          <Plus size={14} color={c.primary} />
          <Texto style={{ color: c.primary, fontSize: 12 }}>{alumno.apellidos}, {alumno.nombres}</Texto>
        </Pressable>)}
      </ScrollView>}
    </View>)}
    <Pressable accessibilityRole="button" onPress={() => alCambiar([...grupos, { id: `grupo-${Date.now()}-${grupos.length}`,
      nombre: `Grupo ${grupos.length + 1}`, liderAlumnoId: '', alumnoIds: [] }])}
      style={[estilos.crear, { borderColor: c.primary }]}>
      <Plus size={18} color={c.primary} />
      <Texto style={{ color: c.primary, fontFamily: FUENTE.seminegrita }}>Crear grupo</Texto>
    </Pressable>
    <Texto tono="variante" style={{ fontSize: 12 }}>{disponibles.length} alumno{disponibles.length === 1 ? '' : 's'} sin grupo</Texto>
  </View>;
}

const estilos = StyleSheet.create({
  lista: { gap: 12 },
  grupo: { gap: 10, borderWidth: 1, borderRadius: 16, padding: 14 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nombre: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  integrante: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 10, padding: 10 },
  disponibles: { gap: 8, paddingVertical: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 },
  crear: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderStyle: 'dashed', borderRadius: 10, padding: 10 },
});
