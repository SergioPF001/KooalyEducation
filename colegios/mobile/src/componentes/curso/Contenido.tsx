import { Fragment, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Eye, ExternalLink, FileSpreadsheet, FileText, ImageIcon, Play, Presentation, Video } from 'lucide-react-native';
import { fuenteArchivo } from '@/api/archivos';
import { useVistaArchivo } from '@/componentes/portal/VisorArchivo';
import { VisorImagenes } from '@/componentes/portal/VisorImagenes';
import { sePuedePrevisualizar, VistaPreviaMaterial } from './VistaPreviaMaterial';
import { Texto } from '@/componentes/ui/Texto';
import type { BloqueContenido } from '@/datos/alumno/curso';
import { FUENTE, useTema } from '@/tema/tema';

/**
 * El cuerpo de una lección o la consigna de una tarea (`BloquesContenido` de
 * la web): cada bloque donde el docente lo puso. `vistaPrevia` lo pide solo el
 * material de clase: ahí los archivos se ven sin tocar «Abrir».
 */
export function Bloque({ bloque, vistaPrevia = false }: { bloque: BloqueContenido; vistaPrevia?: boolean }) {
  switch (bloque.tipo) {
    case 'subtitulo':
      return <Texto style={estilos.subtitulo}>{bloque.texto}</Texto>;
    case 'lista':
      return (
        <View style={estilos.lista}>
          {bloque.items.map((item, i) => (
            <Vineta key={i} marca="•">
              <TextoRico texto={item} />
            </Vineta>
          ))}
        </View>
      );
    case 'imagen':
      return <ImagenBloque archivoId={bloque.archivoId} alt={bloque.alt} pie={bloque.pie} />;
    case 'archivo':
      return <ArchivoBloque archivoId={bloque.archivoId} nombre={bloque.nombre} peso={bloque.peso} vistaPrevia={vistaPrevia} />;
    case 'enlace':
      return <EnlaceBloque url={bloque.url} titulo={bloque.titulo} />;
    case 'video':
      return <VideoBloque url={bloque.url} titulo={bloque.titulo} />;
    default:
      return bloque.html ? (
        <HtmlSimple html={bloque.texto} />
      ) : (
        <Texto style={estilos.parrafo}>
          <TextoRico texto={bloque.texto} />
        </Texto>
      );
  }
}

/* ── Texto con negritas y enlaces ───────────────────────────────── */

const URL_PARTIR = /((?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,;:!?'"])/gi;
const ES_URL = /^(?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,;:!?'"]$/i;

const abrirUrl = (url: string) => void Linking.openURL(url.startsWith('http') ? url : `https://${url}`);

/** Negrita lo marcado con `**` y enlace lo que sea una dirección. Va dentro de un `<Texto>`. */
export function TextoRico({ texto }: { texto: string }) {
  return (
    <>
      {texto.split('**').map((parte, i) =>
        i % 2 === 1 ? (
          <Text key={i} style={{ fontFamily: FUENTE.negrita }}>
            <ConEnlaces texto={parte} />
          </Text>
        ) : (
          <ConEnlaces key={i} texto={parte} />
        ),
      )}
    </>
  );
}

export function ConEnlaces({ texto }: { texto: string }) {
  const { c } = useTema();
  return (
    <>
      {texto.split(URL_PARTIR).map((parte, i) =>
        ES_URL.test(parte) ? (
          <Text
            key={i}
            accessibilityRole="link"
            onPress={() => abrirUrl(parte)}
            style={{ color: c.primary, fontFamily: FUENTE.seminegrita, textDecorationLine: 'underline' }}
          >
            {parte}
          </Text>
        ) : (
          <Fragment key={i}>{parte}</Fragment>
        ),
      )}
    </>
  );
}

/* ── HTML del editor ────────────────────────────────────────────── */

/**
 * El HTML que guarda el editor del docente, ya saneado por el backend: solo
 * `b strong i em u ul ol li br p div a[href]`. Con un repertorio tan corto
 * basta un intérprete propio; una librería entera de HTML sería más peso que
 * la app.
 */
type Nodo = { tipo: 'texto'; texto: string } | { tipo: 'etiqueta'; nombre: string; href?: string; hijos: Nodo[] };

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decodificar = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (todo, ent: string) => {
    if (ent[0] === '#') {
      const codigo = ent[1] === 'x' || ent[1] === 'X' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      return Number.isFinite(codigo) ? String.fromCodePoint(codigo) : todo;
    }
    return ENTIDADES[ent.toLowerCase()] ?? todo;
  });

function analizar(html: string): Nodo[] {
  const raiz: Nodo = { tipo: 'etiqueta', nombre: 'raiz', hijos: [] };
  const pila: Extract<Nodo, { tipo: 'etiqueta' }>[] = [raiz as Extract<Nodo, { tipo: 'etiqueta' }>];
  const patron = /<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/gi;
  for (let m = patron.exec(html); m; m = patron.exec(html)) {
    const actual = pila[pila.length - 1];
    if (!actual) break;
    if (m[4] !== undefined) {
      actual.hijos.push({ tipo: 'texto', texto: decodificar(m[4]) });
      continue;
    }
    const cierre = m[1] === '/';
    const nombre = (m[2] ?? '').toLowerCase();
    if (nombre === 'br') {
      actual.hijos.push({ tipo: 'texto', texto: '\n' });
      continue;
    }
    if (cierre) {
      const indice = pila.map((n) => n.nombre).lastIndexOf(nombre);
      if (indice > 0) pila.length = indice;
      continue;
    }
    const href = /href\s*=\s*"([^"]*)"/i.exec(m[3] ?? '')?.[1];
    const nuevo: Extract<Nodo, { tipo: 'etiqueta' }> = { tipo: 'etiqueta', nombre, hijos: [], ...(href ? { href: decodificar(href) } : {}) };
    actual.hijos.push(nuevo);
    pila.push(nuevo);
  }
  return raiz.tipo === 'etiqueta' ? raiz.hijos : [];
}

const BLOQUE = new Set(['p', 'div', 'ul', 'ol', 'li']);
const esBloque = (n: Nodo) => n.tipo === 'etiqueta' && BLOQUE.has(n.nombre);

export function HtmlSimple({ html }: { html: string }) {
  const nodos = analizar(html);
  return <View style={estilos.html}>{bloques(nodos, 'h')}</View>;
}

/** En contexto de bloque: agrupa lo que va en línea en un solo párrafo. */
function bloques(nodos: Nodo[], clave: string): ReactNode[] {
  const salida: ReactNode[] = [];
  let enLineaPendiente: Nodo[] = [];
  const vaciar = () => {
    const contenido = enLineaPendiente.filter((n) => n.tipo !== 'texto' || n.texto.trim() !== '' || n.texto === '\n');
    if (contenido.length > 0) {
      salida.push(
        <Texto key={`${clave}-p${salida.length}`} style={estilos.parrafo}>
          {enLineaPendiente.map((n, i) => enLinea(n, `${clave}-i${salida.length}-${i}`))}
        </Texto>,
      );
    }
    enLineaPendiente = [];
  };
  nodos.forEach((n, i) => {
    if (!esBloque(n)) {
      enLineaPendiente.push(n);
      return;
    }
    vaciar();
    if (n.tipo !== 'etiqueta') return;
    if (n.nombre === 'ul' || n.nombre === 'ol') {
      const items = n.hijos.filter((h) => h.tipo === 'etiqueta' && h.nombre === 'li');
      salida.push(
        <View key={`${clave}-l${i}`} style={estilos.lista}>
          {items.map((li, k) => (
            <Vineta key={k} marca={n.nombre === 'ol' ? `${k + 1}.` : '•'}>
              {li.tipo === 'etiqueta' ? li.hijos.map((h, j) => enLinea(h, `${clave}-l${i}-${k}-${j}`)) : null}
            </Vineta>
          ))}
        </View>,
      );
      return;
    }
    salida.push(...bloques(n.hijos, `${clave}-${i}`));
  });
  vaciar();
  return salida;
}

/** En contexto de línea: negrita, cursiva, subrayado, enlaces y saltos. */
function enLinea(n: Nodo, clave: string): ReactNode {
  if (n.tipo === 'texto') return <Fragment key={clave}>{n.texto}</Fragment>;
  const hijos = n.hijos.map((h, i) => enLinea(h, `${clave}-${i}`));
  switch (n.nombre) {
    case 'b':
    case 'strong':
      return (
        <Text key={clave} style={{ fontFamily: FUENTE.negrita }}>
          {hijos}
        </Text>
      );
    case 'i':
    case 'em':
      return (
        <Text key={clave} style={{ fontStyle: 'italic' }}>
          {hijos}
        </Text>
      );
    case 'u':
      return (
        <Text key={clave} style={{ textDecorationLine: 'underline' }}>
          {hijos}
        </Text>
      );
    case 'a':
      return <EnlaceEnLinea key={clave} href={n.href}>{hijos}</EnlaceEnLinea>;
    default:
      /* Un bloque metido en una línea (p dentro de li): su texto, en línea. */
      return <Fragment key={clave}>{hijos}</Fragment>;
  }
}

function EnlaceEnLinea({ href, children }: { href?: string; children: ReactNode }) {
  const { c } = useTema();
  return (
    <Text
      accessibilityRole="link"
      onPress={href ? () => void Linking.openURL(href) : undefined}
      style={{ color: c.primary, fontFamily: FUENTE.seminegrita, textDecorationLine: 'underline' }}
    >
      {children}
    </Text>
  );
}

function Vineta({ marca, children }: { marca: string; children: ReactNode }) {
  return (
    <View style={estilos.vineta}>
      <Texto style={[estilos.parrafo, estilos.marca]}>{marca}</Texto>
      <Texto style={[estilos.parrafo, { flex: 1 }]}>{children}</Texto>
    </View>
  );
}

/* ── Imagen, archivo, enlace y video ─────────────────────────────── */

function ImagenBloque({ archivoId, alt, pie }: { archivoId?: string; alt: string; pie?: string }) {
  const { c } = useTema();
  const [proporcion, setProporcion] = useState(4 / 3);
  const [fallo, setFallo] = useState(false);
  const [abierta, setAbierta] = useState(false);

  if (!archivoId || fallo) {
    return (
      <View style={[estilos.sinImagen, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
        <ImageIcon size={28} strokeWidth={1.5} color={c.onSurfaceVariant} />
        <Texto variante="detalle" tono="variante" style={{ textAlign: 'center' }}>
          {alt}
        </Texto>
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={alt} onPress={() => setAbierta(true)}>
        <Image
          source={fuenteArchivo(archivoId)}
          onLoad={(e) => {
            const { width, height } = e.nativeEvent.source;
            if (width && height) setProporcion(width / height);
          }}
          onError={() => setFallo(true)}
          resizeMode="contain"
          style={[estilos.imagen, { aspectRatio: proporcion, borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}
        />
      </Pressable>
      {pie && (
        <Texto variante="detalle" tono="variante">
          {pie}
        </Texto>
      )}
      {abierta && <VisorImagenes imagenes={[{ id: archivoId, nombre: alt }]} inicial={0} alCerrar={() => setAbierta(false)} />}
    </View>
  );
}

/** El icono que le toca a un archivo por su extensión. */
function IconoArchivo({ nombre, color }: { nombre: string; color: string }) {
  if (/\.(png|jpe?g|gif|webp)$/i.test(nombre)) return <ImageIcon size={20} strokeWidth={1.75} color={color} />;
  if (/\.(xlsx?|csv)$/i.test(nombre)) return <FileSpreadsheet size={20} strokeWidth={1.75} color={color} />;
  if (/\.(pptx?)$/i.test(nombre)) return <Presentation size={20} strokeWidth={1.75} color={color} />;
  return <FileText size={20} strokeWidth={1.75} color={color} />;
}

const ES_IMAGEN = /\.(png|jpe?g|gif|webp)$/i;

/**
 * Un archivo del material. Con `vistaPrevia` —el material de clase— lo que el
 * teléfono puede mostrar se ve ahí mismo: las imágenes como imagen y los PDF
 * (y en iPhone, Word, Excel y PowerPoint) en su recuadro. Lo demás, o si la
 * vista previa falla, es la ficha con «Abrir».
 */
export function ArchivoBloque({
  archivoId,
  nombre,
  peso,
  vistaPrevia = false,
}: {
  archivoId: string;
  nombre: string;
  peso?: string;
  vistaPrevia?: boolean;
}) {
  const { c } = useTema();
  const [sinVista, setSinVista] = useState(false);

  if (vistaPrevia && !sinVista) {
    if (ES_IMAGEN.test(nombre)) return <ImagenBloque archivoId={archivoId} alt={nombre} />;
    if (sePuedePrevisualizar(nombre, peso)) {
      return (
        <VistaPreviaMaterial
          archivoId={archivoId}
          nombre={nombre}
          peso={peso}
          icono={<IconoArchivo nombre={nombre} color={c.onSurfaceVariant} />}
          alFallar={() => setSinVista(true)}
        />
      );
    }
  }
  return <FichaMaterial archivoId={archivoId} nombre={nombre} peso={peso} />;
}

/** La ficha con nombre y peso y el botón «Abrir». */
function FichaMaterial({ archivoId, nombre, peso }: { archivoId: string; nombre: string; peso?: string }) {
  const { c } = useTema();
  const { abrir, abriendo, vista } = useVistaArchivo(archivoId, nombre);

  return (
    <>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir ${nombre}`}
      onPress={() => void abrir()}
      style={({ pressed }) => [
        estilos.archivo,
        { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surfaceContainerLow },
      ]}
    >
      <IconoArchivo nombre={nombre} color={c.onSurfaceVariant} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto numberOfLines={2} style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 20 }}>
          {nombre}
        </Texto>
        {peso ? (
          <Texto variante="detalle" tono="variante">
            {peso}
          </Texto>
        ) : null}
      </View>
      <View style={[estilos.abrir, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
        {abriendo ? <ActivityIndicator size="small" color={c.onSurface} /> : <Eye size={15} strokeWidth={2} color={c.onSurface} />}
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12 }}>Abrir</Texto>
      </View>
    </Pressable>
    {vista}
    </>
  );
}

function EnlaceBloque({ url, titulo }: { url: string; titulo: string }) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => abrirUrl(url)}
      style={({ pressed }) => [
        estilos.enlace,
        { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surfaceContainerLow },
      ]}
    >
      <ExternalLink size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
      <Texto numberOfLines={1} style={{ flexShrink: 1, fontFamily: FUENTE.media, color: c.primary }}>
        {titulo}
      </Texto>
    </Pressable>
  );
}

/** El id de un video de YouTube, si lo es. */
export function idDeYoutube(valor: string): string | null {
  const m =
    /youtu\.be\/([\w-]{6,20})/i.exec(valor) ??
    /youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)([\w-]{6,20})/i.exec(valor);
  return m?.[1] ?? null;
}

/** Un video: si es de YouTube, su miniatura con el botón de reproducir; si no, el enlace. */
function VideoBloque({ url, titulo }: { url: string; titulo: string }) {
  const { c } = useTema();
  const id = idDeYoutube(url);
  if (!id) {
    return (
      <Pressable
        accessibilityRole="link"
        onPress={() => abrirUrl(url)}
        style={({ pressed }) => [estilos.enlace, { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surfaceContainerLow }]}
      >
        <Video size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
        <Texto numberOfLines={1} style={{ flexShrink: 1, fontFamily: FUENTE.media, color: c.primary }}>
          {titulo}
        </Texto>
      </Pressable>
    );
  }
  return <MiniaturaYoutube id={id} titulo={titulo} url={url} />;
}

export function MiniaturaYoutube({ id, titulo, url }: { id: string; titulo: string; url: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Ver ${titulo} en YouTube`} onPress={() => abrirUrl(url)} style={estilos.video}>
      <Image source={{ uri: `https://img.youtube.com/vi/${id}/hqdefault.jpg` }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View style={estilos.velo}>
        <View style={estilos.play}>
          <Play size={22} strokeWidth={2} color="#ffffff" fill="#ffffff" />
        </View>
      </View>
      <View style={estilos.tituloVideo}>
        <Texto numberOfLines={1} style={{ color: '#ffffff', fontFamily: FUENTE.seminegrita, fontSize: 13 }}>
          {titulo}
        </Texto>
      </View>
    </Pressable>
  );
}

/** Texto plano con enlaces y, si cita un video de YouTube, su miniatura (`TextoConEnlaces`). */
export function TextoConEnlaces({ texto }: { texto: string }) {
  const videos = Array.from(
    new Set(
      texto
        .split(URL_PARTIR)
        .filter((p) => ES_URL.test(p))
        .map((p) => idDeYoutube(p))
        .filter((id): id is string => Boolean(id)),
    ),
  );
  return (
    <View style={{ gap: 12 }}>
      <Texto style={[estilos.parrafo, { fontSize: 15, lineHeight: 24 }]}>
        <ConEnlaces texto={texto} />
      </Texto>
      {videos.map((id) => (
        <MiniaturaYoutube key={id} id={id} titulo="Video de YouTube" url={`https://www.youtube.com/watch?v=${id}`} />
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  subtitulo: { fontFamily: FUENTE.seminegrita, fontSize: 18, lineHeight: 22.5 },
  parrafo: { fontSize: 14, lineHeight: 22.75 },
  html: { gap: 10 },
  lista: { gap: 8, paddingLeft: 4 },
  vineta: { flexDirection: 'row', gap: 8 },
  marca: { minWidth: 14 },
  imagen: { width: '100%', borderRadius: 20, borderWidth: 1 },
  sinImagen: {
    height: 220,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
  },
  archivo: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  abrir: { height: 34, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 7, paddingHorizontal: 10 },
  enlace: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  video: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000000' },
  velo: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' },
  play: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(220,38,38,0.92)', alignItems: 'center', justifyContent: 'center' },
  tituloVideo: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: 'rgba(0,0,0,0.45)' },
});
