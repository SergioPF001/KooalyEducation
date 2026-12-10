import { useEffect, useState, type ReactNode } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowBigUp, ImageIcon, MessageCircle, Pin, PinOff, Trash2 } from 'lucide-react-native';
import { fuenteArchivo } from '@/api/archivos';
import { Texto } from '@/componentes/ui/Texto';
import { coloresCategoria, type EstiloCategoria } from '@/datos/alumno/foro';
import { FUENTE, useTema } from '@/tema/tema';

const AVATAR = require('../../../assets/portal/avatar-foro.png');

/** El retrato del foro: el mismo genérico para todos; identifica el nombre. */
export function AvatarForo({ tamano = 26 }: { tamano?: number }) {
  return <Image source={AVATAR} style={{ width: tamano, height: tamano, borderRadius: tamano / 2 }} />;
}

/** «DOCENTE» junto al nombre (`EtiquetaDocente`); en la mensajería de padres, «TUTOR». */
export function EtiquetaDocente({ sobreAcento = false, texto = 'Docente' }: { sobreAcento?: boolean; texto?: string }) {
  const { c } = useTema();
  return (
    <View style={[estilos.docente, { backgroundColor: sobreAcento ? c.surface : c.primaryContainer }]}>
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 11, letterSpacing: 0.5, color: sobreAcento ? c.primary : c.onPrimaryContainer }}>
        {texto.toUpperCase()}
      </Texto>
    </View>
  );
}

/** Quién y cuándo: el retrato, el nombre, el rótulo de docente y la antigüedad. */
export function Autoria({ autor, docente, hace, sobreAcento, tamano }: { autor: string; docente?: boolean; hace: string; sobreAcento?: boolean; tamano?: number }) {
  return (
    <View style={estilos.autoria}>
      <AvatarForo tamano={tamano} />
      <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 13 }}>{autor}</Texto>
      {docente && <EtiquetaDocente sobreAcento={sobreAcento} />}
      <Texto tono="variante" style={{ fontSize: 13, opacity: 0.6 }}>
        ·
      </Texto>
      <Texto tono="variante" style={{ fontSize: 13 }}>
        {hace}
      </Texto>
    </View>
  );
}

/** Glifo y rótulo; una materia sobre su pastel, un tipo de hilo en gris. */
export function EtiquetaCategoria({ nombre, estilo }: { nombre: string; estilo: EstiloCategoria }) {
  const { c } = useTema();
  const { fondo, texto } = coloresCategoria(c, estilo);
  const { Icono } = estilo;
  return (
    <View style={[estilos.categoria, { backgroundColor: fondo, paddingHorizontal: estilo.pastel === null ? 4 : 10 }]}>
      <Icono size={13} strokeWidth={2} color={texto} />
      <Texto style={{ fontFamily: FUENTE.media, fontSize: 13, lineHeight: 16, color: texto }}>{nombre}</Texto>
    </View>
  );
}

export function PildoraVoto({ votos, votado, alPulsar }: { votos: number; votado: boolean; alPulsar: () => void }) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={votado ? 'Quitar mi voto' : 'Votar'}
      accessibilityState={{ selected: votado }}
      onPress={alPulsar}
      hitSlop={4}
      style={[
        estilos.capsula,
        votado ? { borderColor: c.primary, backgroundColor: c.primaryContainer } : { borderColor: c.outlineVariant, backgroundColor: c.surface, opacity: 0.8 },
      ]}
    >
      <ArrowBigUp size={16} strokeWidth={1.75} color={votado ? c.primary : c.onSurfaceVariant} />
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: votado ? c.primary : c.onSurfaceVariant }}>{votos}</Texto>
    </Pressable>
  );
}

export function PildoraRespuestas({ cantidad, alPulsar }: { cantidad: number; alPulsar?: () => void }) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole={alPulsar ? 'link' : 'text'}
      accessibilityLabel={`${cantidad} respuestas`}
      disabled={!alPulsar}
      onPress={alPulsar}
      style={({ pressed }) => [estilos.capsula, { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface }]}
    >
      <MessageCircle size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
      <Texto tono="variante" style={{ fontFamily: FUENTE.seminegrita, fontSize: 13 }}>
        {cantidad}
      </Texto>
    </Pressable>
  );
}

export function BotonFijar({ fijado, alPulsar, ocupado = false }: { fijado: boolean; alPulsar: () => void; ocupado?: boolean }) {
  const { c } = useTema();
  const Icono = fijado ? PinOff : Pin;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={ocupado}
      onPress={alPulsar}
      style={[
        estilos.capsula,
        fijado ? { borderColor: 'transparent', backgroundColor: c.primaryContainer } : { borderColor: c.outlineVariant, backgroundColor: c.surface },
        ocupado && { opacity: 0.5 },
      ]}
    >
      <Icono size={15} strokeWidth={1.75} color={fijado ? c.onPrimaryContainer : c.onSurfaceVariant} />
      <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: fijado ? c.onPrimaryContainer : c.onSurfaceVariant }}>
        {fijado ? 'Soltar' : 'Fijar'}
      </Texto>
    </Pressable>
  );
}

/** Borrar pide un segundo toque: el primero lo arma y se desarma solo a los 3 s. */
export function BotonEliminar({ etiqueta, alConfirmar, compacto = false }: { etiqueta: string; alConfirmar: () => void; compacto?: boolean }) {
  const { c } = useTema();
  const [armado, setArmado] = useState(false);
  useEffect(() => {
    if (!armado) return;
    const t = setTimeout(() => setArmado(false), 3000);
    return () => clearTimeout(t);
  }, [armado]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={armado ? `Confirmar: eliminar ${etiqueta}` : `Eliminar ${etiqueta}`}
      onPress={() => {
        if (armado) {
          setArmado(false);
          alConfirmar();
        } else setArmado(true);
      }}
      style={[
        estilos.capsula,
        armado
          ? { borderColor: 'transparent', backgroundColor: c.errorContainer }
          : compacto
            ? { borderColor: 'transparent', paddingHorizontal: 8 }
            : { borderColor: c.outlineVariant, backgroundColor: c.surface },
      ]}
    >
      <Trash2 size={15} strokeWidth={1.75} color={armado ? c.onErrorContainer : c.onSurfaceVariant} />
      {(armado || !compacto) && (
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: armado ? c.onErrorContainer : c.onSurfaceVariant }}>
          {armado ? '¿Eliminar?' : 'Eliminar'}
        </Texto>
      )}
    </Pressable>
  );
}

export function EtiquetaFijado() {
  const { c } = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Pin size={13} strokeWidth={2.25} color={c.primary} fill={c.primary} />
      <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 12, color: c.primary }}>Fijado por el profesor</Texto>
    </View>
  );
}

/* ── Cuerpo de un post ───────────────────────────────────────────── */

const MONO = { fontFamily: 'Menlo' };
const VALLA = /^\s*```/;
const VINETA = /^\s*[-*]\s+/;
const NUMERO = /^\s*\d+[.)]\s+/;
const MARCAS =
  /`([^`\n]+)`|!\[((?:\\.|[^\]\\\n])*)\]\(archivo:([0-9a-f-]{36})\)|\[((?:\\.|[^\]\\\n])+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)|\*\*([^\n]+?)\*\*|(?<![\w*\\])\*((?:\\.|[^*\\\n])+?)\*(?![\w*])|(?<![\w\\])_((?:\\.|[^_\\\n])+?)_(?!\w)|\\([\\`*_[\]()!#.-])/gi;

/**
 * El Markdown de un post o una respuesta (`CuerpoForo`): negrita, cursiva,
 * código, enlaces, listas, bloques de código e imágenes del almacén. Nunca
 * llega a ser HTML: lo escribe cualquier alumno.
 */
export function CuerpoForo({ texto, tamano = 14, alto = 22, color }: { texto: string; tamano?: number; alto?: number; color?: string }) {
  const { c } = useTema();
  const renglones = texto.replace(/\r\n?/g, '\n').split('\n');
  const salida: ReactNode[] = [];
  const base = { fontSize: tamano, lineHeight: alto, color: color ?? c.onSurfaceVariant };
  let i = 0;
  while (i < renglones.length) {
    const renglon = renglones[i] ?? '';
    if (VALLA.test(renglon)) {
      const codigo: string[] = [];
      i++;
      while (i < renglones.length && !VALLA.test(renglones[i] ?? '')) codigo.push(renglones[i++] ?? '');
      i++;
      salida.push(
        <View key={salida.length} style={[estilos.codigo, { backgroundColor: c.surfaceContainer }]}>
          <Text style={[MONO, { fontSize: 13, lineHeight: 20, color: color ?? c.onSurface }]}>{codigo.join('\n')}</Text>
        </View>,
      );
      continue;
    }
    const marca = VINETA.test(renglon) ? VINETA : NUMERO.test(renglon) ? NUMERO : null;
    if (marca) {
      const items: string[] = [];
      while (i < renglones.length && marca.test(renglones[i] ?? '')) items.push((renglones[i++] ?? '').replace(marca, ''));
      salida.push(
        <View key={salida.length} style={{ gap: 2, paddingLeft: 4 }}>
          {items.map((item, n) => (
            <View key={n} style={{ flexDirection: 'row', gap: 8 }}>
              <Texto style={[base, { minWidth: 14 }]}>{marca === VINETA ? '•' : `${n + 1}.`}</Texto>
              <Texto style={[base, { flex: 1 }]}>{enLinea(item, c.primary, color ?? c.onSurface)}</Texto>
            </View>
          ))}
        </View>,
      );
      continue;
    }
    if (!renglon.trim()) {
      i++;
      continue;
    }
    const parrafo: string[] = [];
    while (i < renglones.length && (renglones[i] ?? '').trim() && !VALLA.test(renglones[i] ?? '') && !VINETA.test(renglones[i] ?? '') && !NUMERO.test(renglones[i] ?? '')) {
      parrafo.push(renglones[i++] ?? '');
    }
    /* Una imagen sola en su renglón va como bloque, fuera del texto. */
    const imagen = parrafo.length === 1 ? /^!\[((?:\\.|[^\]\\\n])*)\]\(archivo:([0-9a-f-]{36})\)$/i.exec(parrafo[0]?.trim() ?? '') : null;
    if (imagen?.[2]) {
      salida.push(<ImagenForo key={salida.length} id={imagen[2]} />);
      continue;
    }
    salida.push(
      <Texto key={salida.length} style={base}>
        {parrafo.map((r, n) => (
          <Text key={n}>
            {n > 0 && '\n'}
            {enLinea(r, c.primary, color ?? c.onSurface)}
          </Text>
        ))}
      </Texto>,
    );
  }
  return <View style={{ gap: 8 }}>{salida}</View>;
}

function enLinea(texto: string, primario: string, fuerte: string): ReactNode[] {
  const salida: ReactNode[] = [];
  let ultimo = 0;
  for (const m of texto.matchAll(MARCAS)) {
    const inicio = m.index ?? 0;
    if (inicio > ultimo) salida.push(texto.slice(ultimo, inicio));
    const k = salida.length;
    if (m[1] !== undefined) {
      salida.push(
        <Text key={k} style={[MONO, { fontSize: 13 }]}>
          {m[1]}
        </Text>,
      );
    } else if (m[3] !== undefined) {
      salida.push(
        <Text key={k} style={{ color: primario }}>
          [imagen]
        </Text>,
      );
    } else if (m[4] !== undefined) {
      const href = m[5] ?? '';
      salida.push(
        <Text key={k} accessibilityRole="link" onPress={() => void Linking.openURL(href)} style={{ color: primario, fontFamily: FUENTE.media, textDecorationLine: 'underline' }}>
          {enLinea(m[4], primario, fuerte)}
        </Text>,
      );
    } else if (m[6] !== undefined) {
      salida.push(
        <Text key={k} style={{ fontFamily: FUENTE.seminegrita, color: fuerte }}>
          {enLinea(m[6], primario, fuerte)}
        </Text>,
      );
    } else if (m[9] !== undefined) {
      salida.push(m[9]);
    } else {
      salida.push(
        <Text key={k} style={{ fontStyle: 'italic' }}>
          {enLinea(m[7] ?? m[8] ?? '', primario, fuerte)}
        </Text>,
      );
    }
    ultimo = inicio + m[0].length;
  }
  if (ultimo < texto.length) salida.push(texto.slice(ultimo));
  return salida;
}

function ImagenForo({ id }: { id: string }) {
  const { c } = useTema();
  const [proporcion, setProporcion] = useState(4 / 3);
  const [fallo, setFallo] = useState(false);
  if (fallo) {
    return (
      <View style={[estilos.sinImagen, { backgroundColor: c.surfaceContainer }]}>
        <ImageIcon size={20} strokeWidth={1.75} color={c.onSurfaceVariant} />
      </View>
    );
  }
  return (
    <Image
      source={fuenteArchivo(id)}
      resizeMode="contain"
      onLoad={(e) => {
        const { width, height } = e.nativeEvent.source;
        if (width && height) setProporcion(width / height);
      }}
      onError={() => setFallo(true)}
      style={{ width: '100%', aspectRatio: proporcion, maxHeight: 320, borderRadius: 8, borderWidth: 1, borderColor: c.outlineVariant }}
    />
  );
}

const estilos = StyleSheet.create({
  docente: { height: 18, borderRadius: 5, paddingHorizontal: 6, justifyContent: 'center' },
  autoria: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 },
  categoria: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingVertical: 4 },
  capsula: { height: 30, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 15, borderWidth: 1, paddingHorizontal: 12 },
  codigo: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 },
  sinImagen: { width: 192, height: 128, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
