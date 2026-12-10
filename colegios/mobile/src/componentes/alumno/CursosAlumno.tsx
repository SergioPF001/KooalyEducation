import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useRefrescoAcademico } from './RefrescoAcademico';
import { Check, SlidersHorizontal, Video } from 'lucide-react-native';
import { Cartelera } from '@/componentes/portal/Cartelera';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { EtiquetaEnVivo, PuntoLatiendo } from '@/componentes/portal/EnVivo';
import { Hoja } from '@/componentes/portal/Hoja';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useCursosInicio, type CursoInicio } from '@/datos/alumno';
import { rutaCurso } from '@/datos/alumno/rutas';
import { FUENTE, useTema } from '@/tema/tema';

type Modalidad = 'En vivo' | 'Todos';
type Periodo = 'actual' | '2025' | '2024' | 'todos';

const PERIODOS: { valor: Periodo; rotulo: string }[] = [
  { valor: 'actual', rotulo: 'Periodo actual' },
  { valor: '2025', rotulo: 'Año 2025' },
  { valor: '2024', rotulo: 'Año 2024' },
  { valor: 'todos', rotulo: 'Todos los periodos' },
];

const anioDelPeriodo = (periodo: Periodo): number | null =>
  periodo === 'todos' ? null : periodo === 'actual' ? new Date().getFullYear() : Number(periodo);

const esEnVivo = (c: CursoInicio) => c.estado === 'En Vivo';
const estaFinalizado = (c: CursoInicio) => c.estado === 'Terminado' || c.progreso >= 100;

/** El inicio del alumno: cartelera y sus cursos con filtros (`HomePage`). */
export function CursosAlumno() {
  const { c } = useTema();
  const { cursos, cargando, error, recargar } = useCursosInicio();
  const [modalidad, setModalidad] = useState<Modalidad>('Todos');
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [periodo, setPeriodo] = useState<Periodo>('actual');

  const visibles = useMemo(() => {
    const anio = anioDelPeriodo(periodo);
    return cursos
      .filter((curso) => {
        if (modalidad === 'En vivo' && !esEnVivo(curso)) return false;
        if (anio !== null && curso.anio !== anio) return false;
        return true;
      })
      .sort((a, b) => Number(!!b.enVivo) - Number(!!a.enVivo) || a.inscripcion - b.inscripcion);
  }, [cursos, modalidad, periodo]);

  useRefrescoAcademico(recargar);

  return (
    <View style={estilos.contenido}>
      <EstadoCarga
        cargando={cargando && cursos.length > 0}
        error={error}
        recargar={recargar}
        que="tus cursos"
      />

      <Cartelera estilo={estilos.cartelera} portal="alumno" />

      <View style={estilos.filtros}>
        <View style={estilos.grupo}>
          {(['En vivo', 'Todos'] as const).map((opcion) => (
            <Pressable
              key={opcion}
              accessibilityRole="button"
              accessibilityState={{ selected: modalidad === opcion }}
              onPress={() => setModalidad(opcion)}
              style={({ pressed }) => [
                estilos.filtroModalidad,
                {
                  borderColor: modalidad === opcion ? c.primary : 'transparent',
                  backgroundColor:
                    modalidad === opcion
                      ? c.primaryContainer
                      : pressed
                        ? c.surfaceContainerHigh
                        : c.surfaceContainer,
                },
              ]}
            >
              {opcion === 'En vivo' && <PuntoLatiendo color={c.error} />}
              <Texto
                style={{
                  fontFamily: FUENTE.media,
                  fontSize: 13,
                  color: modalidad === opcion ? c.primary : c.onSurface,
                }}
              >
                {opcion}
              </Texto>
            </Pressable>
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filtros de cursos"
          accessibilityHint={`Periodo seleccionado: ${PERIODOS.find((p) => p.valor === periodo)?.rotulo}`}
          onPress={() => setFiltrosAbiertos(true)}
          style={({ pressed }) => [
            estilos.botonFiltros,
            { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface },
          ]}
        >
          <SlidersHorizontal size={17} color={c.onSurface} />
          <Texto style={{ fontFamily: FUENTE.media, fontSize: 13 }}>Filtros</Texto>
        </Pressable>
      </View>

      <Hoja visible={filtrosAbiertos} alCerrar={() => setFiltrosAbiertos(false)} titulo="Filtrar cursos">
        <Texto tono="variante" style={{ marginBottom: 12 }}>
          Periodo
        </Texto>
        {PERIODOS.map((opcion) => (
          <Pressable
            key={opcion.valor}
            accessibilityRole="radio"
            accessibilityState={{ checked: periodo === opcion.valor }}
            onPress={() => {
              setPeriodo(opcion.valor);
              setFiltrosAbiertos(false);
            }}
            style={({ pressed }) => [
              estilos.opcionPeriodo,
              { backgroundColor: pressed || periodo === opcion.valor ? c.surfaceContainer : 'transparent' },
            ]}
          >
            <Texto style={{ flex: 1 }}>{opcion.rotulo}</Texto>
            {periodo === opcion.valor && <Check size={18} color={c.primary} />}
          </Pressable>
        ))}
      </Hoja>

      <View style={estilos.grilla}>
        {cargando && cursos.length === 0 ? (
          <ZonaEsqueleto que="tus cursos">
            <View style={estilos.grilla}>
              {[0, 1, 2].map((i) => (
                <TarjetaCursoEsqueleto key={i} />
              ))}
            </View>
          </ZonaEsqueleto>
        ) : visibles.length === 0 ? (
          <EstadoVacio
            titulo={modalidad === 'En vivo' ? 'No tenés cursos en vivo' : 'No encontramos cursos'}
            descripcion={
              modalidad === 'En vivo'
                ? 'Cuando una clase esté transmitiéndose, vas a poder entrar desde acá.'
                : 'Probá restableciendo los filtros para volver a ver todos tus cursos.'
            }
            accion={modalidad === 'En vivo' ? 'Ver todos los cursos' : 'Restablecer filtros'}
            alAccion={() => {
              setModalidad('Todos');
              setPeriodo('todos');
            }}
          />
        ) : (
          visibles.map((curso) => <TarjetaCurso key={curso.id} curso={curso} />)
        )}
      </View>

    </View>
  );
}

/**
 * Tarjeta de curso: sin borde, la sombra dibuja el canto. En vivo suma el
 * distintivo, el acceso a la reunión y un tinte de marca arriba.
 */
function TarjetaCurso({ curso }: { curso: CursoInicio }) {
  const { c, oscuro, sombra } = useTema();
  const finalizado = estaFinalizado(curso);
  const enVivo = curso.enVivo;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={curso.titulo}
      onPress={() => router.push(rutaCurso(curso.id))}
      style={({ pressed }) => [
        estilos.tarjeta,
        {
          backgroundColor: oscuro ? c.surfaceContainerLow : c.surface,
          boxShadow: oscuro ? undefined : pressed ? sombra.lg : sombra.md,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
        enVivo && {
          experimental_backgroundImage: `linear-gradient(to bottom, ${c.brandA30} 0%, ${c.brandA10} 40%, transparent 66%)`,
        },
      ]}
    >
      <View style={estilos.estado}>
        <View style={estilos.estadoIzquierda}>
          <View
            style={[
              estilos.pastilla,
              { borderColor: c.outlineVariant, backgroundColor: 'transparent' },
            ]}
          >
            <Texto
              style={{
                fontFamily: FUENTE.normal,
                fontSize: 12,
                lineHeight: 14,
                color: c.onSurfaceVariant,
              }}
            >
              {finalizado ? 'Finalizado' : 'Cursando'}
            </Texto>
          </View>
          {enVivo && <EtiquetaEnVivo />}
        </View>
        {enVivo && (
          <Pressable
            accessibilityRole="button"
            disabled={!enVivo.url}
            onPress={() => void Linking.openURL(enVivo.url)}
            style={({ pressed }) => [
              estilos.unirse,
              { backgroundColor: pressed ? c.actionActive : c.action, opacity: enVivo.url ? 1 : 0.5 },
            ]}
          >
            <Video size={13} strokeWidth={2.25} color={c.onAction} />
            <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 12, color: c.onAction }}>Unirte</Texto>
          </Pressable>
        )}
      </View>

      <Texto numberOfLines={2} style={estilos.tituloCurso}>
        {curso.titulo}
      </Texto>

      <View style={estilos.progreso}>
        <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 18 }}>
          {enVivo ? enVivo.franja : finalizado ? 'Completado' : `Cursando ${curso.progreso}%`}
        </Texto>
        <View style={[estilos.barra, { backgroundColor: c.surfaceContainer }]}>
          <View style={[estilos.relleno, { width: `${curso.progreso}%`, backgroundColor: c.action }]} />
        </View>
      </View>

    </Pressable>
  );
}

function TarjetaCursoEsqueleto() {
  const { c, oscuro, sombra } = useTema();
  return (
    <View
      style={[
        estilos.tarjeta,
        {
          backgroundColor: oscuro ? c.surfaceContainerLow : c.surface,
          boxShadow: oscuro ? undefined : sombra.md,
        },
      ]}
    >
      <Esqueleto ancho={76} alto={20} radio={10} />
      <View style={{ gap: 6, paddingTop: 10 }}>
        <Esqueleto ancho="85%" alto={18} />
        <Esqueleto ancho="55%" alto={18} />
      </View>
      <View style={estilos.progreso}>
        <Esqueleto ancho={112} alto={12} />
        <Esqueleto ancho="100%" alto={4} radio={2} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenido: { gap: 0 },
  cartelera: { marginTop: 20, marginBottom: 4 },
  pestanas: { flexDirection: 'row', borderBottomWidth: 1 },
  pestana: { paddingHorizontal: 12, paddingBottom: 12, borderBottomWidth: 2, marginBottom: -1 },
  filtros: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  botonFiltros: {
    minHeight: 36,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  filtroModalidad: {
    minHeight: 36,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  opcionPeriodo: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 12,
  },
  grupo: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  divisor: { width: 1, height: 20, marginHorizontal: 4 },
  grilla: { gap: 10, paddingTop: 24 },
  tarjeta: { borderRadius: 16, padding: 16, overflow: 'hidden' },
  estado: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  estadoIzquierda: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  pastilla: { minHeight: 20, paddingHorizontal: 9, paddingVertical: 2, borderRadius: 99, borderWidth: 1, justifyContent: 'center' },
  unirse: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 7,
  },
  tituloCurso: { paddingTop: 12, fontFamily: FUENTE.media, fontSize: 16, lineHeight: 24 },
  progreso: { gap: 4, paddingTop: 10 },
  barra: { height: 4, borderRadius: 3, overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: 3 },
});
