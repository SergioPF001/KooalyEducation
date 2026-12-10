import { useMiAulaForo } from '@/datos/docente';
import { createContext, use, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Hash, MessageSquarePlus, MessagesSquare, Search, VolumeOff, X } from 'lucide-react-native';
import type { ChatResumen, Contacto } from '@contrato';
import { mensajeAmable, ErrorApi } from '@/api/errores';
import { EtiquetaDocente } from '@/componentes/foro/Piezas';
import { Avatar } from '@/componentes/portal/Avatar';
import { Buscador } from '@/componentes/portal/Buscador';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Pagina } from '@/componentes/portal/Pagina';
import { Resaltado } from '@/componentes/mensajeria/Resaltado';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { adelanto, horaCorta, useChats } from '@/datos/mensajeria';
import { useSesion } from '@/sesion/ProveedorSesion';
import { FUENTE, useTema } from '@/tema/tema';
import { CabeceraAlumno } from '@/componentes/alumno/CabeceraAlumno';
import { AdelantoChat } from '@/componentes/mensajeria/AdelantoChat';
type Filtro = 'todos' | 'grupos';
const FILTROS = [
  {
    id: 'todos',
    label: 'Todos',
  },
  {
    id: 'grupos',
    label: 'Grupos',
  },
] as const;
export type PortalMensajes = 'alumno' | 'docente' | 'apoderado';

/** La mensajería es la misma en los tres portales; solo cambia adónde lleva cada chat. */
const ContextoPortal = createContext<PortalMensajes>('alumno');
const RUTA_CHAT = {
  alumno: '/alumno/chat/[chatId]',
  docente: '/docente/chat/[chatId]',
  apoderado: '/apoderado/chat/[chatId]',
} as const;
function useAbrirChat() {
  const portal = use(ContextoPortal);
  return (chatId: string) =>
    router.push({
      pathname: RUTA_CHAT[portal],
      params: {
        chatId,
      },
    });
}
export function PantallaMensajes({ portal }: { portal: PortalMensajes }) {
  return (
    <ContextoPortal value={portal}>
      <Mensajes />
    </ContextoPortal>
  );
}

/** La mensajería (`MensajeriaPage`): en el teléfono, la lista; el hilo se abre encima. */
function Mensajes() {
  const { c } = useTema();
  const portal = use(ContextoPortal);
  const abrirChat = useAbrirChat();
  const { usuario } = useSesion();
  const { chats, contactos, cargando, error, recargar, escribirA } = useChats();
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [buscando, setBuscando] = useState(false);
  const q = busqueda.trim().toLowerCase();
  const visibles = useMemo(() => {
    const base = filtro === 'grupos' ? chats.filter(ch => ch.tipo === 'grupo') : chats;
    if (!q) return base;
    return base.filter(ch => ch.titulo.toLowerCase().includes(q) || adelanto(ch).toLowerCase().includes(q));
  }, [chats, filtro, q]);

  /* Las cuentas que coinciden abren —o recuperan— un chat con esa persona. */
  const personas = useMemo(() => {
    if (!q || filtro === 'grupos') return [];
    const vistas = new Set<string>();
    return contactos.filter(
      p =>
        !vistas.has(p.usuarioId) &&
        !!vistas.add(p.usuarioId) &&
        (p.nombre.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          p.relacion.toLowerCase().includes(q))
    );
  }, [contactos, filtro, q]);

  /* Un apoderado solo puede escribir a los docentes de sus hijos y al tutor
     de su aula —lo decide el backend—, y la lista es corta: se ofrece entera,
     sin tener que saber el nombre del profesor. Un bloque por hijo, con el
     tutor primero; quien ya tiene chat abierto sale arriba, en los chats. */
  const directorio = useMemo(() => {
    if (portal !== 'apoderado' || q || filtro === 'grupos') return [];
    const abiertos = new Set(
      chats.flatMap(ch =>
        ch.tipo === 'directa' ? ch.participantes.filter(p => p.usuarioId !== usuario?.id).map(p => p.usuarioId) : []
      )
    );
    const grupos = new Map<string, Contacto[]>();
    for (const p of contactos) {
      if (abiertos.has(p.usuarioId)) continue;
      const rotulo = p.alumno ? `Docentes de ${p.alumno}` : 'Personas del colegio';
      grupos.set(rotulo, [...(grupos.get(rotulo) ?? []), p]);
    }
    return [...grupos].map(([rotulo, personas]) => ({
      rotulo,
      personas,
    }));
  }, [portal, q, filtro, chats, contactos, usuario?.id]);
  const escribirAPersona = async (p: Contacto) => {
    try {
      const id = await escribirA(p.usuarioId);
      setBusqueda('');
      abrirChat(id);
    } catch (e) {
      Alert.alert('No se pudo abrir el chat', e instanceof ErrorApi ? mensajeAmable(e) : 'Inténtalo de nuevo.');
    }
  };
  return (
    <Pagina
      migas={{
        grupos: ['Comunidad'],
        actual: 'Mensajería',
      }}
      cabecera={
        <CabeceraAlumno
          inicio={`/${portal}`}
          titulo="Mis Chats"
          derecha={
            <View style={estilos.accionesCabecera}>
              {portal === 'alumno' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Foro del aula"
                  onPress={() => router.push('/alumno/foro')}
                  style={({ pressed }) => [
                    estilos.buscar,
                    {
                      opacity: pressed ? 0.55 : 1,
                    },
                  ]}
                >
                  <MessagesSquare size={22} color={c.onSurface} />
                </Pressable>
              )}
              {portal === 'docente' && <AccesoForoDocente />}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={buscando ? 'Cerrar búsqueda' : 'Buscar chats'}
                accessibilityState={{
                  expanded: buscando,
                }}
                onPress={() => {
                  setBuscando(v => !v);
                  setBusqueda('');
                }}
                style={({ pressed }) => [
                  estilos.buscar,
                  {
                    opacity: pressed ? 0.55 : 1,
                  },
                ]}
              >
                {buscando ? <X size={23} color={c.onSurface} /> : <Search size={23} color={c.onSurface} />}
              </Pressable>
            </View>
          }
        />
      }
      fondo={c.surface}
      alRecargar={recargar}
      contenido={[
        estilos.contenido,
        {
          paddingHorizontal: 20,
          paddingTop: 8,
        },
      ]}
    >
      {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="tus conversaciones" />}

      <View style={undefined}>
        <View style={estilos.franjaAlumno}>
          {buscando && (
            <Buscador
              valor={busqueda}
              alCambiar={setBusqueda}
              placeholder="Buscar por nombre o correo…"
              relleno
              autoFocus={true}
            />
          )}
          {
            <View style={estilos.filtrosAlumno}>
              {FILTROS.map(opcion => (
                <Pressable
                  key={opcion.id}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: filtro === opcion.id,
                  }}
                  onPress={() => setFiltro(opcion.id)}
                  style={({ pressed }) => [
                    estilos.filtroAlumno,
                    {
                      borderColor: filtro === opcion.id ? c.primary : 'transparent',
                      backgroundColor:
                        filtro === opcion.id
                          ? c.primaryContainer
                          : pressed
                            ? c.surfaceContainerHigh
                            : c.surfaceContainer,
                    },
                  ]}
                >
                  <Texto
                    style={{
                      fontFamily: FUENTE.media,
                      fontSize: 14,
                      color: filtro === opcion.id ? c.primary : c.onSurface,
                    }}
                  >
                    {opcion.label}
                  </Texto>
                </Pressable>
              ))}
            </View>
          }
        </View>

        <View style={estilos.listaAlumno}>
          {personas.length > 0 && (
            <View style={estilos.bloque}>
              <Texto
                style={[
                  estilos.rotuloBloque,
                  {
                    color: c.onSurfaceVariant,
                  },
                ]}
              >
                PERSONAS DEL COLEGIO
              </Texto>
              {personas.map(p => (
                <FilaPersona
                  key={p.usuarioId}
                  persona={p}
                  termino={busqueda}
                  alPulsar={() => void escribirAPersona(p)}
                />
              ))}
              {visibles.length > 0 && (
                <Texto
                  style={[
                    estilos.rotuloBloque,
                    {
                      color: c.onSurfaceVariant,
                      paddingTop: 12,
                    },
                  ]}
                >
                  CHATS
                </Texto>
              )}
            </View>
          )}

          {cargando && chats.length === 0 ? (
            <ZonaEsqueleto que="tus conversaciones">
              <View
                style={[
                  estilos.bloque,
                  {
                    gap: 0,
                  },
                ]}
              >
                {Array.from(
                  {
                    length: 6,
                  },
                  (_, i) => (
                    <View
                      key={i}
                      style={[
                        estilos.fila,
                        {
                          paddingHorizontal: 0,
                          paddingVertical: 20,
                          borderBottomWidth: 1,
                          borderBottomColor: c.outlineVariant,
                        },
                      ]}
                    >
                      <Esqueleto ancho={40} alto={40} radio={20} />
                      <View
                        style={{
                          flex: 1,
                          gap: 6,
                        }}
                      >
                        <Esqueleto ancho="55%" alto={14} />
                        <Esqueleto ancho="80%" alto={12} />
                      </View>
                      <Esqueleto ancho={36} alto={10} />
                    </View>
                  )
                )}
              </View>
            </ZonaEsqueleto>
          ) : visibles.length === 0 && personas.length === 0 && directorio.length === 0 ? (
            <Texto tono="variante" style={estilos.vacio}>
              {q
                ? 'Ningún chat coincide. Probá con el nombre o el correo de la persona.'
                : 'Todavía no hay conversaciones. Buscá a alguien por nombre o correo.'}
            </Texto>
          ) : (
            <View
              style={[
                estilos.bloque,
                {
                  gap: 0,
                },
              ]}
            >
              {visibles.map(ch => (
                <FilaChat key={ch.id} chat={ch} miId={usuario?.id ?? ''} termino={busqueda} />
              ))}
            </View>
          )}

          {!(cargando && chats.length === 0) &&
            directorio.map(g => (
              <View key={g.rotulo} style={estilos.bloque}>
                <Texto
                  style={[
                    estilos.rotuloBloque,
                    {
                      color: c.onSurfaceVariant,
                      paddingTop: 12,
                    },
                  ]}
                >
                  {g.rotulo.toUpperCase()}
                </Texto>
                {g.personas.map(p => (
                  <FilaPersona
                    key={`${p.alumnoId ?? ''}-${p.usuarioId}`}
                    persona={p}
                    termino=""
                    etiqueta={p.esTutor ? 'Tutor' : undefined}
                    alPulsar={() => void escribirAPersona(p)}
                  />
                ))}
              </View>
            ))}
        </View>
      </View>
    </Pagina>
  );
}

function FilaChat({ chat, miId, termino }: { chat: ChatResumen; miId: string; termino: string }) {
  const abrirChat = useAbrirChat();
  const otro = chat.participantes.find(p => p.usuarioId !== miId);
  return (
    <FilaChatAlumno chat={chat} otroAvatar={otro?.avatarUrl} termino={termino} alPulsar={() => abrirChat(chat.id)} />
  );
}

/** En Inicio/Chat del alumno cada conversación ocupa una fila con separador. */
function FilaChatAlumno({
  chat,
  otroAvatar,
  termino,
  alPulsar,
}: {
  chat: ChatResumen;
  otroAvatar?: string | null;
  termino: string;
  alPulsar: () => void;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${chat.titulo}${chat.sinLeer ? ', sin leer' : ''}${chat.silenciada ? ', silenciado' : ''}`}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.filaAlumno,
        pressed && {
          backgroundColor: c.surfaceContainerLow,
        },
      ]}
    >
      {chat.tipo === 'grupo' ? (
        <View
          style={[
            estilos.avatarGrupo,
            {
              backgroundColor: c.primaryContainer,
            },
          ]}
        >
          <Hash size={24} strokeWidth={1.75} color={c.primary} />
        </View>
      ) : (
        <Avatar nombre={chat.titulo} url={otroAvatar} tamano={44} tono="gris" />
      )}
      <View
        style={[
          estilos.textosAlumno,
          {
            borderBottomColor: c.outlineVariant,
          },
        ]}
      >
        <View style={estilos.lineaAlumno}>
          <Texto
            numberOfLines={1}
            style={{
              flex: 1,
              fontFamily: FUENTE.seminegrita,
              fontSize: 16,
              lineHeight: 24,
            }}
          >
            <Resaltado texto={chat.titulo} termino={termino} />
          </Texto>
          <Texto
            tono="variante"
            style={{
              fontSize: 11,
            }}
          >
            {chat.ultimoMensajeEn ? horaCorta(chat.ultimoMensajeEn) : ''}
          </Texto>
        </View>
        <View style={estilos.lineaAlumno}>
          <AdelantoChat
            chat={chat}
            termino={termino}
            tamano={14}
            alto={22}
            style={{
              flex: 1,
            }}
          />
          {chat.silenciada && <VolumeOff size={15} color={c.onSurfaceVariant} />}
          {chat.sinLeer > 0 && (
            <View
              accessibilityLabel={`${chat.sinLeer} mensajes sin leer`}
              style={[
                estilos.punto,
                {
                  backgroundColor: chat.silenciada ? c.onSurfaceVariant : c.primary,
                },
              ]}
            />
          )}
        </View>
      </View>
    </Pressable>
  );
}
function FilaPersona({
  persona,
  termino,
  etiqueta,
  alPulsar,
}: {
  persona: Contacto;
  termino: string;
  etiqueta?: string;
  alPulsar: () => void;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Escribir a ${persona.nombre}`}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.fila,
        {
          paddingHorizontal: 0,
          paddingVertical: 18,
          borderRadius: 0,
          borderBottomWidth: 1,
          borderBottomColor: c.outlineVariant,
        },
        pressed && {
          opacity: 0.85,
        },
      ]}
    >
      <Avatar nombre={persona.nombre} url={persona.avatarUrl} tamano={40} tono="gris" />
      <View style={estilos.textos}>
        <View style={estilos.nombre}>
          <Texto
            numberOfLines={1}
            style={{
              flexShrink: 1,
              fontFamily: FUENTE.seminegrita,
              fontSize: 14,
              lineHeight: 20,
            }}
          >
            <Resaltado texto={persona.nombre} termino={termino} />
          </Texto>
          {etiqueta && <EtiquetaDocente texto={etiqueta} />}
        </View>
        <Texto
          numberOfLines={1}
          tono="variante"
          style={{
            fontSize: 13,
            lineHeight: 20,
          }}
        >
          <Resaltado texto={persona.relacion} termino={termino} />
        </Texto>
      </View>
      <MessageSquarePlus size={17} strokeWidth={1.75} color={c.onSurfaceVariant} />
    </Pressable>
  );
}
const estilos = StyleSheet.create({
  accionesCabecera: {
    flexDirection: 'row',
    gap: 8,
  },
  buscar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  franjaAlumno: {
    gap: 14,
    paddingBottom: 12,
  },
  filtrosAlumno: {
    flexDirection: 'row',
    gap: 8,
  },
  filtroAlumno: {
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: 99,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listaAlumno: {
    gap: 0,
  },
  filaAlumno: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 86,
  },
  avatarGrupo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textosAlumno: {
    flex: 1,
    minWidth: 0,
    minHeight: 86,
    paddingVertical: 18,
    justifyContent: 'center',
    gap: 3,
    borderBottomWidth: 1,
  },
  lineaAlumno: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contenido: {
    paddingTop: 0,
    gap: 0,
  },
  titulo: {
    paddingVertical: 16,
    fontSize: 24,
    lineHeight: 32,
  },
  caja: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  franja: {
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  lista: {
    padding: 12,
    gap: 8,
  },
  bloque: {
    gap: 8,
  },
  rotuloBloque: {
    paddingHorizontal: 4,
    fontFamily: FUENTE.seminegrita,
    fontSize: 10,
    lineHeight: 16,
    letterSpacing: 0.8,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textos: {
    flex: 1,
    minWidth: 0,
  },
  nombre: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  extremo: {
    alignItems: 'flex-end',
    gap: 4,
  },
  marcas: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  punto: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  vacio: {
    paddingHorizontal: 12,
    paddingVertical: 40,
    textAlign: 'center',
    fontFamily: FUENTE.media,
    fontSize: 13,
  },
});
function AccesoForoDocente() {
  const { aulas } = useMiAulaForo();
  const { c } = useTema();
  if (!aulas.length) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Foro del aula"
      onPress={() => router.push('/docente/foro')}
      style={estilos.buscar}
    >
      <MessagesSquare size={22} color={c.onSurface} />
    </Pressable>
  );
}
