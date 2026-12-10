import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '@/api/endpoints';
import { Bloque } from '@/componentes/curso/Contenido';
import { MarcoPieza, PiezaNoDisponible } from '@/componentes/curso/Marco';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useContextoCurso } from '@/datos/alumno/ContextoCurso';
import { leccionesDe, useLeccion } from '@/datos/alumno/curso';
import { FUENTE, useTema } from '@/tema/tema';

/** Una lección (`VisorLeccion`): el rótulo del bimestre, el título y el cuerpo. */
export default function VisorLeccion() {
  const { leccionId } = useLocalSearchParams<{ leccionId: string }>();
  return (
    <MarcoPieza pieza={{ tipo: 'leccion', id: leccionId }}>
      <Leccion key={leccionId} leccionId={leccionId} />
    </MarcoPieza>
  );
}

function Leccion({ leccionId }: { leccionId: string }) {
  const { c } = useTema();
  const { curso, asignacionId, cargando, recargarTemario } = useContextoCurso();
  const leccion = useMemo(() => leccionesDe(curso.plan).find((l) => l.id === leccionId), [curso.plan, leccionId]);
  const cuerpo = useLeccion(leccion?.id ?? null, asignacionId);

  /* Abrir un material que cargó bien equivale a leerlo: queda marcado en el
     servidor y el anillo del módulo avanza. */
  const marcado = useRef(false);
  useEffect(() => {
    if (!leccion || leccion.estado === 'completada' || cuerpo.cargando || cuerpo.error || cuerpo.contenido.length === 0 || marcado.current) {
      return;
    }
    marcado.current = true;
    void api.marcarLeccion(leccion.id, 'completada').then(recargarTemario, () => {
      marcado.current = false;
    });
  }, [leccion, cuerpo.cargando, cuerpo.error, cuerpo.contenido.length, recargarTemario]);

  if (!leccion) {
    return cargando ? <LectorEsqueleto /> : <PiezaNoDisponible que="la lección" />;
  }

  return (
    <View style={estilos.articulo}>
      <View style={[estilos.unidad, { backgroundColor: c.surfaceContainer }]}>
        <Texto numberOfLines={1} style={[estilos.textoUnidad, { color: c.onSurfaceVariant }]}>
          {leccion.unidad.toUpperCase()}
        </Texto>
      </View>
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
            descripcion="Puede que el docente aún esté preparando el material. Volvé a cargar para comprobar si ya está disponible."
            accion="Volver a cargar"
            alAccion={cuerpo.recargar}
          />
        ) : (
          cuerpo.contenido.map((bloque, i) => <Bloque key={i} bloque={bloque} vistaPrevia />)
        )}
      </View>
    </View>
  );
}

export function LectorEsqueleto() {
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
  articulo: { gap: 8 },
  unidad: { alignSelf: 'flex-start', maxWidth: '100%', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 8 },
  textoUnidad: { fontFamily: FUENTE.negrita, fontSize: 10, lineHeight: 14, letterSpacing: 1 },
  titulo: { fontFamily: FUENTE.negrita, fontSize: 26, lineHeight: 36 },
  cuerpo: { gap: 15, paddingTop: 15 },
});
