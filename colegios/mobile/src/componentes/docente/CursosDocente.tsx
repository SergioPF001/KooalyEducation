import { FiltrosCursos } from '@/componentes/portal/FiltrosCursos';
import { useAhora, useClasesEnVivo } from '@/datos/docente';
import { rutaClase } from '@/datos/docente/rutas';
import { useRefrescoAcademico } from '@/componentes/alumno/RefrescoAcademico';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Users } from 'lucide-react-native';
import { Cartelera } from '@/componentes/portal/Cartelera';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Pildora } from '@/componentes/portal/Pildora';
import { Selector } from '@/componentes/portal/Selector';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { estaFinalizado, useCursos, type CursoDocente } from '@/datos/docente';
import { FUENTE, useTema } from '@/tema/tema';

type Avance = 'En dictado' | 'Finalizado';
type Periodo = 'actual' | '2025' | '2024' | 'todos';

const PERIODOS: { valor: Periodo; rotulo: string }[] = [
  { valor: 'actual', rotulo: 'Periodo actual' },
  { valor: '2025', rotulo: 'Año 2025' },
  { valor: '2024', rotulo: 'Año 2024' },
  { valor: 'todos', rotulo: 'Todos los periodos' },
];

/** «Periodo actual» resuelve contra el año en curso: no hay que tocar la lista cada enero. */
const anioDelPeriodo = (periodo: Periodo): number | null =>
  periodo === 'todos' ? null : periodo === 'actual' ? new Date().getFullYear() : Number(periodo);

/** El inicio del docente: cartelera, sus clases con filtros y las actividades (`HomePage`). */
export function CursosDocente() {
  const { cursos, cargando, error, recargar } = useCursos();
  /* Las píldoras se apagan al volver a pulsarlas: `null` es «sin filtrar». */
  const [avance, setAvance] = useState<Avance | null>(null);
  const [enVivo, setEnVivo] = useState(false);
  const ahora = useAhora();
  const clases = useClasesEnVivo();
  const [periodo, setPeriodo] = useState<Periodo>('actual');

  const visibles = useMemo(() => {
    const anio = anioDelPeriodo(periodo);
    return cursos.filter(curso => {
      if (
        enVivo &&
        !clases.datos?.some(
          clase =>
            clase.asignacionId === curso.id && new Date(clase.iniciaEn) <= ahora && new Date(clase.terminaEn) > ahora
        )
      )
        return false;
      if (avance === 'En dictado' && estaFinalizado(curso)) return false;
      if (avance === 'Finalizado' && !estaFinalizado(curso)) return false;
      if (anio !== null && curso.anio !== anio) return false;
      return true;
    });
  }, [cursos, avance, periodo, enVivo, clases.datos, ahora]);

  useRefrescoAcademico(recargar);

  const alternar = (valor: Avance) => setAvance(actual => (actual === valor ? null : valor));

  return (
    <View style={estilos.contenido}>
      <EstadoCarga cargando={cargando && cursos.length > 0} error={error} recargar={recargar} que="tus clases" />

      <Cartelera estilo={estilos.cartelera} portal="docente" />

      <FiltrosCursos enVivo={enVivo} alEnVivo={setEnVivo}>
        <Texto tono="variante" style={{ marginBottom: 12 }}>
          Estado del curso
        </Texto>
        <View style={estilos.grupo}>
          <Pildora activa={avance === null} onPress={() => setAvance(null)}>
            Todos
          </Pildora>
          <Pildora activa={avance === 'En dictado'} onPress={() => alternar('En dictado')}>
            En dictado
          </Pildora>
          <Pildora activa={avance === 'Finalizado'} onPress={() => alternar('Finalizado')}>
            Finalizado
          </Pildora>
        </View>
        <View style={{ marginTop: 20 }}>
          <Selector etiqueta="Periodo" titulo="Periodo" valor={periodo} opciones={PERIODOS} alElegir={setPeriodo} />
        </View>
      </FiltrosCursos>

      <View style={estilos.grilla}>
        {cargando && cursos.length === 0 ? (
          <ZonaEsqueleto que="tus clases">
            <View style={estilos.grilla}>
              {[0, 1, 2].map(i => (
                <TarjetaCursoEsqueleto key={i} />
              ))}
            </View>
          </ZonaEsqueleto>
        ) : visibles.length === 0 ? (
          <EstadoVacio
            titulo="No encontramos cursos"
            descripcion="Probá restableciendo los filtros para volver a ver todas tus clases."
            accion="Restablecer filtros"
            alAccion={() => {
              setEnVivo(false);
              setAvance(null);
              setPeriodo('todos');
            }}
          />
        ) : (
          visibles.map(curso => <TarjetaCurso key={curso.id} curso={curso} />)
        )}
      </View>
    </View>
  );
}

/**
 * La tarjeta de curso, con la anatomía de la del alumno: lo que allá es
 * «quién dicta el curso» acá es «a quiénes se lo dicta».
 */
function TarjetaCurso({ curso }: { curso: CursoDocente }) {
  const { c, oscuro, sombra } = useTema();
  const finalizado = estaFinalizado(curso);

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${curso.titulo}, ${curso.aula}`}
      onPress={() => router.push(rutaClase(curso.id))}
      style={({ pressed }) => [
        estilos.tarjeta,
        {
          backgroundColor: oscuro ? c.surfaceContainerLow : c.surface,
          boxShadow: oscuro ? undefined : pressed ? sombra.lg : sombra.md,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      <View style={estilos.estado}>
        <View style={[estilos.pastilla, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 14, color: c.onSurfaceVariant }}>
            {finalizado ? 'Finalizado' : 'En dictado'}
          </Texto>
        </View>
      </View>

      <Texto numberOfLines={2} style={estilos.tituloCurso}>
        {curso.titulo}
      </Texto>

      <View style={estilos.progreso}>
        <Texto style={{ fontFamily: FUENTE.media, fontSize: 12, lineHeight: 16 }}>
          {finalizado ? 'Completado' : `Dictado ${curso.progreso}%`}
        </Texto>
        <View style={[estilos.barra, { backgroundColor: c.surfaceContainer }]}>
          <View style={[estilos.relleno, { width: `${curso.progreso}%`, backgroundColor: c.action }]} />
        </View>
      </View>

      <View style={[estilos.pie, { borderTopColor: c.outlineVariant }]}>
        <Users size={16} strokeWidth={1.33} color={c.onSurfaceVariant} />
        <Texto
          numberOfLines={1}
          tono="variante"
          style={{ fontFamily: FUENTE.media, fontSize: 14, lineHeight: 21, flex: 1 }}
        >
          {curso.matriculados} alumnos · {curso.aula} · {curso.horario}
        </Texto>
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
        { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface, boxShadow: oscuro ? undefined : sombra.md },
      ]}
    >
      <Esqueleto ancho={96} alto={26} radio={13} />
      <View style={{ gap: 6, paddingTop: 10 }}>
        <Esqueleto ancho="85%" alto={18} />
        <Esqueleto ancho="55%" alto={18} />
      </View>
      <View style={estilos.progreso}>
        <Esqueleto ancho={112} alto={12} />
        <Esqueleto ancho="100%" alto={6} radio={3} />
      </View>
      <View style={[estilos.pie, { borderTopColor: c.outlineVariant }]}>
        <Esqueleto ancho={16} alto={16} radio={8} />
        <Esqueleto ancho={180} alto={14} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenido: { gap: 0 },
  cartelera: { marginTop: 20, marginBottom: 4 },
  pestanas: { flexDirection: 'row', borderBottomWidth: 1 },
  pestana: { paddingHorizontal: 12, paddingBottom: 12, borderBottomWidth: 2, marginBottom: -1 },
  filtros: { marginTop: 20, gap: 12 },
  grupo: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  grilla: { gap: 20, paddingTop: 32 },
  tarjeta: { borderRadius: 24, padding: 16, overflow: 'hidden' },
  estado: { minHeight: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pastilla: { height: 26, paddingHorizontal: 12, borderRadius: 13, borderWidth: 1, justifyContent: 'center' },
  tituloCurso: { paddingTop: 10, fontFamily: FUENTE.seminegrita, fontSize: 18, lineHeight: 23.4 },
  progreso: { gap: 10, paddingTop: 20 },
  barra: { height: 6, borderRadius: 3, overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: 3 },
  pie: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 24, paddingTop: 18, borderTopWidth: 1 },
});
