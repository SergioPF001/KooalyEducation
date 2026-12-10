import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '@/api/endpoints';
import { ArchivoBloque, Bloque, TextoConEnlaces } from '@/componentes/curso/Contenido';
import { MarcoPieza, PiezaNoDisponible } from '@/componentes/curso/Marco';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useContextoCurso } from '@/datos/alumno/ContextoCurso';
import { bloquesDeAnuncio, useAnuncio } from '@/datos/alumno/curso';
import { FUENTE, useTema } from '@/tema/tema';

/** Un aviso del docente (`VisorAnuncio`): abrirlo es leerlo. */
export default function VisorAnuncio() {
  const { anuncioId } = useLocalSearchParams<{ anuncioId: string }>();
  return (
    <MarcoPieza pieza={{ tipo: 'anuncio', id: anuncioId }}>
      <Anuncio key={anuncioId} anuncioId={anuncioId} />
    </MarcoPieza>
  );
}

function Anuncio({ anuncioId }: { anuncioId: string }) {
  const { c } = useTema();
  const { curso, asignacionId, cargando, recargarAnuncios } = useContextoCurso();
  const resumen = useMemo(
    () => curso.plan.flatMap((i) => (i.tipo === 'anuncio' ? [i.anuncio] : [])).find((a) => a.id === anuncioId),
    [curso.plan, anuncioId],
  );
  const detalle = useAnuncio(resumen ? anuncioId : null, asignacionId);
  const anuncio = detalle.datos;

  /* Una sola marca por aviso abierto; después se relee solo el índice. */
  const marcado = useRef(false);
  useEffect(() => {
    if (!anuncio || anuncio.leido || marcado.current) return;
    marcado.current = true;
    void api.marcarAnuncioLeido(anuncio.id).then(recargarAnuncios, () => {
      marcado.current = false;
    });
  }, [anuncio, recargarAnuncios]);

  if (!resumen) {
    return cargando ? <Esqueletos /> : <PiezaNoDisponible que="el anuncio" />;
  }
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
    <View style={[estilos.articulo, { gap: 12 }]}>
      <View style={[estilos.chip, { backgroundColor: c.surfaceContainer }]}>
        <Texto style={[estilos.textoChip, { color: c.onSurfaceVariant }]}>ANUNCIO DEL DOCENTE</Texto>
      </View>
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
  articulo: { padding: 16 },
  chip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  textoChip: { fontFamily: FUENTE.negrita, fontSize: 10, lineHeight: 14, letterSpacing: 1 },
  titulo: { fontFamily: FUENTE.negrita, fontSize: 20, lineHeight: 30 },
});
