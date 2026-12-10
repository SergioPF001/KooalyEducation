import { createContext, use, useMemo, useState } from 'react';
import { Image, LayoutAnimation, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Check, ChevronDown, MessageSquareText, Plus, Search, Tag } from 'lucide-react-native';
import { mensajeAmable } from '@/api/errores';
import { CabeceraAlumno } from '@/componentes/alumno/CabeceraAlumno';
import { Buscador } from '@/componentes/portal/Buscador';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Hoja } from '@/componentes/portal/Hoja';
import { Pagina } from '@/componentes/portal/Pagina';
import { Selector } from '@/componentes/portal/Selector';
import {
  Autoria,
  BotonEliminar,
  BotonFijar,
  EtiquetaCategoria,
  EtiquetaFijado,
  PildoraRespuestas,
  PildoraVoto,
} from '@/componentes/foro/Piezas';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import {
  coloresCategoria,
  escaparMarkdown,
  normasComunidad,
  textoPlano,
  useAccionesForo,
  useCategoriasForo,
  useForo,
  useMiAulaForo,
  type CategoriaForo,
  type PostForo,
} from '@/datos/alumno/foro';
import { useSala } from '@/tiempo-real/ProveedorTiempoReal';
import { FUENTE, useTema } from '@/tema/tema';

type Orden = 'recientes' | 'votados' | 'comentados';
const ORDENES: { valor: Orden; rotulo: string; comparar: (a: PostForo, b: PostForo) => number }[] = [
  { valor: 'recientes', rotulo: 'Más recientes', comparar: (a, b) => b.publicado - a.publicado },
  { valor: 'votados', rotulo: 'Más votados', comparar: (a, b) => b.votos - a.votos },
  { valor: 'comentados', rotulo: 'Más comentados', comparar: (a, b) => b.respuestas - a.respuestas },
];

export type PortalForo = 'alumno' | 'docente';

/** El foro es el mismo en los dos portales; solo cambia adónde lleva cada hilo. */
const ContextoPortal = createContext<PortalForo>('alumno');

function useAbrirPost() {
  const portal = use(ContextoPortal);
  return (postId: string) =>
    router.push({ pathname: portal === 'docente' ? '/docente/foro/[postId]' : '/alumno/foro/[postId]', params: { postId } });
}

/** Sin aula no hay foro: el alumno no tiene matrícula; el docente, tutoría. */
const SIN_AULA: Record<PortalForo, string> = {
  alumno: 'No tenés una matrícula activa este año.',
  docente: 'No sos tutor de ningún aula todavía.',
};

export function PantallaForo({ portal }: { portal: PortalForo }) {
  return (
    <ContextoPortal value={portal}>
      <Foro portal={portal} />
    </ContextoPortal>
  );
}

/**
 * El marco del alumno —el de Mis chats o Actividades semanales—: su cabecera
 * con «atrás», fondo claro y tarjetas con sombra. El docente sigue con el
 * marco de su portal.
 */
export function useMarcoForo(portal: PortalForo | undefined, titulo: string) {
  const { c } = useTema();
  return portal === 'alumno'
    ? { cabecera: <CabeceraAlumno titulo={titulo} atras />, fondo: c.surface, relleno: { paddingHorizontal: 20, paddingTop: 16 } }
    : { relleno: { paddingTop: 20 } };
}

/** Las tarjetas sueltas (la comunidad, las normas) sobre el fondo de cada portal. */
function useFondoTarjeta() {
  const { c, oscuro } = useTema();
  if (use(ContextoPortal) !== 'alumno') return { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface };
  return oscuro
    ? { backgroundColor: c.surfaceContainerLowest }
    : { backgroundColor: c.surface, boxShadow: '0 1px 2px rgba(15,23,42,0.05), 0 2px 6px -2px rgba(15,23,42,0.08)' };
}

/** El foro del aula (`ForoPage`). */
function Foro({ portal }: { portal: PortalForo }) {
  const { c } = useTema();
  const { aulas, cargando: cargandoAulas, error: errorAulas, recargar: recargarAulas } = useMiAulaForo();
  const [aulaId, setAulaId] = useState<string | undefined>(undefined);
  const aula = aulas.find((a) => a.aulaId === aulaId) ?? aulas[0];
  const { posts, cargando, error, recargar } = useForo(aula?.aulaId);
  const { votar, publicar, fijar, eliminarPost } = useAccionesForo();
  const { materias, tipos, idsDe, estiloDe } = useCategoriasForo();

  /* Alguien publica, responde o vota en esta aula: se relee sola. */
  useSala('aula', aula?.aulaId, 'foro:cambio', () => recargar());

  const [busqueda, setBusqueda] = useState('');
  const [filtros, setFiltros] = useState<string[]>([]);
  const [orden, setOrden] = useState<Orden>('recientes');
  const [eligiendo, setEligiendo] = useState(false);
  const [componiendo, setComponiendo] = useState(false);

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    const deMateria = filtros.filter((f) => materias.some((m) => m.nombre === f));
    const deTipo = filtros.filter((f) => tipos.some((t) => t.nombre === f));
    const comparar = ORDENES.find((o) => o.valor === orden)?.comparar ?? ORDENES[0]!.comparar;
    return posts
      .filter((p) => !deMateria.length || p.categorias.some((x) => deMateria.includes(x)))
      .filter((p) => !deTipo.length || p.categorias.some((x) => deTipo.includes(x)))
      .filter((p) => !texto || p.titulo.toLowerCase().includes(texto) || p.cuerpo.toLowerCase().includes(texto) || p.autor.toLowerCase().includes(texto))
      .sort(comparar);
  }, [posts, busqueda, filtros, orden, materias, tipos]);

  const alternarFiltro = (nombre: string) => setFiltros((f) => (f.includes(nombre) ? f.filter((x) => x !== nombre) : [...f, nombre]));
  const alumno = portal === 'alumno';
  const { relleno, ...marco } = useMarcoForo(portal, 'Foro del aula');

  if (!cargandoAulas && !errorAulas && aulas.length === 0) {
    return (
      <Pagina migas={{ grupos: ['Comunidad'], actual: 'Foro' }} atras bordeInferior {...marco} contenido={alumno ? relleno : undefined}>
        <EstadoVacio titulo="Sin foro por ahora" descripcion={SIN_AULA[portal]} Icono={MessageSquareText} />
      </Pagina>
    );
  }

  return (
    <Pagina
      migas={{ grupos: ['Comunidad'], actual: 'Foro' }}
      atras
      bordeInferior
      {...marco}
      alRecargar={() => {
        recargarAulas();
        recargar();
      }}
      contenido={{ ...relleno, gap: alumno ? 14 : 12 }}
    >
      {(errorAulas ?? error) && (
        <EstadoCarga cargando={false} error={errorAulas ?? error} recargar={() => (recargarAulas(), recargar())} que="el foro" />
      )}

      {aula && <TarjetaComunidad nombre={aula.nombre} />}

      <View style={estilos.herramientas}>
        <Buscador valor={busqueda} alCambiar={setBusqueda} placeholder="Buscar…" relleno style={{ flex: 1, minHeight: 38 }} />
        <Pressable
          accessibilityRole="button"
          onPress={() => setEligiendo(true)}
          style={({ pressed }) => [estilos.filtro, { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface }]}
        >
          <Tag size={15} strokeWidth={1.75} color={c.onSurfaceVariant} />
          <Texto numberOfLines={1} tono="variante" style={{ maxWidth: 110, fontFamily: FUENTE.media }}>
            {filtros.length === 0 ? 'Categorías' : filtros.length === 1 ? filtros[0] : `${filtros[0]} +${filtros.length - 1}`}
          </Texto>
          <ChevronDown size={15} strokeWidth={1.75} color={c.onSurfaceVariant} />
        </Pressable>
      </View>

      <View style={estilos.herramientas}>
        {aulas.length > 1 && aula && (
          <Selector etiqueta="Aula:" valor={aula.aulaId} opciones={aulas.map((a) => ({ valor: a.aulaId, rotulo: a.nombre }))} alElegir={setAulaId} />
        )}
        <Selector etiqueta="Ordenar por:" titulo="Ordenar" valor={orden} opciones={ORDENES} alElegir={setOrden} />
        <Pressable
          accessibilityRole="button"
          onPress={() => setComponiendo(true)}
          style={({ pressed }) => [
            estilos.nuevo,
            alumno
              ? { backgroundColor: pressed ? c.actionActive : c.action }
              : { backgroundColor: c.inverseSurface, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Plus size={15} strokeWidth={2} color={alumno ? c.onAction : c.inverseOnSurface} />
          <Texto style={{ fontFamily: FUENTE.media, color: alumno ? c.onAction : c.inverseOnSurface }}>Nuevo post</Texto>
        </Pressable>
      </View>

      {(cargando || cargandoAulas) && posts.length === 0 ? (
        <ZonaEsqueleto que="el foro">
          <View style={{ gap: 18 }}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={{ gap: 8 }}>
                <Esqueleto ancho={180} alto={14} />
                <Esqueleto ancho="85%" alto={20} />
                <Esqueleto ancho="100%" alto={14} />
                <Esqueleto ancho="60%" alto={14} />
              </View>
            ))}
          </View>
        </ZonaEsqueleto>
      ) : posts.length === 0 ? (
        <EstadoVacio
          Icono={MessageSquareText}
          titulo="Todavía no hay publicaciones"
          descripcion="Sé la primera persona en iniciar una conversación para tu aula."
          accion="Crear publicación"
          alAccion={() => setComponiendo(true)}
        />
      ) : visibles.length === 0 ? (
        <EstadoVacio
          Icono={Search}
          titulo="No hay publicaciones que coincidan"
          descripcion="Probá cambiando la búsqueda o quitando algún filtro."
          accion="Restablecer filtros"
          compacto
          alAccion={() => {
            setBusqueda('');
            setFiltros([]);
          }}
        />
      ) : (
        <View>
          {visibles.map((post) => (
            <TarjetaPost
              key={post.id}
              post={post}
              estiloDe={estiloDe}
              alVotar={() => void votar('post', post.id).then(recargar)}
              alFijar={() => void fijar(post.id, !post.fijado).then(recargar)}
              alEliminar={() => void eliminarPost(post.id).then(recargar)}
            />
          ))}
        </View>
      )}

      <Normas />

      <Hoja visible={eligiendo} alCerrar={() => setEligiendo(false)} titulo="Categorías">
        <Pressable accessibilityRole="button" onPress={() => setFiltros([])} style={estilos.opcionFiltro}>
          <Texto style={{ fontFamily: filtros.length ? FUENTE.normal : FUENTE.seminegrita, color: filtros.length ? c.onSurfaceVariant : c.onSurface }}>
            Todas
          </Texto>
        </Pressable>
        <ApartadoFiltro rotulo="Categoría" categorias={materias} marcadas={filtros} alAlternar={alternarFiltro} />
        <ApartadoFiltro rotulo="Tipo de hilo" categorias={tipos} marcadas={filtros} alAlternar={alternarFiltro} />
      </Hoja>

      <DialogoNuevoPost
        visible={componiendo}
        materias={materias}
        tipos={tipos}
        alCerrar={() => setComponiendo(false)}
        alPublicar={(datos) =>
          publicar({ titulo: datos.titulo, cuerpo: datos.cuerpo, categoriaIds: idsDe(datos.categorias), aulaId: aula?.aulaId }).then(() => {
            setComponiendo(false);
            recargar();
          })
        }
      />
    </Pagina>
  );
}

/** La cabecera de la comunidad: la portada y quién la forma (`PanelComunidad`). */
function TarjetaComunidad({ nombre }: { nombre: string }) {
  const fondo = useFondoTarjeta();
  return (
    <View style={[estilos.comunidad, fondo]}>
      <Image source={require('../../../assets/portal/foro-comunidad.jpg')} style={{ width: '100%', height: 110 }} resizeMode="cover" />
      <View style={{ padding: 16, gap: 6 }}>
        <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 15 }}>Foro de {nombre}</Texto>
        <Texto tono="variante" style={{ lineHeight: 22 }}>
          Espacio privado para los alumnos y el tutor de esta aula.
        </Texto>
      </View>
    </View>
  );
}

function Normas() {
  const { c } = useTema();
  const fondo = useFondoTarjeta();
  const [abierta, setAbierta] = useState<number | null>(null);
  return (
    <View style={[estilos.normas, fondo]}>
      <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 15, paddingBottom: 4 }}>Normas de la comunidad</Texto>
      {normasComunidad.map((n, i) => (
        <View key={n.titulo} style={i > 0 && { borderTopWidth: 1, borderTopColor: c.outlineVariant }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: abierta === i }}
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setAbierta(abierta === i ? null : i);
            }}
            style={estilos.norma}
          >
            <Texto style={{ flex: 1, fontFamily: FUENTE.media }}>{n.titulo}</Texto>
            <ChevronDown size={16} strokeWidth={1.75} color={c.onSurfaceVariant} style={{ transform: [{ rotate: abierta === i ? '180deg' : '0deg' }] }} />
          </Pressable>
          {abierta === i && (
            <Texto tono="variante" style={{ paddingBottom: 14, lineHeight: 21 }}>
              {n.detalle}
            </Texto>
          )}
        </View>
      ))}
    </View>
  );
}

function TarjetaPost({
  post,
  estiloDe,
  alVotar,
  alFijar,
  alEliminar,
}: {
  post: PostForo;
  estiloDe: ReturnType<typeof useCategoriasForo>['estiloDe'];
  alVotar: () => void;
  alFijar: () => void;
  alEliminar: () => void;
}) {
  const { c, oscuro } = useTema();
  const abrirPost = useAbrirPost();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={post.titulo}
      onPress={() => abrirPost(post.id)}
      style={({ pressed }) => [
        estilos.post,
        post.fijado
          ? { backgroundColor: oscuro ? c.brandA20 : c.primaryContainer, marginBottom: 4 }
          : { borderBottomWidth: 1, borderBottomColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : 'transparent' },
      ]}
    >
      {post.fijado && <EtiquetaFijado />}
      <Autoria autor={post.autor} docente={post.docente} hace={post.hace} sobreAcento={post.fijado} />
      <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 19, lineHeight: 28 }}>{post.titulo}</Texto>
      {post.categorias.length > 0 && (
        <View style={estilos.categorias}>
          {post.categorias.map((n) => (
            <EtiquetaCategoria key={n} nombre={n} estilo={estiloDe(n)} />
          ))}
        </View>
      )}
      <Texto numberOfLines={2} tono="variante" style={{ lineHeight: 22 }}>
        {textoPlano(post.cuerpo)}
      </Texto>
      <View style={estilos.acciones}>
        <PildoraVoto votos={post.votos} votado={post.votado ?? false} alPulsar={alVotar} />
        <PildoraRespuestas cantidad={post.respuestas} alPulsar={() => abrirPost(post.id)} />
        {post.puedoModerar && (
          <>
            <BotonFijar fijado={post.fijado ?? false} alPulsar={alFijar} />
            <BotonEliminar etiqueta={`el tema «${post.titulo}»`} alConfirmar={alEliminar} />
          </>
        )}
      </View>
    </Pressable>
  );
}

function ApartadoFiltro({
  rotulo,
  categorias,
  marcadas,
  alAlternar,
}: {
  rotulo: string;
  categorias: CategoriaForo[];
  marcadas: string[];
  alAlternar: (nombre: string) => void;
}) {
  const { c } = useTema();
  if (categorias.length === 0) return null;
  return (
    <View style={{ marginTop: 8 }}>
      <Texto style={[estilos.rotuloApartado, { color: c.onSurfaceVariant }]}>{rotulo.toUpperCase()}</Texto>
      {categorias.map((cat) => {
        const marcada = marcadas.includes(cat.nombre);
        return (
          <Pressable
            key={cat.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: marcada }}
            onPress={() => alAlternar(cat.nombre)}
            style={({ pressed }) => [estilos.opcionFiltro, (marcada || pressed) && { backgroundColor: c.surfaceContainer }]}
          >
            <View style={[estilos.casilla, marcada ? { borderColor: c.primary, backgroundColor: c.primary } : { borderColor: c.outline, backgroundColor: c.surface }]}>
              {marcada && <Check size={11} strokeWidth={3} color={c.onPrimary} />}
            </View>
            <cat.Icono size={15} strokeWidth={1.5} color={marcada ? c.primary : c.outline} />
            <Texto style={{ fontFamily: marcada ? FUENTE.media : FUENTE.normal, color: marcada ? c.primary : c.onSurface }}>{cat.nombre}</Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const TITULO_MINIMO = 5;
const TITULO_MAXIMO = 200;

function DialogoNuevoPost({
  visible,
  materias,
  tipos,
  alCerrar,
  alPublicar,
}: {
  visible: boolean;
  materias: CategoriaForo[];
  tipos: CategoriaForo[];
  alCerrar: () => void;
  alPublicar: (datos: { titulo: string; cuerpo: string; categorias: string[] }) => Promise<unknown>;
}) {
  const { c } = useTema();
  const [titulo, setTitulo] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [categorias, setCategorias] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const largo = titulo.trim().length;
  const corto = largo > 0 && largo < TITULO_MINIMO;
  const listo = largo >= TITULO_MINIMO && largo <= TITULO_MAXIMO && cuerpo.trim().length > 0 && !enviando;

  const cerrar = () => {
    alCerrar();
    setError('');
  };

  const enviar = async () => {
    setEnviando(true);
    setError('');
    try {
      await alPublicar({ titulo: titulo.trim(), cuerpo: escaparMarkdown(cuerpo.trim()), categorias });
      setTitulo('');
      setCuerpo('');
      setCategorias([]);
    } catch (problema) {
      setError(mensajeAmable(problema));
    } finally {
      setEnviando(false);
    }
  };

  const fichas = (rotulo: string, lista: CategoriaForo[], bordeMarcado = false) =>
    lista.length === 0 ? null : (
      <View style={{ gap: 8 }}>
        <Texto style={[estilos.rotuloApartado, { color: c.onSurfaceVariant }]}>{rotulo.toUpperCase()}</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {lista.map((cat) => {
            const marcada = categorias.includes(cat.nombre);
            const colores = coloresCategoria(c, cat);
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="button"
                accessibilityState={{ selected: marcada }}
                onPress={() => setCategorias((cs) => (cs.includes(cat.nombre) ? cs.filter((x) => x !== cat.nombre) : [...cs, cat.nombre]))}
                style={[
                  estilos.ficha,
                  marcada
                    ? { borderColor: bordeMarcado ? c.onSurface : 'transparent', backgroundColor: colores.fondo === 'transparent' ? c.surfaceContainer : colores.fondo }
                    : { borderColor: c.outlineVariant },
                ]}
              >
                <cat.Icono size={13} strokeWidth={2} color={marcada ? colores.texto : c.onSurfaceVariant} />
                <Texto style={{ fontFamily: FUENTE.media, fontSize: 13, color: marcada ? colores.texto : c.onSurfaceVariant }}>{cat.nombre}</Texto>
              </Pressable>
            );
          })}
        </View>
      </View>
    );

  return (
    <Hoja visible={visible} alCerrar={cerrar} titulo="Nuevo post" alto="92%">
      <View style={{ gap: 16, paddingBottom: 8 }}>
        <View style={{ gap: 6 }}>
          <Texto style={{ fontFamily: FUENTE.seminegrita }}>Título</Texto>
          <TextInput
            value={titulo}
            onChangeText={(v) => {
              setTitulo(v);
              setError('');
            }}
            maxLength={TITULO_MAXIMO}
            placeholder="¿Sobre qué querés hablar?"
            placeholderTextColor={c.onSurfaceVariant}
            style={[estilos.campo, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainer, color: c.onSurface }]}
          />
          <Texto variante="detalle" style={{ color: corto ? c.error : c.onSurfaceVariant }}>
            {corto
              ? `${TITULO_MINIMO - largo === 1 ? 'Falta 1 carácter' : `Faltan ${TITULO_MINIMO - largo} caracteres`}: el título necesita al menos ${TITULO_MINIMO}.`
              : `Mínimo ${TITULO_MINIMO} caracteres.`}
          </Texto>
        </View>
        {fichas('Categoría', materias)}
        {fichas('Tipo de hilo', tipos, true)}
        <View style={{ gap: 6 }}>
          <Texto style={{ fontFamily: FUENTE.seminegrita }}>Mensaje</Texto>
          <TextInput
            value={cuerpo}
            onChangeText={setCuerpo}
            multiline
            placeholder="Escribí tu mensaje…"
            placeholderTextColor={c.onSurfaceVariant}
            style={[estilos.campo, estilos.mensaje, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainer, color: c.onSurface }]}
          />
        </View>
        {error ? (
          <View style={{ borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: c.errorContainer }}>
            <Texto style={{ fontFamily: FUENTE.media, color: c.onErrorContainer }}>No se pudo publicar: {error}</Texto>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          <Pressable accessibilityRole="button" onPress={cerrar} style={({ pressed }) => [estilos.botonDialogo, { borderWidth: 1, borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface }]}>
            <Texto style={{ fontFamily: FUENTE.media, fontSize: 15 }}>Cancelar</Texto>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!listo}
            onPress={() => void enviar()}
            style={({ pressed }) => [estilos.botonDialogo, { backgroundColor: pressed ? c.actionActive : c.action, opacity: listo ? 1 : 0.5 }]}
          >
            <Texto style={{ fontFamily: FUENTE.media, fontSize: 15, color: c.onAction }}>{enviando ? 'Publicando…' : 'Publicar'}</Texto>
          </Pressable>
        </View>
      </View>
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  herramientas: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  filtro: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12 },
  nuevo: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 11, paddingHorizontal: 14, marginLeft: 'auto' },
  comunidad: { borderRadius: 12, overflow: 'hidden' },
  normas: { borderRadius: 12, paddingHorizontal: 20, paddingVertical: 16, marginTop: 12 },
  norma: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  post: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 12, gap: 6 },
  categorias: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 2 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingTop: 6 },
  opcionFiltro: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 10 },
  rotuloApartado: { paddingHorizontal: 10, paddingBottom: 4, paddingTop: 4, fontFamily: FUENTE.seminegrita, fontSize: 11, letterSpacing: 0.8 },
  casilla: { width: 16, height: 16, borderRadius: 5, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  ficha: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  campo: { minHeight: 42, borderWidth: 1, borderRadius: 8, paddingHorizontal: 14, fontFamily: FUENTE.normal, fontSize: 15 },
  mensaje: { minHeight: 130, paddingTop: 10, paddingBottom: 10, textAlignVertical: 'top' },
  botonDialogo: { height: 40, borderRadius: 7, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
});
