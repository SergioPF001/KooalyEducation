import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Clock } from 'lucide-react-native';
import { Avatar } from '@/componentes/portal/Avatar';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Esqueleto, useRefrescoVisible, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import {
  partirVencimiento,
  porPrioridad,
  textoCierre,
  type Actividad,
  type ActividadEstado,
} from '@/datos/alumno/actividades';
import { useActividades, useAhora, useHorario } from '@/datos/alumno';
import { FUENTE, useTema } from '@/tema/tema';
import { useRefrescoAcademico } from './RefrescoAcademico';

const FILTROS: { id: string; rotulo: string; estados: ActividadEstado[]; vacio: string }[] = [
  {
    id: 'pendientes',
    rotulo: 'Pendientes',
    estados: ['Por vencer', 'Pendiente'],
    vacio: 'No tienes tareas pendientes por ahora.',
  },
  {
    id: 'programadas',
    rotulo: 'Programadas',
    estados: ['Programado'],
    vacio: 'No hay tareas programadas todavía.',
  },
  { id: 'vencidas', rotulo: 'Vencidas', estados: ['Sin entregar'], vacio: 'No tienes tareas vencidas.' },
  {
    id: 'entregadas',
    rotulo: 'Entregadas',
    estados: ['Entregado', 'Calificado'],
    vacio: 'Todavía no has entregado ninguna tarea.',
  },
];

export function TareasAlumno() {
  const { c } = useTema();
  const { actividades, cargando, refrescando, error, recargar } = useActividades();
  const { cursos } = useHorario();
  const ahora = useAhora();
  const [filtro, setFiltro] = useState('pendientes');
  const seleccion = FILTROS.find((f) => f.id === filtro) ?? FILTROS[0]!;
  const visibles = useMemo(
    () => porPrioridad(actividades.filter((a) => seleccion.estados.includes(a.estado))),
    [actividades, seleccion],
  );
  const enGris = useRefrescoVisible(refrescando) || (cargando && actividades.length === 0);
  useRefrescoAcademico(recargar);

  return (
    <View style={s.contenido}>
      {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="tus tareas" />}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filtros}>
        {FILTROS.map((f) => (
          <Pressable
            key={f.id}
            accessibilityRole="button"
            accessibilityState={{ selected: filtro === f.id }}
            onPress={() => setFiltro(f.id)}
            style={({ pressed }) => [
              s.filtro,
              {
                borderColor: filtro === f.id ? c.primary : 'transparent',
                backgroundColor:
                  filtro === f.id
                    ? c.primaryContainer
                    : pressed
                      ? c.surfaceContainerHigh
                      : c.surfaceContainer,
              },
            ]}
          >
            <Texto
              style={{
                fontFamily: FUENTE.media,
                fontSize: 12,
                color: filtro === f.id ? c.primary : c.onSurface,
              }}
            >
              {f.rotulo}
            </Texto>
          </Pressable>
        ))}
      </ScrollView>
      <Texto
        accessibilityRole="header"
        style={{ fontFamily: FUENTE.seminegrita, fontSize: 23, lineHeight: 32 }}
      >
        {seleccion.rotulo}
      </Texto>
      <View style={s.lista}>
        {enGris ? (
          <ZonaEsqueleto que="tus tareas">
            <View style={s.lista}>
              {[0, 1, 2].map((i) => (
                <View
                  key={i}
                  style={[s.tarjeta, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}
                >
                  <View style={[s.fecha, { backgroundColor: c.surfaceContainer }]}>
                    <Esqueleto ancho={26} alto={28} />
                    <Esqueleto ancho={30} alto={12} />
                  </View>
                  <View style={s.cuerpo}>
                    <Esqueleto ancho={88} alto={22} radio={12} />
                    <Esqueleto ancho="90%" alto={23} />
                    <Esqueleto ancho="65%" alto={16} />
                    <Esqueleto ancho="60%" alto={16} />
                  </View>
                </View>
              ))}
            </View>
          </ZonaEsqueleto>
        ) : visibles.length === 0 ? (
          <EstadoVacio
            titulo="No hay tareas en esta sección"
            descripcion={seleccion.vacio}
            accion="Volver a cargar"
            alAccion={recargar}
          />
        ) : (
          visibles.map((actividad) => (
            <TarjetaActividad
              key={actividad.id}
              actividad={actividad}
              docente={
                cursos.find((curso) => curso.id === actividad.asignacionId)?.profesor ?? 'Docente a cargo'
              }
              ahora={ahora}
            />
          ))
        )}
      </View>
    </View>
  );
}

const ROTULO_ESTADO: Record<ActividadEstado, string> = {
  Pendiente: 'Pendiente',
  'Por vencer': 'Por vencer',
  Programado: 'Programada',
  'Sin entregar': 'Vencida',
  Entregado: 'Entregada',
  Calificado: 'Calificada',
};

function TarjetaActividad({
  actividad,
  docente,
  ahora,
}: {
  actividad: Actividad;
  docente: string;
  ahora: Date;
}) {
  const { c } = useTema();
  const { dia, mes, hora } = partirVencimiento(actividad.vence);
  const fecha =
    actividad.estado === 'Programado' && actividad.abre
      ? textoCierre(actividad.abre, ahora).replace('Cierra', 'Abre').replace('Cerró', 'Abrió')
      : textoCierre(actividad.vence, ahora);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={actividad.titulo}
      onPress={() => router.push(actividad.ruta)}
      style={({ pressed }) => [
        s.tarjeta,
        { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainerLow : c.surface },
      ]}
    >
      <View style={[s.fecha, { backgroundColor: c.surfaceContainer }]}>
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 28, lineHeight: 38 }}>{dia}</Texto>
        <Texto tono="variante" style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, letterSpacing: 1.3 }}>
          {mes}
        </Texto>
      </View>
      <View style={s.cuerpo}>
        <View style={s.etiquetas}>
          <View style={[s.etiqueta, { backgroundColor: c.surfaceContainer }]}>
            <Texto tono="variante" style={{ fontSize: 11 }}>
              {fecha}
            </Texto>
          </View>
          <View style={[s.etiqueta, { borderWidth: 1, borderColor: c.outlineVariant }]}>
            <Texto tono="variante" style={{ fontSize: 11 }}>
              {ROTULO_ESTADO[actividad.estado]}
            </Texto>
          </View>
        </View>
        <Texto numberOfLines={2} style={{ fontFamily: FUENTE.seminegrita, fontSize: 17, lineHeight: 25 }}>
          {actividad.titulo}
        </Texto>
        <View style={s.fila}>
          <Avatar nombre={docente} tamano={22} />
          <Texto tono="variante" numberOfLines={1} style={s.meta}>
            {docente} · {actividad.curso}
          </Texto>
        </View>
        <View style={s.fila}>
          <Clock size={15} color={c.onSurfaceVariant} />
          <Texto tono="variante" numberOfLines={2} style={s.meta}>
            {hora} · {actividad.tipo}
          </Texto>
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  contenido: { paddingTop: 20, gap: 18 },
  filtros: { gap: 5, paddingVertical: 2 },
  filtro: {
    minHeight: 38,
    paddingHorizontal: 8,
    borderRadius: 99,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lista: { gap: 12 },
  tarjeta: { flexDirection: 'row', borderWidth: 1, borderRadius: 16, overflow: 'hidden', minHeight: 158 },
  fecha: { width: 66, alignItems: 'center', justifyContent: 'center', gap: 4 },
  cuerpo: { flex: 1, minWidth: 0, padding: 14, gap: 10 },
  etiquetas: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  etiqueta: { borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { flex: 1, fontSize: 12, lineHeight: 18 },
});
