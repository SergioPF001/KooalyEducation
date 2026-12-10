import { createContext, Fragment, use, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, LinearTransition } from 'react-native-reanimated';
import { router, type Href } from 'expo-router';
import Svg, { Circle as Circulo } from 'react-native-svg';
import { Check, ChevronDown, ChevronRight, Circle, ClipboardCheck, Clock, FileText, Info, Megaphone, type LucideIcon } from 'lucide-react-native';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import {
  agruparPorBimestre,
  type Anuncio,
  type CursoDetalle,
  type Entrega,
  type Evaluacion,
  type Modulo,
  type PiezaPlan,
} from '@/datos/alumno/curso';
import { rutaItem, type TipoItem } from '@/datos/alumno/rutas';
import { FUENTE, useTema, type Tema } from '@/tema/tema';
import { estilosTemarioMovil } from './estilosTemarioMovil';

/**
 * Adónde lleva cada tarjeta y si se pintan los estados de entrega. El portal
 * de padres lee el mismo temario, de consulta: sus piezas abren otro lector y
 * el índice no sabe si el hijo entregó, así que solo dice lo que dicen las
 * fechas.
 */
export interface OpcionesTemario {
  rutaItem: (asignacionId: string, tipo: TipoItem, itemId: string) => Href;
  conEstados: boolean;
  disenoMovil?: boolean;
}

export const ContextoTemario = createContext<OpcionesTemario>({ rutaItem, conEstados: true, disenoMovil: true });

/** «Contenido» reúne lo académico; los anuncios tienen su pestaña. */
export const FILTROS = ['Contenido', 'Tareas', 'Evaluación', 'Anuncios'] as const;
export type Filtro = (typeof FILTROS)[number];

const TIPO_DE_FILTRO: Record<Exclude<Filtro, 'Contenido'>, PiezaPlan['tipo']> = {
  Tareas: 'entrega',
  Evaluación: 'evaluacion',
  Anuncios: 'anuncio',
};

const SIN_PIEZAS: Record<Exclude<Filtro, 'Contenido'>, string> = {
  Tareas: 'Este curso todavía no tiene tareas.',
  Evaluación: 'Este curso todavía no tiene evaluaciones.',
  Anuncios: 'El docente todavía no publicó anuncios.',
};

/**
 * Los colores del curso en el teléfono. En claro son los de la referencia de
 * diseño del curso —grises neutros, el fondo un punto más oscuro que el
 * resto del portal—; en oscuro, los del tema.
 */
export function usePaletaCurso() {
  const { c, oscuro } = useTema();
  return oscuro
    ? { fondo: c.background, tarjeta: c.surfaceContainerLowest, borde: c.outlineVariant, texto: c.onSurface, secundario: c.onSurfaceVariant, pastilla: c.surfaceContainer, completo: c.success }
    : { fondo: '#f0f3f4', tarjeta: '#ffffff', borde: '#dfe2e4', texto: '#0e1217', secundario: '#63686c', pastilla: '#f0f3f4', completo: '#0e7b41' };
}

const TRANSICION_BIMESTRE = LinearTransition.duration(280).easing(Easing.inOut(Easing.cubic));
const ENTRADA_BIMESTRE = FadeIn.duration(220);

function clavePieza(item: PiezaPlan) {
  switch (item.tipo) {
    case 'evaluacion': return item.evaluacion.id;
    case 'entrega': return item.entrega.id;
    case 'anuncio': return item.anuncio.id;
  }
}

/**
 * El temario (`Temario` + `TarjetasTemario` de la web): los módulos con sus
 * lecciones y las tareas, evaluaciones y avisos que los acompañan. Cada
 * tarjeta abre su pieza encima, con su propia dirección.
 */
export function Temario({
  curso,
  filtro,
  periodo,
  cargando,
  moduloInicialId,
}: {
  curso: CursoDetalle;
  filtro: Filtro;
  periodo: string;
  cargando: boolean;
  moduloInicialId?: string;
}) {
  const { c } = useTema();
  /* En el teléfono, «Contenido» separa los bimestres con la raya, como la web,
     para que no se confunda de qué bimestre es cada evaluación. Con un filtro
     puesto ya los separa el rótulo de cada bimestre. */
  const { disenoMovil } = use(ContextoTemario);
  const grupos = useMemo(() => agruparPorBimestre(curso.plan, periodo), [curso.plan, periodo]);

  if (cargando && curso.plan.length === 0) return <TemarioEsqueleto />;

  const pieza = (item: PiezaPlan): ReactNode => {
    switch (item.tipo) {
      case 'evaluacion':
        return <TarjetaEvaluacion key={item.evaluacion.id} evaluacion={item.evaluacion} asignacionId={curso.id} />;
      case 'entrega':
        return <TarjetaEntrega key={item.entrega.id} entrega={item.entrega} asignacionId={curso.id} />;
      case 'anuncio':
        return <TarjetaAnuncio key={item.anuncio.id} anuncio={item.anuncio} asignacionId={curso.id} />;
    }
  };

  if (filtro === 'Contenido') {
    if (grupos.length === 0) {
      return (
        <Texto tono="variante" style={{ fontSize: 13, paddingHorizontal: 4, paddingVertical: 8 }}>
          Este curso todavía no tiene material publicado.
        </Texto>
      );
    }
    return (
      <>
        {grupos.map((g, i) => (
          <Fragment key={g.clave}>
            {g.modulo ? (
              <TarjetaModulo
                modulo={g.modulo}
                periodo={periodo}
                inicialmenteAbierto={g.modulo.id === moduloInicialId}
                asignacionId={curso.id}
              />
            ) : (
              <RotuloModulo rotulo={g.rotulo} />
            )}
            {g.piezas.filter((p) => p.tipo !== 'anuncio').map((p) => (
              <Animated.View key={`${p.tipo}-${clavePieza(p)}`} layout={TRANSICION_BIMESTRE}>
                {pieza(p)}
              </Animated.View>
            ))}
            {i < grupos.length - 1 && <SeparadorBloque />}
          </Fragment>
        ))}
      </>
    );
  }

  const tipo = TIPO_DE_FILTRO[filtro];
  const conPiezas = grupos.map((g) => ({ ...g, piezas: g.piezas.filter((p) => p.tipo === tipo) })).filter((g) => g.piezas.length > 0);
  if (conPiezas.length === 0) {
    return (
      <Texto tono="variante" style={{ fontSize: 13, lineHeight: 20, paddingHorizontal: 4, paddingVertical: 8, color: c.onSurfaceVariant }}>
        {SIN_PIEZAS[filtro]}
      </Texto>
    );
  }
  return (
    <>
      {conPiezas.map((g, i) => (
        <Fragment key={g.clave}>
          <RotuloModulo rotulo={g.rotulo} />
          {g.piezas.map((p) => (
            <Animated.View key={`${p.tipo}-${clavePieza(p)}`} layout={TRANSICION_BIMESTRE}>
              {pieza(p)}
            </Animated.View>
          ))}
          {i < conPiezas.length - 1 && !disenoMovil && <SeparadorBloque />}
        </Fragment>
      ))}
    </>
  );
}

/* ── Módulo ─────────────────────────────────────────────────────── */

function TarjetaModulo({
  modulo,
  periodo,
  inicialmenteAbierto,
  asignacionId,
}: {
  modulo: Modulo;
  periodo: string;
  inicialmenteAbierto: boolean;
  asignacionId: string;
}) {
  const { c, oscuro, sombra } = useTema();
  const [abierto, setAbierto] = useState(inicialmenteAbierto);
  const opciones = use(ContextoTemario);
  const paleta = usePaletaCurso();
  const movil = opciones.disenoMovil;
  const completadas = modulo.lecciones.filter((l) => l.estado === 'completada').length;
  const avance = modulo.lecciones.length ? completadas / modulo.lecciones.length : 0;

  return (
    <Animated.View
      layout={TRANSICION_BIMESTRE}
      style={[
        estilos.modulo,
        { backgroundColor: oscuro ? c.surfaceContainerLowest : c.surface },
        abierto
          ? { boxShadow: `0 1px 2px rgba(15,23,42,0.05), 0 6px 18px ${c.brandA10}, 0 0 0 1px ${c.brandA30}` }
          : { boxShadow: oscuro ? undefined : sombra.sm },
        movil && { borderWidth: 1, borderColor: abierto ? c.primary : paleta.borde, borderRadius: 12, boxShadow: 'none', backgroundColor: paleta.tarjeta },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
        onPress={() => setAbierto((valor) => !valor)}
        style={({ pressed }) => [
          estilos.cabeceraModulo,
          { backgroundColor: abierto || pressed ? c.surfaceContainerLow : 'transparent' },
          movil && estilos.cabeceraModuloMovil,
          movil && { backgroundColor: pressed ? c.surfaceContainerLow : paleta.tarjeta },
        ]}
      >
        <AnilloAvance valor={avance} completadas={completadas} total={modulo.lecciones.length} movil={movil} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto
            tono="variante"
            style={
              movil
                ? [estilos.rotuloModuloMovil, { color: paleta.secundario }]
                : { fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 16 }
            }
          >
            {movil ? `${periodo} ${modulo.numero}`.toUpperCase() : `${periodo} ${modulo.numero}`}
          </Texto>
          <Texto
            numberOfLines={abierto ? undefined : 1}
            style={
              movil
                ? [estilos.tituloMovil, { color: paleta.texto }]
                : { fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 23 }
            }
          >
            {modulo.titulo}
          </Texto>
        </View>
        <ChevronDown
          size={movil ? 22 : 20}
          strokeWidth={movil ? 1.75 : 1.67}
          color={movil ? paleta.secundario : c.onSurfaceVariant}
          style={{ transform: [{ rotate: abierto ? '180deg' : '0deg' }] }}
        />
      </Pressable>
      {abierto && (
        <Animated.View
          entering={ENTRADA_BIMESTRE}
          style={[estilos.lecciones, { borderTopColor: c.outlineVariant }]}
        >
          {modulo.lecciones.length === 0 ? (
            <Texto tono="variante" style={{ fontSize: 13, paddingVertical: 8 }}>
              Todavía no hay lecciones publicadas.
            </Texto>
          ) : (
            modulo.lecciones.map((l) => {
              const completada = l.estado === 'completada';
              return (
                <Pressable
                  key={l.id}
                  accessibilityRole="link"
                  onPress={() => router.push(opciones.rutaItem(asignacionId, 'leccion', l.id))}
                  style={({ pressed }) => [estilos.leccion, opciones.disenoMovil && { minHeight: 50, paddingHorizontal: 10, backgroundColor: l.estado === 'actual' ? c.primaryContainer : 'transparent' }, pressed && { backgroundColor: c.surfaceContainer }]}
                >
                  {completada ? (
                    <Check size={16} strokeWidth={2.5} color={c.success} />
                  ) : (
                    <Circle size={16} strokeWidth={2} color={c.onSurfaceVariant} />
                  )}
                  <Texto numberOfLines={2} tono="variante" style={{ flex: 1, fontFamily: FUENTE.media, fontSize: 14, lineHeight: 18.2 }}>
                    {l.titulo}
                  </Texto>
                  {opciones.disenoMovil && <ChevronRight size={20} color={c.onSurface} />}
                </Pressable>
              );
            })
          )}
        </Animated.View>
      )}
    </Animated.View>
  );
}

/**
 * El anillo de avance del módulo: se rellena en verde con cada material leído.
 * En el teléfono mide 20 y, completo, lleva el visto adentro.
 */
function AnilloAvance({ valor, completadas, total, movil = false }: { valor: number; completadas: number; total: number; movil?: boolean }) {
  const { c } = useTema();
  const paleta = usePaletaCurso();
  const radio = movil ? 9 : 8.75;
  const grosor = movil ? 2 : 2.5;
  const circunferencia = 2 * Math.PI * radio;
  const avance = Math.max(0, Math.min(1, valor));
  const verde = movil ? paleta.completo : c.success;
  const completo = movil && total > 0 && completadas === total;
  return (
    <View
      accessibilityLabel={`${completadas} de ${total} materiales leídos`}
      /* En la referencia el anillo va 2 por encima del centro de la fila. */
      style={movil && { marginBottom: 4 }}
    >
      <Svg width={24} height={24} viewBox="0 0 24 24" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circulo cx={12} cy={12} r={radio} fill="none" strokeWidth={grosor} stroke={movil ? paleta.borde : c.outlineVariant} />
        <Circulo
          cx={12}
          cy={12}
          r={radio}
          fill="none"
          strokeWidth={grosor}
          strokeLinecap="round"
          stroke={verde}
          strokeDasharray={`${circunferencia}`}
          strokeDashoffset={circunferencia * (1 - avance)}
        />
      </Svg>
      {completo && (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Check size={12} strokeWidth={3} color={verde} />
        </View>
      )}
    </View>
  );
}

/* ── Piezas ─────────────────────────────────────────────────────── */

function tonoEstado(c: Tema['c'], estado: string, paleta?: ReturnType<typeof usePaletaCurso>): { fondo: string; texto: string } {
  /* En el teléfono lo pendiente es una pastilla gris, del color del fondo. */
  if (paleta && estado === 'Pendiente') return { fondo: paleta.pastilla, texto: paleta.secundario };
  switch (estado) {
    case 'Sin entregar':
      return { fondo: c.errorContainer, texto: c.onErrorContainer };
    case 'Entregada':
    case 'Rendida':
      return { fondo: c.warningContainer, texto: c.onWarningContainer };
    case 'Corregida':
    case 'Aprobada':
      return { fondo: c.successContainer, texto: c.onSuccessContainer };
    case 'Pendiente':
      return { fondo: c.surfaceContainer, texto: c.onSurface };
    default:
      return { fondo: c.surfaceContainer, texto: c.onSurfaceVariant };
  }
}

/** La caja común de tarea, evaluación y aviso. */
export function TarjetaPieza({
  icono: Icono,
  titulo,
  estado,
  detalles,
  conBorde = false,
  alPulsar,
}: {
  icono: LucideIcon;
  titulo: string;
  estado?: { texto: string; fondo: string; color: string };
  detalles: { icono: LucideIcon; texto: string }[];
  conBorde?: boolean;
  alPulsar: () => void;
}) {
  const { c, oscuro } = useTema();
  const opciones = use(ContextoTemario);
  const paleta = usePaletaCurso();
  const movil = opciones.disenoMovil;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.pieza,
        {
          backgroundColor: pressed ? c.surfaceContainerLow : oscuro ? c.surfaceContainerLowest : c.surface,
          borderColor: conBorde && !oscuro ? c.outlineVariant : 'transparent',
          boxShadow: oscuro ? undefined : pressed ? '0 6px 16px -4px rgba(0,0,0,0.18)' : '0 1px 2px rgba(16,24,40,0.04)',
        },
        movil && estilos.piezaMovil,
        movil && { borderColor: paleta.borde, backgroundColor: pressed ? c.surfaceContainerLow : paleta.tarjeta },
      ]}
    >
      <View style={[estilos.filaPieza, movil && estilos.seccionPieza, movil && { gap: 8 }]}>
        <Icono size={movil ? 18 : 17} strokeWidth={1.5} color={movil ? paleta.secundario : c.onSurfaceVariant} />
        <Texto
          numberOfLines={2}
          style={movil ? [estilos.tituloMovil, { flex: 1, color: paleta.texto }] : { flex: 1, fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 23 }}
        >
          {titulo}
        </Texto>
        {estado && (
          <View style={[estilos.estado, movil && estilos.estadoMovil, { backgroundColor: estado.fondo }]}>
            <Texto
              style={
                movil
                  ? { fontFamily: FUENTE.media, fontSize: 11, lineHeight: 14, color: estado.color }
                  : { fontFamily: FUENTE.seminegrita, fontSize: 12, lineHeight: 14, color: estado.color }
              }
            >
              {estado.texto}
            </Texto>
          </View>
        )}
      </View>
      <View style={{ height: 1, backgroundColor: movil ? paleta.borde : c.outlineVariant }} />
      {detalles.map(({ icono: I, texto }) => (
        <View key={texto} style={[estilos.filaPieza, movil && estilos.seccionPieza, movil && { gap: 9, minHeight: 40 }]}>
          <I size={14} strokeWidth={1.5} color={movil ? paleta.secundario : c.onSurfaceVariant} />
          <Texto
            numberOfLines={1}
            tono="variante"
            style={movil ? { flex: 1, fontFamily: FUENTE.normal, fontSize: 12, lineHeight: 16, color: paleta.secundario } : { flex: 1, fontSize: 12, lineHeight: 18 }}
          >
            {texto}
          </Texto>
        </View>
      ))}
    </Pressable>
  );
}

function TarjetaEntrega({ entrega, asignacionId }: { entrega: Entrega; asignacionId: string }) {
  const { c } = useTema();
  const opciones = use(ContextoTemario);
  const paleta = usePaletaCurso();
  const tono = tonoEstado(c, entrega.estado, opciones.disenoMovil ? paleta : undefined);
  const conEstado = opciones.conEstados || entrega.estado === 'No habilitada';
  return (
    <TarjetaPieza
      icono={FileText}
      titulo={entrega.titulo}
      estado={conEstado ? { texto: entrega.estado, fondo: tono.fondo, color: tono.texto } : undefined}
      detalles={[{ icono: Clock, texto: entrega.disponibilidad }]}
      alPulsar={() => router.push(opciones.rutaItem(asignacionId, 'tarea', entrega.id))}
    />
  );
}

function TarjetaEvaluacion({ evaluacion, asignacionId }: { evaluacion: Evaluacion; asignacionId: string }) {
  const { c } = useTema();
  const opciones = use(ContextoTemario);
  const paleta = usePaletaCurso();
  const tono = tonoEstado(c, evaluacion.estado, opciones.disenoMovil ? paleta : undefined);
  const conEstado = opciones.conEstados || evaluacion.estado === 'No habilitada';
  return (
    <TarjetaPieza
      icono={ClipboardCheck}
      titulo={evaluacion.titulo}
      estado={conEstado ? { texto: evaluacion.estado, fondo: tono.fondo, color: tono.texto } : undefined}
      detalles={[{ icono: Info, texto: evaluacion.detalle }]}
      alPulsar={() => router.push(opciones.rutaItem(asignacionId, 'evaluacion', evaluacion.id))}
    />
  );
}

function TarjetaAnuncio({ anuncio, asignacionId }: { anuncio: Anuncio; asignacionId: string }) {
  const { c } = useTema();
  const opciones = use(ContextoTemario);
  return (
    <TarjetaPieza
      icono={Megaphone}
      titulo={anuncio.titulo}
      estado={anuncio.leido ? undefined : { texto: 'Nuevo', fondo: c.primaryContainer, color: c.primary }}
      detalles={[{ icono: Clock, texto: `Publicado el ${anuncio.fecha}` }]}
      conBorde
      alPulsar={() => router.push(opciones.rutaItem(asignacionId, 'anuncio', anuncio.id))}
    />
  );
}

function RotuloModulo({ rotulo }: { rotulo: string }) {
  const { c } = useTema();
  return (
    <View style={estilos.rotulo}>
      <Texto tono="variante">{rotulo}</Texto>
      <View style={{ flex: 1, height: 1, backgroundColor: c.outlineVariant }} />
    </View>
  );
}

/**
 * La raya entre dos bimestres. En el teléfono, como en la web: 304 de ancho
 * como máximo, centrada, con el gris de borde de las tarjetas para que se lea
 * sobre el fondo gris del curso.
 */
function SeparadorBloque() {
  const { c } = useTema();
  const { disenoMovil } = use(ContextoTemario);
  const paleta = usePaletaCurso();
  return (
    <Animated.View layout={TRANSICION_BIMESTRE} style={estilos.separador}>
      <View
        style={
          disenoMovil
            ? { width: 304, maxWidth: '100%', height: 2, borderRadius: 1, backgroundColor: paleta.borde }
            : { width: '80%', height: 2, borderRadius: 1, backgroundColor: c.outlineVariant }
        }
      />
    </Animated.View>
  );
}

export function TemarioEsqueleto({ modulos = 4 }: { modulos?: number }) {
  const { c, oscuro, sombra } = useTema();
  const { disenoMovil } = use(ContextoTemario);
  const paleta = usePaletaCurso();
  return (
    <ZonaEsqueleto que="el temario">
      <View style={{ gap: 12 }}>
        {Array.from({ length: modulos }, (_, i) => (
          <View
            key={i}
            style={[
              estilos.modulo,
              estilos.cabeceraModulo,
              { backgroundColor: oscuro ? c.surfaceContainerLowest : c.surface, boxShadow: oscuro ? undefined : sombra.sm },
              disenoMovil && [estilos.cabeceraModuloMovil, { borderWidth: 1, borderRadius: 12, borderColor: paleta.borde, backgroundColor: paleta.tarjeta, boxShadow: 'none' }],
            ]}
          >
            <Esqueleto ancho={24} alto={24} radio={12} />
            <View style={{ flex: 1, gap: 6 }}>
              <Esqueleto ancho={64} alto={12} />
              <Esqueleto ancho="75%" alto={14} />
            </View>
            <Esqueleto ancho={16} alto={16} radio={4} />
          </View>
        ))}
      </View>
    </ZonaEsqueleto>
  );
}

const estilos = StyleSheet.create({
  modulo: { borderRadius: 16, overflow: 'hidden' },
  cabeceraModulo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  lecciones: { borderTopWidth: 1, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 14, gap: 2 },
  leccion: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 10, padding: 8 },
  pieza: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  filaPieza: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  estado: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  rotulo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 4 },
  separador: { alignItems: 'center', marginVertical: 4 },
  /* Teléfono: medidas de la referencia de diseño del curso. Módulo de 60 de
     alto con su borde; tarea de 46 + 40, con la línea de borde a borde. */
  cabeceraModuloMovil: estilosTemarioMovil.cabeceraModulo,
  rotuloModuloMovil: estilosTemarioMovil.rotuloModulo,
  tituloMovil: estilosTemarioMovil.titulo,
  piezaMovil: estilosTemarioMovil.pieza,
  seccionPieza: estilosTemarioMovil.seccionPieza,
  estadoMovil: estilosTemarioMovil.estado,
});
