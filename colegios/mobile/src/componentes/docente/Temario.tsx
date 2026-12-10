import { Fragment, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { Easing, FadeIn, LinearTransition } from 'react-native-reanimated';
import { router } from 'expo-router';
import Svg, { Circle as Circulo } from 'react-native-svg';
import { Check, ChevronDown, ChevronRight, Circle, Clock, Info, Megaphone, Pencil } from 'lucide-react-native';
import { TarjetaPieza, usePaletaCurso } from '@/componentes/curso/Temario';
import { estilosTemarioMovil } from '@/componentes/curso/estilosTemarioMovil';
import { mensajeAmable } from '@/api/errores';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useClase } from '@/datos/docente/ContextoClase';
import {
  ESTILO_ACTIVIDAD,
  type Actividad,
  type Bimestre,
  type Contenido,
  type CursoAnuncio,
} from '@/datos/docente/material/tipos';
import { rutaEditor, rutaPieza } from '@/datos/docente/rutas';
import { useRotuloPeriodo } from '@/datos/periodos';
import { FUENTE, useTema } from '@/tema/tema';
import { BotonPunteado } from './material/piezas';

export const FILTROS = ['Contenido', 'Tareas', 'Evaluación', 'Anuncios'] as const;
export type Filtro = (typeof FILTROS)[number];

const TRANSICION_BIMESTRE = LinearTransition.duration(280).easing(Easing.inOut(Easing.cubic));
const ENTRADA_BIMESTRE = FadeIn.duration(220);

/**
 * El temario de la clase (la columna izquierda de `CursoMaterialPage`):
 * «Contenido» arma el plan académico —el bimestre y, debajo, sus
 * actividades—; los otros filtros agrupan por bimestre con un rótulo. Cada
 * pieza se abre encima, con su propia dirección.
 */
export function TemarioDocente({ filtro }: { filtro: Filtro }) {
  const { plan, material, asignacionId } = useClase();
  const { singular } = useRotuloPeriodo();

  if (material.cargando && plan.length === 0) return <TemarioEsqueleto />;
  if (plan.length === 0) {
    return (
      <Texto tono="variante" style={estilos.vacio}>
        Esta clase todavía no tiene {singular.toLowerCase()}s en su temario.
      </Texto>
    );
  }

  const abrirActividad = (a: Actividad) => router.push(rutaPieza(asignacionId, 'actividad', a.id));

  if (filtro === 'Contenido') {
    return (
      <>
        {plan.map((bimestre, i) => (
          <Fragment key={bimestre.id}>
            <TarjetaBimestre
              bimestre={bimestre}
              inicialmenteAbierto={i === 0}
              alRenombrar={titulo => material.renombrarUnidad(bimestre.id, titulo)}
              alCrear={() =>
                router.push(rutaEditor(asignacionId, { modo: 'nuevo', bimestreId: bimestre.id, tipoNuevo: 'Clase' }))
              }
            />
            {bimestre.actividades.map(a => (
              <Animated.View key={a.id} layout={TRANSICION_BIMESTRE}>
                <TarjetaActividad actividad={a} alPulsar={() => abrirActividad(a)} />
              </Animated.View>
            ))}
            {i < plan.length - 1 && <SeparadorBloque />}
          </Fragment>
        ))}
      </>
    );
  }

  if (filtro === 'Anuncios') {
    return (
      <>
        {plan.map(bimestre => (
          <Fragment key={bimestre.id}>
            <RotuloBimestre numero={bimestre.numero} />
            {bimestre.anuncios.map(anuncio => (
              <TarjetaAnuncio
                key={anuncio.id}
                anuncio={anuncio}
                alPulsar={() => router.push(rutaPieza(asignacionId, 'anuncio', anuncio.id))}
              />
            ))}
            <BotonPunteado
              rotulo="Añadir anuncio"
              alPulsar={() =>
                router.push(rutaEditor(asignacionId, { modo: 'nuevo', bimestreId: bimestre.id, tipoNuevo: 'Anuncio' }))
              }
            />
          </Fragment>
        ))}
      </>
    );
  }

  /* «Tareas» y «Evaluaciones»: sin bimestres que abrir, cada grupo con su rótulo. */
  const esEvaluacion = filtro === 'Evaluación';
  const conPiezas = plan.filter(b => b.actividades.some(a => (a.tipo === 'evaluacion') === esEvaluacion));
  if (conPiezas.length === 0) {
    return (
      <Texto tono="variante" style={estilos.vacio}>
        {esEvaluacion ? 'Esta clase todavía no tiene evaluaciones.' : 'Esta clase todavía no tiene tareas.'}
      </Texto>
    );
  }
  return (
    <>
      {conPiezas.map(bimestre => (
        <Fragment key={bimestre.id}>
          <RotuloBimestre numero={bimestre.numero} />
          {bimestre.actividades
            .filter(a => (a.tipo === 'evaluacion') === esEvaluacion)
            .map(a => (
              <TarjetaActividad key={a.id} actividad={a} alPulsar={() => abrirActividad(a)} />
            ))}
        </Fragment>
      ))}
    </>
  );
}

/* ── Bimestre ───────────────────────────────────────────────────── */

/**
 * La tarjeta de bimestre: desplegada se remarca con el borde azul de alumnos.
 * Dentro van sus clases y el alta de material; el lápiz cambia el título
 * —«Bimestre N» no se edita: sale del número—.
 */
function TarjetaBimestre({
  bimestre,
  inicialmenteAbierto,
  alRenombrar,
  alCrear,
}: {
  bimestre: Bimestre;
  inicialmenteAbierto: boolean;
  alRenombrar: (titulo: string) => Promise<void>;
  alCrear: () => void;
}) {
  const { c } = useTema();
  const paleta = usePaletaCurso();
  const [abierto, setAbierto] = useState(inicialmenteAbierto);
  const { asignacionId } = useClase();
  const { singular } = useRotuloPeriodo();
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState(bimestre.titulo);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const publicados = bimestre.contenidos.filter(x => x.publicado).length;
  const avance = bimestre.contenidos.length ? publicados / bimestre.contenidos.length : 0;

  const empezar = () => {
    setBorrador(bimestre.titulo);
    setFallo(null);
    setEditando(true);
  };

  const guardar = async () => {
    if (guardando) return;
    const titulo = borrador.trim();
    if (!titulo || titulo === bimestre.titulo) {
      setEditando(false);
      return;
    }
    setGuardando(true);
    setFallo(null);
    try {
      await alRenombrar(titulo);
      setEditando(false);
    } catch (e) {
      setFallo(mensajeAmable(e) || 'No se pudo guardar el título.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Animated.View
      layout={TRANSICION_BIMESTRE}
      style={[estilos.bimestre, { backgroundColor: paleta.tarjeta, borderColor: abierto ? c.primary : paleta.borde }]}
    >
      <View>
        {editando ? (
          <View style={estilos.cabeceraBimestre}>
            <AnilloAvance valor={avance} publicados={publicados} total={bimestre.contenidos.length} />
            <View style={estilos.flex}>
              <Texto tono="variante" style={estilos.rotuloPeriodo}>
                {`${singular} ${bimestre.numero}`.toUpperCase()}
              </Texto>
              <TextInput
                value={borrador}
                autoFocus
                maxLength={200}
                editable={!guardando}
                selectTextOnFocus
                onChangeText={setBorrador}
                onSubmitEditing={() => void guardar()}
                onBlur={() => void guardar()}
                placeholder="Título de la sección"
                placeholderTextColor={c.onSurfaceVariant}
                accessibilityLabel={`Título del ${singular} ${bimestre.numero}`}
                returnKeyType="done"
                style={[
                  estilos.campoTitulo,
                  { color: c.onSurface, borderColor: c.primary, backgroundColor: c.surface },
                ]}
              />
              {fallo && (
                <Texto style={{ marginTop: 4, fontFamily: FUENTE.media, fontSize: 11, color: c.error }}>{fallo}</Texto>
              )}
            </View>
            {guardando && <ActivityIndicator size="small" color={c.onSurfaceVariant} />}
          </View>
        ) : (
          <View style={estilos.cabeceraBimestre}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: abierto }}
              onPress={() => setAbierto(valor => !valor)}
              style={estilos.alternar}
            >
              <AnilloAvance valor={avance} publicados={publicados} total={bimestre.contenidos.length} />
              <View style={estilos.flex}>
                <Texto tono="variante" style={estilos.rotuloPeriodo}>
                  {`${singular} ${bimestre.numero}`.toUpperCase()}
                </Texto>
                <Texto
                  numberOfLines={abierto ? undefined : 1}
                  style={[estilosTemarioMovil.titulo, { color: paleta.texto }]}
                >
                  {bimestre.titulo}
                </Texto>
              </View>
            </Pressable>
            {/* En el teléfono no hay «pasar el mouse»: el lápiz queda siempre a la vista. */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Editar el título del ${singular} ${bimestre.numero}`}
              hitSlop={6}
              onPress={empezar}
              style={({ pressed }) => [estilos.lapiz, pressed && { backgroundColor: c.surfaceContainer }]}
            >
              <Pencil size={14} strokeWidth={2} color={c.onSurfaceVariant} />
            </Pressable>
            <Pressable
              accessibilityElementsHidden
              importantForAccessibility="no"
              onPress={() => setAbierto(valor => !valor)}
              hitSlop={6}
            >
              <ChevronDown
                size={20}
                strokeWidth={1.67}
                color={paleta.secundario}
                style={{ transform: [{ rotate: abierto ? '180deg' : '0deg' }] }}
              />
            </Pressable>
          </View>
        )}
      </View>

      {abierto && (
        <Animated.View entering={ENTRADA_BIMESTRE} style={[estilos.cuerpoBimestre, { borderTopColor: paleta.borde }]}>
          <View style={{ gap: 2 }}>
            {bimestre.contenidos.length === 0 ? (
              <Texto
                tono="variante"
                style={{ fontFamily: FUENTE.media, fontSize: 12, paddingHorizontal: 8, paddingVertical: 12 }}
              >
                Todavía no hay clases ni material en este {singular.toLowerCase()}.
              </Texto>
            ) : (
              bimestre.contenidos.map(contenido => (
                <FilaContenido
                  key={contenido.id}
                  contenido={contenido}
                  alPulsar={() => router.push(rutaPieza(asignacionId, 'contenido', contenido.id))}
                />
              ))
            )}
          </View>
          {/* El tipo se elige en el propio formulario, que se abre encima. */}
          <BotonPunteado rotulo="Añadir material" alPulsar={alCrear} />
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** Anillo de avance del bimestre: se rellena con lo que ya está publicado. */
function AnilloAvance({ valor, publicados, total }: { valor: number; publicados: number; total: number }) {
  const paleta = usePaletaCurso();
  const radio = 9;
  const circunferencia = 2 * Math.PI * radio;
  return (
    <View accessibilityLabel={`${publicados} de ${total} materiales publicados`} style={{ marginBottom: 4 }}>
      <Svg width={24} height={24} viewBox="0 0 24 24" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circulo cx={12} cy={12} r={radio} fill="none" strokeWidth={2} stroke={paleta.borde} />
        <Circulo
          cx={12}
          cy={12}
          r={radio}
          fill="none"
          strokeWidth={2}
          strokeLinecap="round"
          stroke={paleta.completo}
          strokeDasharray={`${circunferencia}`}
          strokeDashoffset={circunferencia * (1 - Math.max(0, Math.min(1, valor)))}
        />
      </Svg>
      {total > 0 && publicados === total && (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Check size={12} strokeWidth={3} color={paleta.completo} />
        </View>
      )}
    </View>
  );
}

/** Verde cuando ya lo ven los alumnos; círculo vacío mientras siga en borrador. */
function FilaContenido({ contenido, alPulsar }: { contenido: Contenido; alPulsar: () => void }) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${contenido.titulo}, ${contenido.publicado ? 'publicado' : 'borrador'}`}
      onPress={alPulsar}
      style={({ pressed }) => [estilos.filaContenido, pressed && { backgroundColor: c.surfaceContainer }]}
    >
      {contenido.publicado ? (
        <Check size={16} strokeWidth={2.5} color={c.success} />
      ) : (
        <Circle size={16} strokeWidth={2} color={c.onSurfaceVariant} />
      )}
      <Texto
        numberOfLines={2}
        tono="variante"
        style={{ flex: 1, fontFamily: FUENTE.media, fontSize: 14, lineHeight: 18.2 }}
      >
        {contenido.titulo}
      </Texto>
      <ChevronRight size={20} color={c.onSurface} />
    </Pressable>
  );
}

/* ── Actividades y avisos ───────────────────────────────────────── */

/** La tarjeta de alumnos, con estados y cantidades propios del docente. */
function TarjetaActividad({ actividad, alPulsar }: { actividad: Actividad; alPulsar: () => void }) {
  const { c } = useTema();
  const { Icono, label } = ESTILO_ACTIVIDAD[actividad.tipo];
  const completa = actividad.entregados >= actividad.total;
  const estado = actividad.publicado
    ? {
        texto: `${actividad.entregados}/${actividad.total}`,
        fondo: completa ? c.successContainer : c.warningContainer,
        color: completa ? c.onSuccessContainer : c.onWarningContainer,
      }
    : { texto: 'Borrador', fondo: c.surfaceContainer, color: c.onSurfaceVariant };
  return (
    <TarjetaPieza
      icono={Icono}
      titulo={actividad.titulo}
      estado={estado}
      detalles={[
        { icono: Info, texto: label },
        { icono: Clock, texto: 'Cierra: ' + actividad.hasta },
      ]}
      alPulsar={alPulsar}
    />
  );
}

function TarjetaAnuncio({ anuncio, alPulsar }: { anuncio: CursoAnuncio; alPulsar: () => void }) {
  const { c } = useTema();
  const estado = !anuncio.visible
    ? { texto: 'Borrador', fondo: c.surfaceContainer, color: c.onSurfaceVariant }
    : !anuncio.leido
      ? { texto: 'Nuevo', fondo: c.primaryContainer, color: c.primary }
      : undefined;
  return (
    <TarjetaPieza
      icono={Megaphone}
      titulo={anuncio.titulo}
      estado={estado}
      detalles={[{ icono: Clock, texto: anuncio.fecha }]}
      conBorde
      alPulsar={alPulsar}
    />
  );
}

/** El rótulo de un grupo: el nombre y una línea que corre hasta el borde. */
function RotuloBimestre({ numero }: { numero: number }) {
  const { c } = useTema();
  const { singular } = useRotuloPeriodo();
  return (
    <View style={estilos.rotulo}>
      <Texto tono="variante">
        {singular} {numero}
      </Texto>
      <View style={{ flex: 1, height: 1, backgroundColor: c.outlineVariant }} />
    </View>
  );
}

/** La barra que cierra un bloque «bimestre + actividades»: más corta que la columna. */
function SeparadorBloque() {
  const paleta = usePaletaCurso();
  return (
    <Animated.View layout={TRANSICION_BIMESTRE} style={estilos.separador}>
      <View style={{ width: 304, maxWidth: '100%', height: 2, borderRadius: 1, backgroundColor: paleta.borde }} />
    </Animated.View>
  );
}

export function TemarioEsqueleto({ bimestres = 4 }: { bimestres?: number }) {
  const paleta = usePaletaCurso();
  return (
    <ZonaEsqueleto que="el temario">
      <View style={{ gap: 12 }}>
        {Array.from({ length: bimestres }, (_, i) => (
          <View
            key={i}
            style={[
              estilos.bimestre,
              estilos.cabeceraBimestre,
              { backgroundColor: paleta.tarjeta, borderColor: paleta.borde },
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
  flex: { flex: 1, minWidth: 0 },
  vacio: { fontSize: 13, lineHeight: 20, paddingHorizontal: 4, paddingVertical: 8 },
  bimestre: { borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  cabeceraBimestre: { flexDirection: 'row', alignItems: 'center', ...estilosTemarioMovil.cabeceraModulo, gap: 6 },
  alternar: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 16 },
  rotuloPeriodo: estilosTemarioMovil.rotuloModulo,
  campoTitulo: {
    marginTop: 2,
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 4,
    fontFamily: FUENTE.negrita,
    fontSize: 14,
  },
  lapiz: { width: 32, height: 32, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  cuerpoBimestre: { borderTopWidth: 1, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 14, gap: 8 },
  filaContenido: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
    padding: 8,
    minHeight: 50,
    paddingHorizontal: 10,
  },
  rotulo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 4 },
  separador: { alignItems: 'center', marginVertical: 4 },
});
