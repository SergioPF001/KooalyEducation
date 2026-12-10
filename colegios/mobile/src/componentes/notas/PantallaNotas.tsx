import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, LayoutAnimation, Pressable, StyleSheet, View } from 'react-native';
import { CalendarRange, ChevronDown, Clock, Sparkles, TrendingUp } from 'lucide-react-native';
import type { Periodo } from '@contrato';
import type { ErrorApi } from '@/api/errores';
import { Buscador } from '@/componentes/portal/Buscador';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Encabezado } from '@/componentes/portal/Pagina';
import { PanelLateral } from '@/componentes/portal/PanelLateral';
import { Selector } from '@/componentes/portal/Selector';
import { Esqueleto, useRefrescoVisible, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import type { NotasCurso } from '@/datos/alumno';
import {
  coloresLogro,
  estiloArea,
  etiquetaNota,
  logroDe,
  logroPorSigla,
  NOTA_APROBATORIA,
  NOTA_MAXIMA,
  promedio,
  promedioCompetencia,
  promedioCurso,
  sinCorregir,
  ultimasNotas,
  type Logro,
} from '@/datos/alumno/notas';
import { useRotuloPeriodo } from '@/datos/periodos';
import { FUENTE, useTema } from '@/tema/tema';

/** Un curso de la cinta: el nombre filtra y el área elige el glifo. */
export interface CursoCinta {
  id: string;
  titulo: string;
  area: string;
}

/**
 * Lo que la pantalla necesita, venga de donde venga: las notas del propio
 * alumno o, en el portal de padres, las del hijo elegido. Las cuentas y los
 * colores son los mismos; cambia la persona gramatical.
 */
export interface FuenteNotas {
  titulo: string;
  bajada: string;
  /** «propia»: «tus notas, no te queda…»; «tercera»: «las notas, no le queda…». */
  persona: 'propia' | 'tercera';
  cursos: NotasCurso[];
  oficiales: { slug: string; nota: number; logro: string | null }[];
  periodos: Periodo[];
  periodoActivo: string | undefined;
  alElegirPeriodo: (id: string) => void;
  cargando: boolean;
  refrescando: boolean;
  error: ErrorApi | null;
  recargar: () => void;
  cinta: CursoCinta[];
  cargandoCinta: boolean;
  abrirCurso: (nombreCurso: string) => void;
  /** Inicio del alumno ya muestra el título en su cabecera compartida. */
  mostrarEncabezado?: boolean;
}

const TEXTOS = {
  propia: {
    que: 'tus notas',
    mejores: 'Tus mejores notas',
    sinMejores: 'Cuando te pongan notas, acá verás las más altas.',
    sinPendientes: 'No te queda ningún criterio sin nota.',
    sinNotas: 'Todavía no tenés notas cargadas.',
    bajoMinimo: (minimo: number) => `Estás por debajo de ${minimo}, la nota mínima para aprobar.`,
    cinta: 'Tus cursos',
  },
  tercera: {
    que: 'las notas',
    mejores: 'Mejores notas',
    sinMejores: 'Cuando le pongan notas, acá verás las más altas.',
    sinPendientes: 'No queda ningún criterio sin nota.',
    sinNotas: 'Todavía no tiene notas cargadas.',
    bajoMinimo: (minimo: number) => `Está por debajo de ${minimo}, la nota mínima para aprobar.`,
    cinta: 'Cursos del estudiante',
  },
} as const;

type Textos = (typeof TEXTOS)[keyof typeof TEXTOS];

/**
 * Las notas (`NotasPage`): curso por curso, cada competencia y sus
 * criterios, con el promedio, las mejores notas y lo que falta corregir. Va
 * dentro de la `Pagina` de cada portal.
 */
export function PantallaNotas({
  titulo,
  bajada,
  persona,
  cursos: notasPorCurso,
  oficiales,
  periodos,
  periodoActivo,
  alElegirPeriodo,
  cargando,
  refrescando,
  error,
  recargar,
  cinta,
  cargandoCinta,
  abrirCurso,
  mostrarEncabezado = true,
}: FuenteNotas) {
  const textos = TEXTOS[persona];
  const { singular } = useRotuloPeriodo();
  const [busqueda, setBusqueda] = useState('');

  const oficialPorSlug = useMemo(() => new Map(oficiales.map((n) => [n.slug, n])), [oficiales]);

  const cursos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return notasPorCurso;
    return notasPorCurso
      .map((c) => ({
        ...c,
        competencias: c.curso.toLowerCase().includes(q)
          ? c.competencias
          : c.competencias.filter(
              (k) => k.label.toLowerCase().includes(q) || k.criterios.some((cr) => cr.label.toLowerCase().includes(q)),
            ),
      }))
      .filter((c) => c.competencias.length > 0);
  }, [busqueda, notasPorCurso]);

  const general = promedio(notasPorCurso.map((c) => oficialPorSlug.get(c.slug)?.nota ?? promedioCurso(c)));
  const destacadas = ultimasNotas(notasPorCurso, 5);
  const pendientes = sinCorregir(notasPorCurso);

  const primeraCarga = cargando && notasPorCurso.length === 0;
  const releyendo = useRefrescoVisible(refrescando);
  const enGris = primeraCarga || releyendo;

  return (
    <>
      {mostrarEncabezado && <Encabezado titulo={titulo} bajada={bajada} />}

      {error ? <EstadoCarga cargando={false} error={error} recargar={recargar} que={textos.que} /> : null}

      <View style={estilos.controles}>
        <Buscador valor={busqueda} alCambiar={setBusqueda} placeholder="Buscá un curso, competencia o criterio…" style={estilos.buscador} />
        {periodos.length > 0 && periodoActivo && (
          <Selector
            Icono={CalendarRange}
            titulo={singular}
            valor={periodoActivo}
            opciones={periodos.map((p) => ({
              valor: p.id,
              rotulo: `${singular}: ${p.numero}`,
              detalle: `${p.iniciaEn} → ${p.terminaEn}`,
            }))}
            alElegir={alElegirPeriodo}
          />
        )}
        <CintaCursos cursos={cinta} cargando={cargandoCinta} etiqueta={textos.cinta} activo={busqueda} alElegir={setBusqueda} />
      </View>

      {enGris ? (
        <ZonaEsqueleto que={textos.que}>
          <View style={estilos.columna}>
            {[0, 1, 2].map((i) => (
              <TarjetaEsqueleto key={i} />
            ))}
          </View>
        </ZonaEsqueleto>
      ) : cursos.length === 0 ? (
        <VacioPunteado
          texto={
            busqueda.trim()
              ? `No encontramos notas que coincidan con «${busqueda}».`
              : `Todavía no hay cursos con notas en este ${singular.toLowerCase()}.`
          }
        />
      ) : (
        <View style={estilos.columna}>
          {cursos.map((curso) => {
            const oficial = oficialPorSlug.get(curso.slug);
            return <TarjetaCurso key={curso.slug} curso={curso} nota={oficial?.nota} logro={logroPorSigla(oficial?.logro)} />;
          })}
        </View>
      )}

      <Promedio valor={enGris ? undefined : general} textos={textos} />

      <PanelLateral titulo={textos.mejores} icono={Sparkles}>
        {enGris
          ? <FilasEsqueleto filas={5} />
          : destacadas.length === 0
            ? (
                <Texto tono="variante" style={{ fontSize: 13, lineHeight: 20, paddingHorizontal: 8, paddingVertical: 10 }}>
                  {textos.sinMejores}
                </Texto>
              )
            : destacadas.map((item) => (
              <FilaPanel
                key={`${item.curso}-${item.id}`}
                titulo={item.label}
                detalle={`${item.curso} · ${item.competencia}`}
                nota={item.nota}
                alPulsar={() => abrirCurso(item.curso)}
              />
            ))}
      </PanelLateral>

      <PanelLateral titulo="Sin corregir" icono={Clock}>
        {enGris ? (
          <FilasEsqueleto filas={3} />
        ) : pendientes.length === 0 ? (
          <Texto tono="variante" style={{ fontSize: 13, lineHeight: 20, paddingHorizontal: 8, paddingVertical: 10 }}>
            {textos.sinPendientes}
          </Texto>
        ) : (
          pendientes.slice(0, 6).map((item) => (
            <FilaPanel
              key={`${item.curso}-${item.id}`}
              titulo={item.label}
              detalle={`${item.curso} · ${item.competencia}`}
              nota={null}
              alPulsar={() => abrirCurso(item.curso)}
            />
          ))
        )}
      </PanelLateral>
    </>
  );
}

/* ── Cinta de cursos ─────────────────────────────────────────────── */

/**
 * La cinta de los cursos (`CarruselCursos`): la lista va dos veces y se
 * desplaza media pista, así el bucle no tiene costura. Tocar un curso filtra
 * por él; volver a tocarlo quita el filtro. Se frena al tocarla.
 */
function CintaCursos({
  cursos,
  cargando,
  etiqueta,
  activo,
  alElegir,
}: {
  cursos: CursoCinta[];
  cargando: boolean;
  etiqueta: string;
  activo: string;
  alElegir: (curso: string) => void;
}) {
  const { c } = useTema();
  const [anchoPista, setAnchoPista] = useState(0);
  const [avance] = useState(() => new Animated.Value(0));
  const animacion = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (anchoPista === 0 || cursos.length === 0) return;
    let vigente = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reducir) => {
      if (!vigente || reducir) return;
      avance.setValue(0);
      animacion.current = Animated.loop(
        Animated.timing(avance, {
          toValue: -anchoPista,
          duration: cursos.length * 5000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
      animacion.current.start();
    });
    return () => {
      vigente = false;
      animacion.current?.stop();
    };
  }, [anchoPista, cursos.length, avance]);

  if (cargando && cursos.length === 0) {
    return (
      <View style={estilos.cinta}>
        {[128, 96, 160, 112].map((ancho, i) => (
          <Esqueleto key={i} ancho={ancho} alto={30} radio={15} />
        ))}
      </View>
    );
  }

  const copia = (n: number) => (
    <View
      key={n}
      onLayout={n === 0 ? (e) => setAnchoPista(e.nativeEvent.layout.width) : undefined}
      style={estilos.copia}
      importantForAccessibility={n === 1 ? 'no-hide-descendants' : 'auto'}
    >
      {cursos.map((curso) => {
        const { Icono } = estiloArea(c, curso.area);
        const marcado = activo === curso.titulo;
        return (
          <Pressable
            key={`${n}-${curso.id}`}
            accessibilityRole="button"
            accessibilityState={{ selected: marcado }}
            onPress={() => alElegir(marcado ? '' : curso.titulo)}
            style={({ pressed }) => [
              estilos.etiquetaCurso,
              marcado || pressed
                ? { backgroundColor: c.primaryContainer, borderColor: c.primaryContainer }
                : { backgroundColor: c.surface, borderColor: c.outlineVariant },
            ]}
          >
            <Icono size={16} strokeWidth={2} color={marcado ? c.primary : c.onSurface} />
            <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 11, lineHeight: 14, color: marcado ? c.primary : c.onSurface }}>
              {curso.titulo}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View
      accessibilityLabel={etiqueta}
      style={estilos.marco}
      onTouchStart={() => animacion.current?.stop()}
      onTouchEnd={() => animacion.current?.start()}
    >
      <Animated.View style={[estilos.pista, { transform: [{ translateX: avance }] }]}>
        {copia(0)}
        {copia(1)}
      </Animated.View>
    </View>
  );
}

/* ── Curso ───────────────────────────────────────────────────────── */

function TarjetaCurso({ curso, nota, logro }: { curso: NotasCurso; nota?: number; logro: Logro | null }) {
  const { c, oscuro } = useTema();
  const { Icono, fondo, color } = estiloArea(c, curso.area);
  /* El promedio oficial del backend manda; el local respalda mientras no corre. */
  const promedioDelCurso = nota ?? promedioCurso(curso);
  const logroDelCurso = logro ?? logroDe(promedioDelCurso);

  return (
    <View style={[estilos.tarjeta, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>
      <View style={[estilos.cabeceraCurso, { borderBottomColor: c.outlineVariant }]}>
        <View style={[estilos.glifo, { backgroundColor: fondo }]} accessibilityLabel={curso.area}>
          <Icono size={18} strokeWidth={2.25} color={color} />
        </View>
        <Texto numberOfLines={1} style={{ flex: 1, fontFamily: FUENTE.negrita, fontSize: 15, lineHeight: 20 }}>
          {curso.curso}
        </Texto>
        <Insignia nota={promedioDelCurso} logro={logroDelCurso} />
      </View>
      <View style={estilos.competencias}>
        {curso.competencias.map((k, i) => (
          <BloqueCompetencia key={k.id} competencia={k} numero={i + 1} />
        ))}
      </View>
    </View>
  );
}

/** Una competencia con su promedio; al abrirla, los criterios con que se calculó. */
function BloqueCompetencia({ competencia, numero }: { competencia: NotasCurso['competencias'][number]; numero: number }) {
  const { c } = useTema();
  const [abierta, setAbierta] = useState(false);
  const media = promedioCompetencia(competencia);
  const logro = logroDe(media);
  const cuantos = competencia.criterios.length;

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: abierta }}
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setAbierta((v) => !v);
        }}
        style={({ pressed }) => [estilos.competencia, pressed && { backgroundColor: c.surfaceContainer }]}
      >
        {({ pressed }) => (
          <>
            <View style={[estilos.numero, { backgroundColor: pressed ? c.action : c.surfaceContainer }]}>
              <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 11, color: pressed ? c.onAction : c.onSurfaceVariant }}>
                {numero}
              </Texto>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Texto numberOfLines={abierta ? undefined : 1} style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 18 }}>
                {competencia.label}
              </Texto>
              <Texto numberOfLines={1} tono="variante" style={{ fontSize: 11, lineHeight: 16 }}>
                {cuantos} {competencia.tareas ? (cuantos === 1 ? 'tarea' : 'tareas') : 'criterios'}
                {logro ? ` · ${logro.label}` : ''}
              </Texto>
            </View>
            <Insignia nota={media} />
            <ChevronDown
              size={14}
              strokeWidth={1.75}
              color={c.onSurfaceVariant}
              style={{ transform: [{ rotate: abierta ? '180deg' : '0deg' }] }}
            />
          </>
        )}
      </Pressable>
      {abierta && (
        <View style={[estilos.criterios, { borderLeftColor: c.outlineVariant }]}>
          {competencia.criterios.map((cr) => (
            <View key={cr.id} style={estilos.criterio}>
              <Texto tono="variante" style={{ flex: 1, fontSize: 13, lineHeight: 20 }}>
                {cr.label}
              </Texto>
              <Insignia nota={cr.nota} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** La nota en píldora, teñida con la escala de logro. */
function Insignia({ nota, logro }: { nota: number | null; logro?: Logro | null }) {
  const { c } = useTema();
  const colores = coloresLogro(c, logro !== undefined ? logro : logroDe(nota));
  return (
    <View style={[estilos.insignia, { backgroundColor: colores.fondo }]}>
      <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 12, lineHeight: 20, color: colores.texto }}>{etiquetaNota(nota)}</Texto>
    </View>
  );
}

function FilaPanel({
  titulo,
  detalle,
  nota,
  alPulsar,
}: {
  titulo: string;
  detalle: string;
  nota: number | null;
  alPulsar: () => void;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={alPulsar}
      style={({ pressed }) => [estilos.filaPanel, pressed && { backgroundColor: c.primaryContainer }]}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto numberOfLines={1} style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, lineHeight: 18 }}>
          {titulo}
        </Texto>
        <Texto numberOfLines={1} tono="variante" style={{ fontSize: 11, lineHeight: 16 }}>
          {detalle}
        </Texto>
      </View>
      <Insignia nota={nota} />
    </Pressable>
  );
}

function Promedio({ valor, textos }: { valor: number | null | undefined; textos: Textos }) {
  const { c, oscuro } = useTema();
  const logro = valor === undefined ? null : logroDe(valor);
  const aprueba = valor !== null && valor !== undefined && valor >= NOTA_APROBATORIA;
  const colores = coloresLogro(c, logro);

  return (
    <View style={[estilos.panel, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>
      <View style={estilos.cabeceraPanel}>
        <TrendingUp size={18} strokeWidth={2} color={c.primary} />
        <Texto style={{ flex: 1, fontFamily: FUENTE.negrita, fontSize: 15, lineHeight: 20 }}>Promedio general</Texto>
      </View>
      {valor === undefined ? (
        <View style={{ marginTop: 12, gap: 8 }}>
          <Esqueleto ancho={110} alto={36} />
          <Esqueleto ancho="80%" alto={12} />
        </View>
      ) : (
        <>
          <View style={estilos.cifra}>
            <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 36, lineHeight: 40 }}>{etiquetaNota(valor)}</Texto>
            <Texto tono="variante" style={{ fontFamily: FUENTE.seminegrita, fontSize: 16, paddingBottom: 4 }}>
              / {NOTA_MAXIMA}
            </Texto>
            {logro && (
              <View style={[estilos.insignia, { backgroundColor: colores.fondo, marginBottom: 6 }]}>
                <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 12, lineHeight: 20, color: colores.texto }}>{logro.sigla}</Texto>
              </View>
            )}
          </View>
          <Texto tono="variante" style={{ marginTop: 4, fontSize: 13, lineHeight: 20 }}>
            {valor === null
              ? textos.sinNotas
              : aprueba
                ? `${logro?.label}. La nota mínima para aprobar es ${NOTA_APROBATORIA}.`
                : textos.bajoMinimo(NOTA_APROBATORIA)}
          </Texto>
        </>
      )}
    </View>
  );
}

function VacioPunteado({ texto }: { texto: string }) {
  const { c } = useTema();
  return (
    <View style={[estilos.vacio, { borderColor: c.outlineVariant }]}>
      <Texto tono="variante" style={{ textAlign: 'center', fontFamily: FUENTE.media }}>
        {texto}
      </Texto>
    </View>
  );
}

function TarjetaEsqueleto() {
  const { c, oscuro } = useTema();
  return (
    <View style={[estilos.tarjeta, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>
      <View style={[estilos.cabeceraCurso, { borderBottomColor: c.outlineVariant }]}>
        <Esqueleto ancho={36} alto={36} radio={10} />
        <Esqueleto ancho="50%" alto={15} />
      </View>
      <View style={[estilos.competencias, { gap: 14, padding: 16 }]}>
        <Esqueleto ancho="80%" alto={13} />
        <Esqueleto ancho="70%" alto={13} />
        <Esqueleto ancho="75%" alto={13} />
      </View>
    </View>
  );
}

function FilasEsqueleto({ filas }: { filas: number }) {
  return (
    <View style={{ gap: 14, paddingVertical: 8 }}>
      {Array.from({ length: filas }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Esqueleto ancho="70%" alto={13} />
            <Esqueleto ancho="45%" alto={10} />
          </View>
          <Esqueleto ancho={32} alto={20} />
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  controles: { gap: 20 },
  buscador: { alignSelf: 'center', width: '100%', maxWidth: 320, minHeight: 40 },
  marco: { overflow: 'hidden', marginHorizontal: -24 },
  pista: { flexDirection: 'row', paddingVertical: 6 },
  copia: { flexDirection: 'row', gap: 10, paddingRight: 10 },
  cinta: { flexDirection: 'row', gap: 10, paddingVertical: 6, overflow: 'hidden' },
  etiquetaCurso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  columna: { gap: 20 },
  tarjeta: { borderRadius: 12, overflow: 'hidden' },
  cabeceraCurso: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  glifo: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  competencias: { padding: 8 },
  competencia: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 8 },
  numero: { width: 20, height: 20, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  criterios: { marginLeft: 16, borderLeftWidth: 1, paddingLeft: 12, paddingVertical: 4 },
  criterio: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 6 },
  insignia: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 1 },
  filaPanel: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 10, borderRadius: 8 },
  panel: { borderRadius: 12, padding: 20 },
  cabeceraPanel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cifra: { marginTop: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  vacio: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 64 },
});
