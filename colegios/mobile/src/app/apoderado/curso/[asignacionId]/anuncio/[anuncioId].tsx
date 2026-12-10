import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { EtiquetaPieza, MarcoPiezaHijo, PiezaNoDisponibleHijo } from '@/componentes/apoderado/Curso';
import { ArchivoBloque, Bloque, TextoConEnlaces } from '@/componentes/curso/Contenido';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { bloquesDeAnuncio, useAnuncio } from '@/datos/alumno/curso';
import { useCursoHijo } from '@/datos/apoderado/curso';
import { FUENTE } from '@/tema/tema';

/** Un aviso del docente al curso (`LecturaAnuncio` de padres). */
export default function AnuncioHijo() {
  const { anuncioId } = useLocalSearchParams<{ anuncioId: string }>();
  return (
    <MarcoPiezaHijo pieza={{ tipo: 'anuncio', id: anuncioId }}>
      <Anuncio key={anuncioId} anuncioId={anuncioId} />
    </MarcoPiezaHijo>
  );
}

function Anuncio({ anuncioId }: { anuncioId: string }) {
  const { curso, asignacionId, cargando } = useCursoHijo();
  const resumen = useMemo(
    () => curso.plan.flatMap((i) => (i.tipo === 'anuncio' ? [i.anuncio] : [])).find((a) => a.id === anuncioId),
    [curso.plan, anuncioId],
  );
  const detalle = useAnuncio(resumen ? anuncioId : null, asignacionId);
  const anuncio = detalle.datos;

  if (!resumen) return cargando ? <Esqueletos /> : <PiezaNoDisponibleHijo que="el anuncio" />;
  if (detalle.error && !anuncio) {
    return (
      <View style={estilos.articulo}>
        <EstadoCarga cargando={false} error={detalle.error} recargar={detalle.recargar} que="el anuncio" />
      </View>
    );
  }
  if (!anuncio) return <Esqueletos />;

  const bloques = bloquesDeAnuncio(anuncio.cuerpo);

  return (
    <View style={estilos.articulo}>
      <EtiquetaPieza>Anuncio del docente</EtiquetaPieza>
      <Texto accessibilityRole="header" style={estilos.titulo}>
        {anuncio.titulo}
      </Texto>
      <Texto tono="variante" style={{ fontSize: 13 }}>
        Publicado el {resumen.fecha}
      </Texto>
      {bloques.length === 0 ? (
        <EstadoVacio titulo="Este anuncio no tiene contenido" descripcion="El docente lo publicó sin texto ni adjuntos." />
      ) : (
        bloques.map((b, i) =>
          b.tipo === 'texto' ? (
            <TextoConEnlaces key={`t-${i}`} texto={b.texto} />
          ) : b.tipo === 'imagen' ? (
            <Bloque key={b.archivoId} bloque={{ tipo: 'imagen', archivoId: b.archivoId, alt: b.nombre }} />
          ) : (
            <ArchivoBloque key={b.archivoId} archivoId={b.archivoId} nombre={b.nombre} peso={b.peso} />
          ),
        )
      )}
    </View>
  );
}

function Esqueletos() {
  return (
    <ZonaEsqueleto que="el anuncio">
      <View style={[estilos.articulo, { gap: 12 }]}>
        <Esqueleto ancho={150} alto={20} radio={10} />
        <Esqueleto ancho="70%" alto={24} />
        <LineasEsqueleto lineas={4} />
      </View>
    </ZonaEsqueleto>
  );
}

const estilos = StyleSheet.create({
  articulo: { padding: 16, gap: 12 },
  titulo: { fontFamily: FUENTE.negrita, fontSize: 20, lineHeight: 30 },
});
