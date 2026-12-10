import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { EtiquetaPieza, MarcoPiezaHijo, PiezaNoDisponibleHijo } from '@/componentes/apoderado/Curso';
import { Bloque } from '@/componentes/curso/Contenido';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { leccionesDe, useLeccion } from '@/datos/alumno/curso';
import { useCursoHijo } from '@/datos/apoderado/curso';
import { FUENTE } from '@/tema/tema';

/**
 * Una lección (`LecturaLeccion` de padres): el mismo cuerpo que lee el
 * alumno. Abrirla no la marca como leída: el avance es del estudiante.
 */
export default function LeccionHijo() {
  const { leccionId } = useLocalSearchParams<{ leccionId: string }>();
  return (
    <MarcoPiezaHijo pieza={{ tipo: 'leccion', id: leccionId }}>
      <Leccion key={leccionId} leccionId={leccionId} />
    </MarcoPiezaHijo>
  );
}

function Leccion({ leccionId }: { leccionId: string }) {
  const { curso, asignacionId, cargando } = useCursoHijo();
  const leccion = useMemo(() => leccionesDe(curso.plan).find((l) => l.id === leccionId), [curso.plan, leccionId]);
  const cuerpo = useLeccion(leccion?.id ?? null, asignacionId);

  if (!leccion) return cargando ? <LectorEsqueleto /> : <PiezaNoDisponibleHijo que="la lección" />;

  return (
    <View style={estilos.articulo}>
      <EtiquetaPieza>{leccion.unidad}</EtiquetaPieza>
      <Texto accessibilityRole="header" style={estilos.titulo}>
        {leccion.titulo}
      </Texto>
      <View style={estilos.cuerpo}>
        {cuerpo.error && cuerpo.contenido.length === 0 ? (
          <EstadoCarga cargando={false} error={cuerpo.error} recargar={cuerpo.recargar} que="la lección" />
        ) : cuerpo.cargando && cuerpo.contenido.length === 0 ? (
          <ZonaEsqueleto que="la lección">
            <View style={{ gap: 15 }}>
              <LineasEsqueleto lineas={4} />
              <Esqueleto ancho="100%" alto={160} radio={12} />
              <LineasEsqueleto lineas={3} />
            </View>
          </ZonaEsqueleto>
        ) : cuerpo.contenido.length === 0 ? (
          <EstadoVacio
            titulo="Este material todavía no tiene contenido"
            descripcion="El docente aún no agregó contenido a esta lección."
          />
        ) : (
          cuerpo.contenido.map((bloque, i) => <Bloque key={i} bloque={bloque} vistaPrevia />)
        )}
      </View>
    </View>
  );
}

function LectorEsqueleto() {
  return (
    <ZonaEsqueleto que="el material">
      <View style={[estilos.articulo, { gap: 12 }]}>
        <Esqueleto ancho={140} alto={20} radio={10} />
        <Esqueleto ancho="80%" alto={24} />
        <LineasEsqueleto lineas={5} />
      </View>
    </ZonaEsqueleto>
  );
}

const estilos = StyleSheet.create({
  articulo: { padding: 16, gap: 8 },
  titulo: { fontFamily: FUENTE.negrita, fontSize: 20, lineHeight: 30 },
  cuerpo: { gap: 15, paddingTop: 7 },
});
