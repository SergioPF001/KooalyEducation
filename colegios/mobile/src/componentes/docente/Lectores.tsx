import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Users } from 'lucide-react-native';
import { ArchivoBloque, Bloque } from '@/componentes/curso/Contenido';
import { FichaArchivo } from '@/componentes/portal/Archivos';
import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import {
  ESTILO_ACTIVIDAD,
  ESTILO_CONTENIDO,
  type Actividad,
  type Bimestre,
  type BloqueEditable,
  type Contenido,
  type CursoAnuncio,
} from '@/datos/docente/material/tipos';
import { useRotuloPeriodo } from '@/datos/periodos';
import { FUENTE, useTema } from '@/tema/tema';
import { BotonLector, CabeceraLector, MenuEstado } from './material/piezas';

/**
 * Los lectores del panel derecho de `CursoMaterialPage`: lo que ve el
 * docente de una clase, una actividad o un aviso, con sus acciones —el
 * menú de visibilidad, «Editar» y, en las actividades, «Calificar»—.
 */

/**
 * Un bloque del cuerpo tal como lo va a leer el alumno: con su mismo lector.
 * `vistaPrevia`, como en la lección del alumno, solo en el material de clase.
 */
export function BloqueLeido({ bloque, vistaPrevia = false }: { bloque: BloqueEditable; vistaPrevia?: boolean }) {
  if (bloque.tipo === 'texto') return <Bloque bloque={{ tipo: 'parrafo', texto: bloque.texto, html: bloque.html }} />;
  if ('url' in bloque) {
    return <Bloque bloque={{ tipo: bloque.tipo, url: bloque.url, titulo: bloque.titulo || bloque.url }} />;
  }
  if (bloque.tipo === 'imagen') {
    return (
      <Bloque
        bloque={{ tipo: 'imagen', archivoId: bloque.archivoId || undefined, alt: bloque.nombre, pie: bloque.pie }}
      />
    );
  }
  return (
    <ArchivoBloque archivoId={bloque.archivoId} nombre={bloque.nombre} peso={bloque.peso} vistaPrevia={vistaPrevia} />
  );
}

function Identidad({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Texto accessibilityRole="header" style={estilos.titulo}>
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

function Subtitulo({ children, medio = true }: { children: ReactNode; medio?: boolean }) {
  return (
    <Texto tono="variante" style={{ fontFamily: medio ? FUENTE.media : FUENTE.normal, fontSize: 13, lineHeight: 20 }}>
      {children}
    </Texto>
  );
}

export function LectorContenido({
  contenido,
  bimestre,
  cargando,
}: {
  contenido: Contenido;
  bimestre: Bimestre;
  cargando: boolean;
}) {
  const { singular } = useRotuloPeriodo();
  const { label } = ESTILO_CONTENIDO[contenido.tipo];
  return (
    <View style={estilos.articulo}>
      <Identidad titulo={contenido.titulo}>
        <Subtitulo>
          {label} · {singular} {bimestre.numero} — {bimestre.titulo}
        </Subtitulo>
      </Identidad>

      {/* El cuerpo como lo va a leer el alumno: cada pieza donde se la puso. */}
      {cargando && contenido.bloques.length === 0 ? (
        <ZonaEsqueleto que="la clase">
          <View style={{ gap: 15 }}>
            <LineasEsqueleto lineas={4} />
            <Esqueleto ancho="100%" alto={160} radio={12} />
            <LineasEsqueleto lineas={3} />
          </View>
        </ZonaEsqueleto>
      ) : contenido.bloques.length === 0 ? (
        <Texto tono="variante" style={{ lineHeight: 24 }}>
          Esta clase todavía no tiene contenido. Pulsá «Editar» para componerlo.
        </Texto>
      ) : (
        <View style={{ gap: 20 }}>
          {contenido.bloques.map(bloque => (
            <BloqueLeido key={bloque.clave} bloque={bloque} vistaPrevia />
          ))}
        </View>
      )}
    </View>
  );
}

/** Acciones del material siempre visibles, como en su editor. */
export function AccionesContenido({
  publicado,
  alEditar,
  alCambiarEstado,
}: {
  publicado: boolean;
  alEditar: () => void;
  alCambiarEstado: (publicado: boolean) => void;
}) {
  const { c } = useTema();
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderTopColor: c.outlineVariant,
        backgroundColor: c.background,
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: bottom + 12,
      }}
    >
      <CabeceraLector
        compacto
        estado={publicado ? 'Publicado' : 'Borrador'}
        publicado={publicado}
        menu={<MenuEstado publicado={publicado} alCambiar={alCambiarEstado} />}
      >
        <BotonLector rotulo="Editar" principal alPulsar={alEditar} style={{ flex: 1, minHeight: 44 }} />
      </CabeceraLector>
    </View>
  );
}

/** La rejilla de datos de la actividad, con separadores entre celdas. */
function Metadatos({ datos }: { datos: { rotulo: string; valor: string }[] }) {
  const { c } = useTema();
  return (
    <View style={[estilos.metadatos, { borderColor: c.outlineVariant }]}>
      {datos.map(({ rotulo, valor }, i) => {
        /* Dos columnas; si sobra una celda al final, ocupa la fila entera. */
        const sola = i === datos.length - 1 && datos.length % 2 === 1;
        return (
          <View
            key={rotulo}
            style={[
              estilos.dato,
              {
                width: sola ? '100%' : '50%',
                borderColor: c.outlineVariant,
                borderRightWidth: i % 2 === 0 && !sola ? 1 : 0,
                borderBottomWidth: i < datos.length - (datos.length % 2 === 0 ? 2 : 1) ? 1 : 0,
              },
            ]}
          >
            <Texto numberOfLines={1} tono="variante" style={estilos.rotuloDato}>
              {rotulo.toUpperCase()}
            </Texto>
            <Texto numberOfLines={1} style={{ fontFamily: FUENTE.negrita, fontSize: 14, lineHeight: 20 }}>
              {valor}
            </Texto>
          </View>
        );
      })}
    </View>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Texto accessibilityRole="header" style={{ fontFamily: FUENTE.negrita, fontSize: 14, lineHeight: 20 }}>
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

export function LectorActividad({
  actividad,
  bimestre,
  alCalificar,
  alEditar,
  alCambiarEstado,
}: {
  actividad: Actividad;
  bimestre: Bimestre;
  alCalificar: () => void;
  alEditar: () => void;
  alCambiarEstado: (publicado: boolean) => void;
}) {
  const { c } = useTema();
  const { singular } = useRotuloPeriodo();
  const { label } = ESTILO_ACTIVIDAD[actividad.tipo];
  const pendientes = Math.max(actividad.total - actividad.entregados, 0);
  const criterio = actividad.criterioNota || (actividad.tipo === 'no-calificada' ? 'No aplica' : 'La más reciente');

  return (
    <View style={estilos.articulo}>
      <View style={[estilos.aviso, { borderColor: c.outlineVariant, backgroundColor: c.primaryContainer }]}>
        <Texto style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20, color: c.onPrimaryContainer }}>
          Podés ir avanzando con la calificación o esperar la notificación cuando finalice esta actividad.
        </Texto>
      </View>

      <CabeceraLector
        estado={actividad.publicado ? 'Publicado' : 'Borrador'}
        publicado={actividad.publicado}
        menu={<MenuEstado publicado={actividad.publicado} alCambiar={alCambiarEstado} />}
      >
        <BotonLector rotulo="Editar" alPulsar={alEditar} style={estilos.flex} />
        <BotonLector rotulo="Calificar" principal alPulsar={alCalificar} style={estilos.flex} />
      </CabeceraLector>

      <Identidad titulo={actividad.titulo}>
        <Subtitulo>
          {[label, actividad.resumen, `${singular} ${bimestre.numero}`].filter(Boolean).join(' · ')}
        </Subtitulo>
        <Subtitulo medio={false}>
          Disponible para estudiantes {actividad.desde} — Hasta {actividad.hasta}
        </Subtitulo>
      </Identidad>

      <Metadatos
        datos={[
          { rotulo: 'Puntaje máximo', valor: actividad.puntajeMaximo ? String(actividad.puntajeMaximo) : '—' },
          { rotulo: 'Tarea grupal', valor: actividad.grupal ? 'Sí' : 'No' },
          { rotulo: 'Intentos', valor: String(actividad.intentos) },
          { rotulo: 'Criterio de nota', valor: criterio },
          { rotulo: 'Entregas', valor: `${actividad.entregados}/${actividad.total}` },
        ]}
      />

      {actividad.indicaciones !== '' && (
        <Seccion titulo="Indicaciones">
          <Texto tono="variante" style={{ lineHeight: 24 }}>
            {actividad.indicaciones}
          </Texto>
        </Seccion>
      )}

      {actividad.archivos && actividad.archivos.length > 0 && (
        <Seccion titulo={actividad.archivos.length === 1 ? 'Archivo adjunto' : 'Archivos adjuntos'}>
          {actividad.archivos.map(a =>
            a.archivoId ? (
              <FichaArchivo key={a.id} archivo={{ id: a.archivoId, nombre: a.nombre }} tarjeta={false} />
            ) : null
          )}
        </Seccion>
      )}

      {actividad.entregables.length > 0 && (
        <Seccion titulo="Requisitos de entrega">
          {actividad.entregables.map(entregable => (
            <View key={entregable} style={estilos.requisito}>
              <View style={[estilos.vineta, { backgroundColor: c.primary }]} />
              <Texto style={{ flex: 1, fontFamily: FUENTE.media, color: c.primary }}>{entregable}</Texto>
            </View>
          ))}
        </Seccion>
      )}

      <Seccion titulo="Avance de entregas">
        <View style={estilos.requisito}>
          <Users size={16} strokeWidth={1.5} color={c.onSurfaceVariant} />
          <Texto tono="variante" style={{ flex: 1, lineHeight: 24 }}>
            {actividad.entregados} de {actividad.total} entregaron · {pendientes} sin entregar
          </Texto>
        </View>
      </Seccion>
    </View>
  );
}

export function LectorAnuncio({
  anuncio,
  bimestre,
  autor,
  alEditar,
  alCambiarEstado,
}: {
  anuncio: CursoAnuncio;
  bimestre: Bimestre;
  /** Quién firma el aviso: el docente en sesión. */
  autor: string;
  alEditar: () => void;
  alCambiarEstado: (visible: boolean) => void;
}) {
  const { singular } = useRotuloPeriodo();
  return (
    <View style={estilos.articulo}>
      <CabeceraLector
        estado={anuncio.visible ? 'Publicado' : 'Borrador'}
        publicado={anuncio.visible}
        menu={<MenuEstado publicado={anuncio.visible} alCambiar={alCambiarEstado} />}
      >
        <BotonLector rotulo="Editar" alPulsar={alEditar} style={estilos.flex} />
      </CabeceraLector>

      <Identidad titulo={anuncio.titulo}>
        <Subtitulo>
          {autor} · {anuncio.fecha} · {singular} {bimestre.numero}
        </Subtitulo>
      </Identidad>

      <View style={{ gap: 15 }}>
        {anuncio.cuerpo.length === 0 ? (
          <Texto tono="variante">Este anuncio todavía no tiene texto ni adjuntos.</Texto>
        ) : (
          anuncio.cuerpo.map(bloque => <BloqueLeido key={bloque.clave} bloque={bloque} />)
        )}
      </View>
    </View>
  );
}

export function LectorEsqueleto() {
  return (
    <ZonaEsqueleto que="el material">
      <View style={[estilos.articulo, { gap: 12 }]}>
        <Esqueleto ancho={110} alto={26} radio={13} />
        <Esqueleto ancho="80%" alto={24} />
        <LineasEsqueleto lineas={5} />
      </View>
    </ZonaEsqueleto>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  articulo: { padding: 20, gap: 20 },
  titulo: { fontFamily: FUENTE.negrita, fontSize: 20, lineHeight: 30 },
  aviso: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12 },
  metadatos: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  dato: { gap: 4, paddingHorizontal: 16, paddingVertical: 12 },
  rotuloDato: { fontFamily: FUENTE.seminegrita, fontSize: 11, lineHeight: 16, letterSpacing: 0.5 },
  requisito: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  vineta: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
});
