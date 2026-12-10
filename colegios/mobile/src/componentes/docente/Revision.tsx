import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Clock } from 'lucide-react-native';
import { Avatar } from '@/componentes/portal/Avatar';
import { Buscador } from '@/componentes/portal/Buscador';
import { Hoja } from '@/componentes/portal/Hoja';
import { Texto } from '@/componentes/ui/Texto';
import { NOTA_MAXIMA, type AlumnoRevision, type EstadoRevision } from '@/datos/docente/revision';
import { FUENTE, useTema, type Tema } from '@/tema/tema';

/**
 * Las piezas de la corrección (`TareaRevisionPage` y `EvaluacionRevisionPage`):
 * la cabecera con cuántos van calificados, el selector de alumno, la nota y
 * el paso de un alumno al siguiente.
 */

/** Un tono por estado, el mismo del panel de actividades del inicio. */
export const tonoRevision = (c: Tema['c'], estado: EstadoRevision) =>
  ({
    'Por calificar': { fondo: c.primaryContainer, texto: c.primary },
    Calificado: { fondo: c.successContainer, texto: c.onSuccessContainer },
    'Sin entrega': { fondo: c.errorContainer, texto: c.onErrorContainer },
  })[estado];

export function Estado({ estado, chico = false }: { estado: EstadoRevision; chico?: boolean }) {
  const { c } = useTema();
  const tono = tonoRevision(c, estado);
  return (
    <View style={[chico ? estilos.estadoChico : estilos.estado, { backgroundColor: tono.fondo }]}>
      <Texto style={{ fontFamily: chico ? FUENTE.negrita : FUENTE.seminegrita, fontSize: chico ? 10 : 12, lineHeight: chico ? 16 : 14, color: tono.texto }}>
        {estado}
      </Texto>
    </View>
  );
}

/** El título de la actividad, qué es, y cuántos van calificados. */
export function CabeceraRevision({
  titulo,
  subtitulo,
  calificados,
  total,
  grupal = false,
}: {
  titulo: string;
  subtitulo: string;
  calificados: number;
  total: number;
  grupal?: boolean;
}) {
  const { c } = useTema();
  return (
    <View style={estilos.cabecera}>
      <View style={{ gap: 2 }}>
        <Texto variante="seccion" accessibilityRole="header" style={{ lineHeight: 32 }}>
          {titulo}
        </Texto>
        {subtitulo !== '' && (
          <Texto numberOfLines={2} tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 }}>
            {subtitulo}
          </Texto>
        )}
      </View>
      <View style={[estilos.calificados, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 20 }}>
          {calificados} de {total} {grupal ? 'grupos calificados' : 'estudiantes calificados'}
        </Texto>
      </View>
    </View>
  );
}

const FILTROS = ['Todos', 'Por calificar', 'Calificados', 'Sin entrega'] as const;
type Filtro = (typeof FILTROS)[number];

/**
 * El selector de alumno: las flechas pasan al anterior o al siguiente sin
 * abrir la lista; el centro abre la clase entera, con búsqueda y filtros por
 * estado. En la web es un desplegable; en el teléfono, una hoja.
 */
export function SelectorAlumno({
  alumnos,
  alumno,
  alElegir,
  alAnterior,
  alSiguiente,
  hayAnterior,
  haySiguiente,
  grupal = false,
}: {
  alumnos: AlumnoRevision[];
  alumno: AlumnoRevision;
  alElegir: (alumnoId: string) => void;
  alAnterior: () => void;
  alSiguiente: () => void;
  hayAnterior: boolean;
  haySiguiente: boolean;
  grupal?: boolean;
}) {
  const { c } = useTema();
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>('Todos');
  const [busqueda, setBusqueda] = useState('');

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return alumnos
      .filter((a) => {
        if (filtro === 'Por calificar') return a.estado === 'Por calificar';
        if (filtro === 'Calificados') return a.estado === 'Calificado';
        if (filtro === 'Sin entrega') return a.estado === 'Sin entrega';
        return true;
      })
      .filter((a) => !texto || a.nombre.toLowerCase().includes(texto));
  }, [alumnos, filtro, busqueda]);

  return (
    <View style={[estilos.selector, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
      <Flecha hacia="anterior" alPulsar={alAnterior} deshabilitada={!hayAnterior} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${grupal ? 'Grupo' : 'Alumno'}: ${alumno.nombre}, ${alumno.estado}. Elegir otro`}
        onPress={() => setAbierto(true)}
        style={({ pressed }) => [
          estilos.actual,
          { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface },
        ]}
      >
        <Avatar nombre={alumno.nombre.replace(',', '')} url={alumno.avatar} tamano={28} />
        <Texto numberOfLines={1} style={{ flex: 1, fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 20 }}>
          {alumno.nombre}
        </Texto>
        <Estado estado={alumno.estado} chico />
        <ChevronDown size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
      </Pressable>
      <Flecha hacia="siguiente" alPulsar={alSiguiente} deshabilitada={!haySiguiente} />

      <Hoja visible={abierto} alCerrar={() => setAbierto(false)} titulo={grupal ? 'Grupos de la clase' : 'Alumnos de la clase'} alto="85%">
        <View style={{ gap: 10, paddingBottom: 8 }}>
          <Buscador valor={busqueda} alCambiar={setBusqueda} placeholder={grupal ? 'Buscar grupo…' : 'Buscar alumno…'} relleno />
          <View style={estilos.filtros}>
            {FILTROS.map((f) => {
              const activo = filtro === f;
              return (
                <Pressable
                  key={f}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                  onPress={() => setFiltro(f)}
                  style={[estilos.filtro, { backgroundColor: activo ? c.inverseSurface : c.surfaceContainer }]}
                >
                  <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 16, color: activo ? c.inverseOnSurface : c.onSurfaceVariant }}>
                    {f}
                  </Texto>
                </Pressable>
              );
            })}
          </View>
        </View>
        {visibles.length === 0 ? (
          <Texto tono="variante" style={{ textAlign: 'center', paddingVertical: 24, fontFamily: FUENTE.media }}>
            Nadie coincide con ese filtro.
          </Texto>
        ) : (
          visibles.map((a) => {
            const elegido = a.alumnoId === alumno.alumnoId;
            return (
              <Pressable
                key={a.alumnoId}
                accessibilityRole="radio"
                accessibilityState={{ checked: elegido }}
                onPress={() => {
                  alElegir(a.alumnoId);
                  setAbierto(false);
                }}
                style={({ pressed }) => [estilos.opcion, (pressed || elegido) && { backgroundColor: c.surfaceContainer }]}
              >
                <Avatar nombre={a.nombre.replace(',', '')} url={a.avatar} tamano={32} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Texto numberOfLines={1} style={{ fontFamily: FUENTE.seminegrita, fontSize: 14 }}>
                    {a.nombre}
                  </Texto>
                  <Texto numberOfLines={1} variante="detalle" tono="variante">
                    {a.codigo}
                    {a.nota !== null ? ` · ${a.nota} / ${NOTA_MAXIMA}` : ''}
                  </Texto>
                </View>
                {a.estado === 'Calificado' ? (
                  <Check size={16} strokeWidth={2.5} color={c.success} />
                ) : (
                  <Estado estado={a.estado} chico />
                )}
              </Pressable>
            );
          })
        )}
      </Hoja>
    </View>
  );
}

function Flecha({ hacia, alPulsar, deshabilitada }: { hacia: 'anterior' | 'siguiente'; alPulsar: () => void; deshabilitada: boolean }) {
  const { c } = useTema();
  const Icono = hacia === 'anterior' ? ChevronLeft : ChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hacia === 'anterior' ? 'Alumno anterior' : 'Alumno siguiente'}
      disabled={deshabilitada}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.flecha,
        { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface, opacity: deshabilitada ? 0.4 : 1 },
      ]}
    >
      <Icono size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
    </Pressable>
  );
}

/** La caja de la corrección: el estado del alumno y todo lo que se completa para la nota. */
export function PanelCalificacion({
  titulo,
  estado,
  children,
}: {
  titulo: string;
  estado: EstadoRevision;
  children: ReactNode;
}) {
  const { c, oscuro } = useTema();
  return (
    <View style={[estilos.panel, { borderColor: c.outlineVariant, backgroundColor: oscuro ? c.background : c.surfaceContainerLow }]}>
      <View style={{ gap: 4 }}>
        <View style={estilos.filaPanel}>
          <Texto accessibilityRole="header" style={{ flex: 1, fontFamily: FUENTE.negrita, fontSize: 15, lineHeight: 20 }}>
            {titulo}
          </Texto>
          <Estado estado={estado} />
        </View>
        <Texto variante="detalle" tono="variante">
          Criterio de la nota final: la nota más reciente
        </Texto>
      </View>
      {children}
    </View>
  );
}

/** La nota sobre veinte: el campo grande con la escala al lado. */
export function CampoNota({
  etiqueta,
  valor,
  alCambiar,
  deshabilitado,
  sugerencia,
  autoFocus,
}: {
  etiqueta: string;
  valor: string;
  alCambiar: (texto: string) => void;
  deshabilitado?: boolean;
  /** Lo asegurado, difuminado, mientras el campo está vacío. */
  sugerencia?: string;
  autoFocus?: boolean;
}) {
  const { c } = useTema();
  const [foco, setFoco] = useState(false);
  return (
    <View style={[estilos.nota, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
      <Texto tono="variante" style={estilos.rotuloNota}>
        {etiqueta.toUpperCase()}
      </Texto>
      <View style={estilos.filaNota}>
        <TextInput
          value={valor}
          onChangeText={alCambiar}
          editable={!deshabilitado}
          autoFocus={autoFocus}
          keyboardType="number-pad"
          maxLength={2}
          placeholder={sugerencia ?? '0'}
          placeholderTextColor={sugerencia ? `${c.onSurfaceVariant}73` : c.onSurfaceVariant}
          accessibilityLabel={sugerencia ? `${etiqueta}. Con las de marcar ya tiene ${sugerencia} puntos` : etiqueta}
          onFocus={() => setFoco(true)}
          onBlur={() => setFoco(false)}
          style={[
            estilos.campoNota,
            {
              color: c.onSurface,
              borderColor: foco ? c.primary : c.outlineVariant,
              backgroundColor: c.surfaceContainerLow,
              opacity: deshabilitado ? 0.4 : 1,
            },
          ]}
        />
        <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 24, lineHeight: 32, color: c.onSurfaceVariant }}>/ {NOTA_MAXIMA}</Texto>
      </View>
    </View>
  );
}

/** El comentario opcional para el alumno. */
export function CampoComentario({
  valor,
  alCambiar,
  deshabilitado,
}: {
  valor: string;
  alCambiar: (texto: string) => void;
  deshabilitado?: boolean;
}) {
  const { c } = useTema();
  const [foco, setFoco] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 20 }}>
        Agrega comentarios{' '}
        <Texto tono="variante" style={{ fontSize: 13 }}>
          (opcional)
        </Texto>
      </Texto>
      <TextInput
        value={valor}
        onChangeText={alCambiar}
        editable={!deshabilitado}
        multiline
        placeholder="Ingresa el feedback para el alumno…"
        placeholderTextColor={c.onSurfaceVariant}
        accessibilityLabel="Comentario para el alumno"
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        style={[
          estilos.comentario,
          { color: c.onSurface, borderColor: foco ? c.primary : c.outlineVariant, backgroundColor: c.surface, opacity: deshabilitado ? 0.4 : 1 },
        ]}
      />
    </View>
  );
}

/** El aviso de que la nota no se guardó. */
export function FalloNota() {
  const { c } = useTema();
  return (
    <View accessibilityRole="alert" style={[estilos.fallo, { borderColor: c.error, backgroundColor: c.errorContainer }]}>
      <Texto style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20, color: c.onErrorContainer }}>
        No se pudo guardar la nota. Probá de nuevo.
      </Texto>
    </View>
  );
}

/** El paso entre alumnos: en qué lugar de la lista va y las dos flechas. */
export function PieRevision({
  indice,
  total,
  alAnterior,
  alSiguiente,
}: {
  indice: number;
  total: number;
  alAnterior: () => void;
  alSiguiente: () => void;
}) {
  const { c } = useTema();
  const margenes = useSafeAreaInsets();
  return (
    <View style={[estilos.pie, { borderTopColor: c.outlineVariant, backgroundColor: c.background, paddingBottom: 12 + margenes.bottom }]}>
      <Texto style={{ fontFamily: FUENTE.media, fontSize: 14 }}>
        {total ? indice + 1 : 0} de {total}
      </Texto>
      <View style={[estilos.barra, { backgroundColor: c.surfaceContainer }]}>
        <View style={[estilos.relleno, { width: `${total ? ((indice + 1) / total) * 100 : 0}%`, backgroundColor: c.inverseSurface }]} />
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={indice <= 0}
        onPress={alAnterior}
        style={({ pressed }) => [
          estilos.paso,
          { borderWidth: 1, borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface, opacity: indice <= 0 ? 0.4 : 1 },
        ]}
      >
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14 }}>Anterior</Texto>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={indice >= total - 1}
        onPress={alSiguiente}
        style={({ pressed }) => [
          estilos.paso,
          { backgroundColor: pressed ? c.actionActive : c.action, opacity: indice >= total - 1 ? 0.4 : 1 },
        ]}
      >
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, color: c.onAction }}>Siguiente</Texto>
      </Pressable>
    </View>
  );
}

/** Sin alumnos: todavía cargando o un aula sin matrícula. */
export function SinAlumnos({ cargando }: { cargando: boolean }) {
  const { c } = useTema();
  return (
    <View style={estilos.sinAlumnos}>
      <Clock size={28} strokeWidth={1.5} color={c.onSurfaceVariant} />
      <Texto tono="variante" style={{ textAlign: 'center', fontFamily: FUENTE.media }}>
        {cargando ? 'Cargando la clase…' : 'Esta sección todavía no tiene alumnos matriculados.'}
      </Texto>
    </View>
  );
}

/** Quién entregó y cuándo, sobre lo que entregó. */
export function QuienEntrego({ alumno, detalle }: { alumno: AlumnoRevision; detalle: string }) {
  return (
    <View style={estilos.quien}>
      <Avatar nombre={alumno.nombre.replace(',', '')} url={alumno.avatar} tamano={40} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto numberOfLines={1} style={{ fontFamily: FUENTE.negrita, fontSize: 14, lineHeight: 20 }}>
          {alumno.nombre}
        </Texto>
        <Texto numberOfLines={1} tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 12, lineHeight: 16 }}>
          {detalle}
        </Texto>
      </View>
    </View>
  );
}

/** Lo que el alumno no entregó todavía: el hueco con el reloj. */
export function SinEntrega({ texto }: { texto: string }) {
  const { c } = useTema();
  return (
    <View style={[estilos.sinAlumnos, { minHeight: 180 }]}>
      <Clock size={28} strokeWidth={1.5} color={c.onSurfaceVariant} />
      <Texto tono="variante" style={{ textAlign: 'center', fontFamily: FUENTE.media }}>
        {texto}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { gap: 12 },
  calificados: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 7, borderWidth: 1 },
  estado: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  estadoChico: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  selector: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 16, padding: 10 },
  actual: { flex: 1, minWidth: 0, height: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1 },
  flecha: { width: 36, height: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filtro: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  opcion: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  panel: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 16 },
  filaPanel: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nota: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 8 },
  rotuloNota: { fontFamily: FUENTE.seminegrita, fontSize: 12, letterSpacing: 0.6 },
  filaNota: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  campoNota: {
    width: 84,
    height: 52,
    borderWidth: 1,
    borderRadius: 7,
    textAlign: 'center',
    fontFamily: FUENTE.negrita,
    fontSize: 24,
  },
  comentario: {
    minHeight: 120,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    textAlignVertical: 'top',
    fontFamily: FUENTE.normal,
    fontSize: 14,
    lineHeight: 22,
  },
  fallo: { borderWidth: 1, borderRadius: 10, padding: 12 },
  pie: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12 },
  barra: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: 3 },
  paso: { height: 38, paddingHorizontal: 14, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  sinAlumnos: { minHeight: 280, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  quien: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
