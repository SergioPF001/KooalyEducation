import { useState } from 'react';
import { FiltrosCursos } from '@/componentes/portal/FiltrosCursos';
import { Pildora } from '@/componentes/portal/Pildora';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Cartelera } from '@/componentes/portal/Cartelera';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { useRefrescoAcademico } from '@/componentes/alumno/RefrescoAcademico';
import { Esqueleto, useRefrescoVisible, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useCursosDelHijo, type CursoDelHijo } from '@/datos/apoderado';
import { useHijo } from '@/datos/apoderado/ContextoHijo';
import { rutaCursoHijo } from '@/datos/apoderado/rutas';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * El inicio del apoderado (`HomePage` de padres): la cartelera y los cursos
 * del hijo elegido, con el mismo lenguaje de tarjetas que el alumno pero sin
 * el panel de actividades semanales: desde aquí se entra a cada materia.
 */
export function CursosApoderado() {
  const { hijoId, cargando: cargandoHijos, error: errorHijos, recargar: recargarHijos } = useHijo();
  const { cursos, cargando, refrescando, error, recargar } = useCursosDelHijo(hijoId);
  const [estado, setEstado] = useState<'todos' | 'actuales' | 'finalizados'>('todos');
  const visibles = cursos.filter(curso => estado === 'todos' || (estado === 'finalizados') === curso.finalizado);
  const releyendo = useRefrescoVisible(refrescando);

  useRefrescoAcademico(() => {
    recargarHijos();
    recargar();
  });

  return (
    <View style={estilos.contenido}>
      <EstadoCarga
        cargando={cargando && cursos.length > 0}
        error={errorHijos ?? error}
        recargar={errorHijos ? recargarHijos : recargar}
        que="los cursos"
      />

      {/* Los anuncios del colegio: aparecen solo si hay alguno vigente. */}
      <Cartelera estilo={estilos.cartelera} portal="apoderado" />

      <FiltrosCursos todosActivo={estado === 'todos'} alTodos={() => setEstado('todos')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['todos', 'actuales', 'finalizados'] as const).map(valor => (
            <Pildora key={valor} activa={estado === valor} onPress={() => setEstado(valor)}>
              {valor === 'todos' ? 'Todos' : valor === 'actuales' ? 'En cursada' : 'Finalizados'}
            </Pildora>
          ))}
        </View>
      </FiltrosCursos>
      <View style={estilos.grilla}>
        {cargandoHijos || cargando || releyendo ? (
          <ZonaEsqueleto que="los cursos">
            <View style={{ gap: 20 }}>
              {[0, 1, 2].map(i => (
                <TarjetaCursoEsqueleto key={i} />
              ))}
            </View>
          </ZonaEsqueleto>
        ) : visibles.length === 0 ? (
          <EstadoVacio
            titulo={hijoId ? 'No hay cursos asignados' : 'No hay estudiantes vinculados'}
            descripcion={
              hijoId
                ? 'Los cursos aparecerán aquí cuando se asignen al aula.'
                : 'Cuando el colegio vincule a tus hijos con tu cuenta, vas a ver sus cursos acá.'
            }
          />
        ) : (
          visibles.map(curso => <TarjetaCurso key={curso.id} curso={curso} />)
        )}
      </View>
    </View>
  );
}

/** La tarjeta del alumno, sin «en vivo»: abre el curso de solo lectura. */
function TarjetaCurso({ curso }: { curso: CursoDelHijo }) {
  const { c, oscuro, sombra } = useTema();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={curso.titulo}
      onPress={() => router.push(rutaCursoHijo(curso.id))}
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
        <View style={[estilos.pastilla, { borderColor: c.outlineVariant, backgroundColor: 'transparent' }]}>
          <Texto style={{ fontFamily: FUENTE.normal, fontSize: 12, lineHeight: 14, color: c.onSurfaceVariant }}>
            {curso.finalizado ? 'Finalizado' : 'Cursando'}
          </Texto>
        </View>
      </View>

      <Texto numberOfLines={2} style={estilos.tituloCurso}>
        {curso.titulo}
      </Texto>

      <View style={estilos.progreso}>
        <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 18 }}>
          {curso.finalizado ? 'Completado' : `Cursando ${curso.progreso}%`}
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
        { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface, boxShadow: oscuro ? undefined : sombra.md },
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
  grilla: { gap: 10, paddingTop: 24 },
  tarjeta: { borderRadius: 16, padding: 16, overflow: 'hidden' },
  estado: { minHeight: 20, flexDirection: 'row', alignItems: 'center' },
  pastilla: { minHeight: 20, paddingHorizontal: 9, paddingVertical: 2, borderRadius: 99, borderWidth: 1, justifyContent: 'center' },
  tituloCurso: { paddingTop: 12, fontFamily: FUENTE.media, fontSize: 16, lineHeight: 24 },
  progreso: { gap: 4, paddingTop: 10 },
  barra: { height: 4, borderRadius: 3, overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: 3 },
});
