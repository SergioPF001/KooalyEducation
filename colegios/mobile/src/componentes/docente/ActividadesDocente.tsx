import { SeccionAcademica } from '@/componentes/portal/SeccionAcademica';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Clock, Users } from 'lucide-react-native';
import { Boton, BotonContorno } from '@/componentes/portal/Botones';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Encabezado, TituloSeccion } from '@/componentes/portal/Pagina';
import { Solapas } from '@/componentes/portal/Solapas';
import { Esqueleto, useRefrescoVisible, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useActividadesDocente } from '@/datos/docente';
import {
  partirVencimiento,
  porPrioridad,
  porVencer,
  textoCierre,
  type Actividad,
  type ActividadEstado,
} from '@/datos/docente/actividades';
import { rutaRevision } from '@/datos/docente/rutas';
import { FUENTE, useTema, type Tema } from '@/tema/tema';

type IdSolapa = 'por-calificar' | 'en-curso' | 'programadas' | 'cerradas';

/**
 * Cada solapa reúne varios estados: al docente le interesa «lo que está
 * corriendo» junto, sin mirar en dos pestañas para saber qué tiene abierto.
 */
const SOLAPAS: { id: IdSolapa; rotulo: string; estados: ActividadEstado[]; titulo: string; vacio: string }[] = [
  {
    id: 'por-calificar',
    rotulo: 'Por calificar',
    estados: ['Por calificar'],
    titulo: 'Actividades por calificar',
    vacio: 'No tenés entregas esperando corrección.',
  },
  {
    id: 'en-curso',
    rotulo: 'En curso',
    estados: ['Por vencer', 'Pendiente'],
    titulo: 'Actividades en curso',
    vacio: 'No tenés actividades abiertas ahora mismo.',
  },
  {
    id: 'programadas',
    rotulo: 'Programadas',
    estados: ['Programado', 'Borrador'],
    titulo: 'Actividades programadas',
    vacio: 'No hay actividades programadas todavía.',
  },
  {
    id: 'cerradas',
    rotulo: 'Cerradas',
    estados: ['Calificado'],
    titulo: 'Actividades cerradas',
    vacio: 'No hay actividades cerradas y corregidas.',
  },
];

/** Ámbar lo que cierra ya, azul lo abierto, rojo lo que espera corrección, gris lo que no abrió. */
const tonoFecha = (c: Tema['c'], estado: ActividadEstado) =>
  ({
    'Por vencer': c.warning,
    Pendiente: c.primary,
    Programado: c.onSurfaceVariant,
    Borrador: c.onSurfaceVariant,
    'Por calificar': c.error,
    Calificado: c.success,
  })[estado];

/** Corregir una actividad es abrir su revisión. */
const calificar = (a: Actividad) => router.push(rutaRevision(a.asignacionId, a.id, a.tipo === 'Evaluación'));

/** «Actividades»: todo lo que hay que corregir, en un solo lugar (`TareasPage`). */
export function ActividadesDocente() {
  const { actividades, cargando, refrescando, error, recargar } = useActividadesDocente();
  const [idSolapa, setIdSolapa] = useState<IdSolapa>('por-calificar');
  const solapa = SOLAPAS.find(s => s.id === idSolapa) ?? SOLAPAS[0]!;

  const primeraCarga = cargando && actividades.length === 0;
  const releyendo = useRefrescoVisible(refrescando);
  const enGris = primeraCarga || releyendo;

  /* Lo que cierra en las próximas 48 h se levanta como tarjeta y sale del listado. */
  const urgentes = useMemo(() => porPrioridad(actividades.filter(porVencer)), [actividades]);
  const visibles = useMemo(
    () => porPrioridad(actividades.filter(a => solapa.estados.includes(a.estado) && !porVencer(a))),
    [actividades, solapa]
  );

  return (
    <SeccionAcademica
      migas={{ grupos: ['Académico'], actual: 'Actividades' }}
      atras
      bordeInferior
      alRecargar={recargar}
    >
      <Encabezado
        titulo="Actividades"
        bajada="Todo lo que tenés que corregir, en un solo lugar. Revisá la fecha de cierre y entrá a la actividad para calificar las entregas."
      />

      {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="tus actividades" />}

      <Solapas
        pildoras
        solapas={SOLAPAS.map(s => ({
          id: s.id,
          rotulo: s.rotulo,
        }))}
        activa={idSolapa}
        alElegir={setIdSolapa}
      />

      {/* Cuelga de «En curso», que es donde viven las que siguen abiertas. */}
      {solapa.id === 'en-curso' && !enGris && urgentes.length > 0 && (
        <View style={estilos.seccion}>
          <TituloSeccion>Cierran pronto</TituloSeccion>
          {urgentes.map(a => (
            <TarjetaUrgente key={a.id} actividad={a} />
          ))}
        </View>
      )}

      <View style={estilos.seccion}>
        <TituloSeccion>{solapa.titulo}</TituloSeccion>
        {enGris ? (
          <ListaEsqueleto />
        ) : visibles.length === 0 ? (
          <EstadoVacio titulo={solapa.titulo} descripcion={solapa.vacio} accion="Volver a cargar" alAccion={recargar} />
        ) : (
          <View style={{ gap: 12 }}>
            {visibles.map(a => (
              <Fila key={a.id} actividad={a} />
            ))}
          </View>
        )}
      </View>
    </SeccionAcademica>
  );
}

function Fila({ actividad }: { actividad: Actividad }) {
  const { c } = useTema();
  const { titulo, curso, vence, estado, entregados, total } = actividad;
  const { dia, mes, hora } = partirVencimiento(vence);
  const tono = tonoFecha(c, estado);

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Calificar ${titulo}`}
      onPress={() => calificar(actividad)}
      style={({ pressed }) => [
        estilos.fila,
        { borderWidth: 1, borderColor: c.outlineVariant, borderRadius: 16, overflow: 'hidden', marginBottom: 0 },
        pressed && { backgroundColor: c.surfaceContainerLow },
      ]}
    >
      <View
        style={[
          estilos.fecha,
          { backgroundColor: c.surfaceContainer, alignSelf: 'stretch', justifyContent: 'center', width: 66 },
        ]}
      >
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 18, lineHeight: 28, color: tono }}>{dia}</Texto>
        <Texto style={{ fontFamily: FUENTE.media, fontSize: 12, lineHeight: 16, color: tono }}>{mes}</Texto>
      </View>

      <View style={estilos.cuerpoFila}>
        <Texto numberOfLines={2} style={{ fontFamily: FUENTE.media, fontSize: 14, lineHeight: 20 }}>
          {titulo}
        </Texto>
        <View style={estilos.meta}>
          <View style={estilos.dato}>
            <Users size={14} strokeWidth={1.5} color={c.onSurfaceVariant} />
            <Texto variante="detalle" tono="variante">
              {entregados}/{total}
            </Texto>
          </View>
          <Texto numberOfLines={1} variante="detalle" tono="variante" style={estilos.encoger}>
            {curso}
          </Texto>
          <Texto variante="detalle" tono="variante">
            {hora}
          </Texto>
        </View>
      </View>

      <BotonContorno rotulo="Calificar" onPress={() => calificar(actividad)} />
    </Pressable>
  );
}

/**
 * Tarea que cierra en las próximas horas. La banda de la izquierda lleva la
 * fecha sobre el azul de acción: eso la separa del resto sin otra caja.
 */
function TarjetaUrgente({ actividad }: { actividad: Actividad }) {
  const { c } = useTema();
  const { titulo, curso, tipo, vence, entregados, total } = actividad;
  const { dia, mes, hora } = partirVencimiento(vence);

  return (
    <View style={[estilos.urgente, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
      <View style={[estilos.banda, { backgroundColor: c.action }]}>
        <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 24, lineHeight: 32, color: c.onAction }}>{dia}</Texto>
        <Texto
          style={{ fontFamily: FUENTE.negrita, fontSize: 12, lineHeight: 16, letterSpacing: 0.4, color: c.onAction }}
        >
          {mes}
        </Texto>
      </View>

      <View style={estilos.cuerpoUrgente}>
        <View style={[estilos.etiqueta, { backgroundColor: c.surfaceContainer }]}>
          <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 12, lineHeight: 16, color: c.onSurfaceVariant }}>
            {tipo} · {textoCierre(vence)}
          </Texto>
        </View>

        <View style={{ gap: 4 }}>
          <Texto numberOfLines={2} style={{ fontFamily: FUENTE.negrita, fontSize: 16, lineHeight: 24 }}>
            {titulo}
          </Texto>
          <Texto numberOfLines={1} tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 }}>
            {curso}
          </Texto>
        </View>

        <View style={estilos.datosUrgente}>
          <View style={estilos.dato}>
            <Clock size={14} strokeWidth={1.5} color={c.onSurfaceVariant} />
            <Texto variante="detalle" tono="variante">
              Cierra {hora}
            </Texto>
          </View>
          <View style={estilos.dato}>
            <Users size={14} strokeWidth={1.5} color={c.onSurfaceVariant} />
            <Texto variante="detalle" tono="variante">
              {entregados} de {total} entregaron
            </Texto>
          </View>
        </View>

        <Boton rotulo="Calificar" onPress={() => calificar(actividad)} style={estilos.botonUrgente} />
      </View>
    </View>
  );
}

function ListaEsqueleto({ filas = 5 }: { filas?: number }) {
  const { c } = useTema();
  return (
    <ZonaEsqueleto que="tus actividades">
      <View style={[estilos.caja, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
        {Array.from({ length: filas }, (_, i) => (
          <View key={i} style={[estilos.fila, i > 0 && { borderTopWidth: 1, borderTopColor: c.outlineVariant }]}>
            <View style={[estilos.fecha, { gap: 4 }]}>
              <Esqueleto ancho={28} alto={20} />
              <Esqueleto ancho={32} alto={12} />
            </View>
            <View style={estilos.cuerpoFila}>
              <Esqueleto ancho="70%" alto={14} />
              <Esqueleto ancho="50%" alto={12} />
            </View>
            <Esqueleto ancho={76} alto={34} />
          </View>
        ))}
      </View>
    </ZonaEsqueleto>
  );
}

const estilos = StyleSheet.create({
  seccion: { gap: 16 },
  caja: { borderRadius: 7, borderWidth: 1, overflow: 'hidden' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 140, paddingRight: 12 },
  fecha: { minWidth: 44, alignItems: 'center', paddingHorizontal: 4 },
  cuerpoFila: { flex: 1, minWidth: 0, gap: 8, paddingVertical: 14 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  dato: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  encoger: { flexShrink: 1, maxWidth: 160 },
  urgente: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  banda: { width: 68, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 16 },
  cuerpoUrgente: { flex: 1, minWidth: 0, gap: 12, padding: 16 },
  etiqueta: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  datosUrgente: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  botonUrgente: { alignSelf: 'flex-start', minHeight: 40 },
});
