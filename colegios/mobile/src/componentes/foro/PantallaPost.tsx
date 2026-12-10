import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronDown, CornerDownRight, MessageCircle } from 'lucide-react-native';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { Pagina } from '@/componentes/portal/Pagina';
import { Autoria, BotonEliminar, BotonFijar, CuerpoForo, EtiquetaCategoria, EtiquetaFijado, PildoraVoto } from '@/componentes/foro/Piezas';
import { Esqueleto, LineasEsqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import {
  escaparMarkdown,
  useAccionesForo,
  useCategoriasForo,
  useMiAulaForo,
  usePost,
  type RespuestaForo,
} from '@/datos/alumno/foro';
import { useSala } from '@/tiempo-real/ProveedorTiempoReal';
import { FUENTE, useTema } from '@/tema/tema';
import { useMarcoForo, type PortalForo } from './PantallaForo';

/** Un hilo del foro con sus respuestas (`PostPage`). */
export function PantallaPost({ portal }: { portal?: PortalForo }) {
  const { c } = useTema();
  const { relleno, ...marco } = useMarcoForo(portal, 'Publicación');
  const alumno = portal === 'alumno';
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { post, cargando, error, recargar } = usePost(postId);
  const { estiloDe } = useCategoriasForo();
  const { votar, responder, fijar, eliminarPost, eliminarRespuesta } = useAccionesForo();
  const { aulas } = useMiAulaForo();
  const [borrador, setBorrador] = useState('');
  const [fijando, setFijando] = useState(false);

  useSala('aula', aulas[0]?.aulaId, 'foro:cambio', () => recargar());

  const migas = { grupos: ['Foro'], actual: 'Hilo' };

  if (cargando && !post) {
    return (
      <Pagina migas={migas} atras bordeInferior {...marco} contenido={alumno ? relleno : undefined}>
        <ZonaEsqueleto que="el hilo">
          <View style={{ gap: 12 }}>
            <Esqueleto ancho={180} alto={14} />
            <Esqueleto ancho="85%" alto={28} />
            <LineasEsqueleto lineas={5} />
          </View>
        </ZonaEsqueleto>
      </Pagina>
    );
  }

  if (!post) {
    return (
      <Pagina migas={migas} atras bordeInferior {...marco} contenido={alumno ? relleno : undefined}>
        {error && error.codigo !== 'NO_ENCONTRADO' ? (
          <EstadoCarga cargando={false} error={error} recargar={recargar} que="el hilo" />
        ) : (
          <EstadoVacio titulo="Este hilo ya no está" descripcion="Puede que lo hayan eliminado." accion="Volver al foro" alAccion={() => router.back()} />
        )}
      </Pagina>
    );
  }

  const enviar = () => {
    const texto = borrador.trim();
    if (!texto) return;
    setBorrador('');
    void responder(post.id, escaparMarkdown(texto)).then(recargar);
  };

  return (
    <Pagina migas={migas} atras bordeInferior {...marco} alRecargar={recargar} contenido={{ ...relleno, gap: 16 }}>
      <View style={{ gap: 12 }}>
        {post.fijado && <EtiquetaFijado />}
        <Autoria autor={post.autor} docente={post.docente} hace={post.hace} />
        <Texto accessibilityRole="header" style={{ fontFamily: FUENTE.negrita, fontSize: 26, lineHeight: 34 }}>
          {post.titulo}
        </Texto>
        {post.categorias.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {post.categorias.map((n) => (
              <EtiquetaCategoria key={n} nombre={n} estilo={estiloDe(n)} />
            ))}
          </View>
        )}
        <CuerpoForo texto={post.cuerpo} tamano={15} alto={24} />
        <View style={estilos.acciones}>
          <PildoraVoto votos={post.votos} votado={post.votado ?? false} alPulsar={() => void votar('post', post.id).then(recargar)} />
          <View style={[estilos.contador, { borderColor: c.outlineVariant, backgroundColor: c.surface }]}>
            <MessageCircle size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
            <Texto tono="variante" style={{ fontFamily: FUENTE.seminegrita, fontSize: 13 }}>
              {post.respuestas.length}
            </Texto>
          </View>
          {post.puedoModerar && (
            <View style={{ flexDirection: 'row', gap: 8, marginLeft: 'auto' }}>
              <BotonFijar
                fijado={post.fijado ?? false}
                ocupado={fijando}
                alPulsar={() => {
                  setFijando(true);
                  void fijar(post.id, !post.fijado)
                    .then(recargar)
                    .finally(() => setFijando(false));
                }}
              />
              <BotonEliminar etiqueta="el tema" alConfirmar={() => void eliminarPost(post.id).then(() => router.back())} />
            </View>
          )}
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <TextInput
          value={borrador}
          onChangeText={setBorrador}
          multiline
          placeholder="Tu respuesta"
          placeholderTextColor={c.onSurfaceVariant}
          accessibilityLabel="Tu respuesta"
          style={[estilos.campo, { borderColor: c.outlineVariant, backgroundColor: c.surfaceContainer, color: c.onSurface }]}
        />
        <Pressable
          accessibilityRole="button"
          disabled={!borrador.trim()}
          onPress={enviar}
          style={({ pressed }) => [estilos.responder, { backgroundColor: pressed ? c.actionActive : c.action, opacity: borrador.trim() ? 1 : 0.5 }]}
        >
          <Texto style={{ fontFamily: FUENTE.media, color: c.onAction }}>Responder</Texto>
        </Pressable>
      </View>

      {post.respuestas.length === 0 ? (
        <Texto tono="variante" style={{ fontSize: 15 }}>
          Todavía no hay respuestas.
        </Texto>
      ) : (
        <HiloRespuestas
          respuestas={post.respuestas}
          puedoModerar={post.puedoModerar ?? false}
          alVotar={(id) => void votar('respuesta', id).then(recargar)}
          alResponder={(respondeAId, cuerpo) => responder(post.id, escaparMarkdown(cuerpo), respondeAId).then(recargar)}
          alEliminar={(id) => void eliminarRespuesta(id).then(recargar)}
        />
      )}
    </Pagina>
  );
}

const MAX_SANGRIA = 4;
type Nodo = RespuestaForo & { hijos: Nodo[] };

/** De la lista plana al árbol; lo que cuelga de algo borrado sube a la raíz. */
function armarArbol(respuestas: RespuestaForo[]): Nodo[] {
  const nodos = new Map<string, Nodo>();
  for (const r of respuestas) nodos.set(r.id, { ...r, hijos: [] });
  const raiz: Nodo[] = [];
  for (const nodo of nodos.values()) {
    const padre = nodo.respondeAId ? nodos.get(nodo.respondeAId) : undefined;
    if (padre) padre.hijos.push(nodo);
    else raiz.push(nodo);
  }
  return raiz;
}

const contar = (n: Nodo): number => n.hijos.reduce((t, h) => t + 1 + contar(h), 0);

function HiloRespuestas({
  respuestas,
  puedoModerar,
  alVotar,
  alResponder,
  alEliminar,
}: {
  respuestas: RespuestaForo[];
  puedoModerar: boolean;
  alVotar: (id: string) => void;
  alResponder: (respondeAId: string, cuerpo: string) => Promise<unknown>;
  alEliminar: (id: string) => void;
}) {
  const { c } = useTema();
  const arbol = useMemo(() => armarArbol(respuestas), [respuestas]);
  return (
    <View>
      {arbol.map((nodo, i) => (
        <View key={nodo.id} style={[{ paddingVertical: 16 }, i > 0 && { borderTopWidth: 1, borderTopColor: c.outlineVariant }]}>
          <Rama nodo={nodo} nivel={0} puedoModerar={puedoModerar} alVotar={alVotar} alResponder={alResponder} alEliminar={alEliminar} />
        </View>
      ))}
    </View>
  );
}

function Rama({
  nodo,
  nivel,
  puedoModerar,
  alVotar,
  alResponder,
  alEliminar,
}: {
  nodo: Nodo;
  nivel: number;
  puedoModerar: boolean;
  alVotar: (id: string) => void;
  alResponder: (respondeAId: string, cuerpo: string) => Promise<unknown>;
  alEliminar: (id: string) => void;
}) {
  const { c } = useTema();
  const [respondiendo, setRespondiendo] = useState(false);
  const [plegado, setPlegado] = useState(false);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const cuelgan = contar(nodo);

  return (
    <View style={{ gap: 8 }}>
      <Autoria autor={nodo.autor} docente={nodo.docente} hace={nodo.hace} tamano={24} />
      <CuerpoForo texto={nodo.cuerpo} />
      <View style={estilos.acciones}>
        <PildoraVoto votos={nodo.votos} votado={nodo.votado ?? false} alPulsar={() => alVotar(nodo.id)} />
        <Pressable accessibilityRole="button" onPress={() => setRespondiendo((v) => !v)} style={estilos.enlaceAccion}>
          <CornerDownRight size={15} strokeWidth={1.75} color={c.onSurfaceVariant} />
          <Texto tono="variante" style={{ fontFamily: FUENTE.seminegrita, fontSize: 13 }}>
            Responder
          </Texto>
        </Pressable>
        {cuelgan > 0 && (
          <Pressable accessibilityRole="button" onPress={() => setPlegado((v) => !v)} style={estilos.enlaceAccion}>
            <ChevronDown size={15} strokeWidth={2} color={c.onSurfaceVariant} style={{ transform: [{ rotate: plegado ? '-90deg' : '0deg' }] }} />
            <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 13 }}>
              {plegado ? `Ver ${cuelgan} respuesta${cuelgan === 1 ? '' : 's'}` : 'Ocultar'}
            </Texto>
          </Pressable>
        )}
        {puedoModerar && <BotonEliminar compacto etiqueta={`la respuesta de ${nodo.autor}`} alConfirmar={() => alEliminar(nodo.id)} />}
      </View>

      {respondiendo && (
        <View style={{ gap: 8 }}>
          <TextInput
            value={texto}
            onChangeText={setTexto}
            multiline
            autoFocus
            placeholder={`Respondé a ${nodo.autor}`}
            placeholderTextColor={c.onSurfaceVariant}
            style={[estilos.campo, { minHeight: 80, borderColor: c.outlineVariant, backgroundColor: c.surfaceContainer, color: c.onSurface }]}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            <Pressable accessibilityRole="button" onPress={() => setRespondiendo(false)} style={({ pressed }) => [estilos.responder, { borderWidth: 1, borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface }]}>
              <Texto style={{ fontFamily: FUENTE.media }}>Cancelar</Texto>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={!texto.trim() || enviando}
              onPress={() => {
                setEnviando(true);
                void alResponder(nodo.id, texto.trim())
                  .then(() => {
                    setTexto('');
                    setRespondiendo(false);
                    setPlegado(false);
                  })
                  .finally(() => setEnviando(false));
              }}
              style={({ pressed }) => [estilos.responder, { backgroundColor: pressed ? c.actionActive : c.action, opacity: texto.trim() && !enviando ? 1 : 0.5 }]}
            >
              <Texto style={{ fontFamily: FUENTE.media, color: c.onAction }}>{enviando ? 'Enviando…' : 'Responder'}</Texto>
            </Pressable>
          </View>
        </View>
      )}

      {cuelgan > 0 && !plegado && (
        <View style={[{ marginTop: 4, gap: 16 }, nivel + 1 < MAX_SANGRIA && { borderLeftWidth: 2, borderLeftColor: c.outlineVariant, paddingLeft: 14 }]}>
          {nodo.hijos.map((h) => (
            <Rama key={h.id} nodo={h} nivel={nivel + 1} puedoModerar={puedoModerar} alVotar={alVotar} alResponder={alResponder} alEliminar={alEliminar} />
          ))}
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  acciones: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingTop: 2 },
  contador: { height: 30, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 15, borderWidth: 1, paddingHorizontal: 12 },
  campo: { minHeight: 96, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, fontFamily: FUENTE.normal, fontSize: 15, textAlignVertical: 'top' },
  responder: { alignSelf: 'flex-end', height: 40, borderRadius: 7, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  enlaceAccion: { height: 30, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 15, paddingHorizontal: 10 },
});
