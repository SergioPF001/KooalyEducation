import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { router, useLocalSearchParams } from 'expo-router';
import { BellOff, Bell, EllipsisVertical, Search, Trash2, X } from 'lucide-react-native';
import { mensajeAmable, ErrorApi } from '@/api/errores';
import { CabeceraAlumno } from '@/componentes/alumno/CabeceraAlumno';
import type { PortalMensajes } from './PantallaMensajes';
import { Avatar } from '@/componentes/portal/Avatar';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { Hoja } from '@/componentes/portal/Hoja';
import { Pagina } from '@/componentes/portal/Pagina';
import { Burbuja } from '@/componentes/mensajeria/Burbuja';
import { Redactor } from '@/componentes/mensajeria/Redactor';
import { Esqueleto, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { MODO_OCULTAR_TECLADO } from '@/componentes/ui/teclado';
import { useHilo } from '@/datos/mensajeria';
import { useCuenta } from '@/datos/comun';
import { FUENTE, useTema } from '@/tema/tema';

/** Una conversación: cabecera, hilo y redactor (la columna derecha de `MensajeriaPage`). */
export function PantallaChat({ portal }: { portal: PortalMensajes }) {
  const { chatId } = useLocalSearchParams<{
    chatId: string;
  }>();
  const { c } = useTema();
  const cuenta = useCuenta();
  const hilo = useHilo(chatId);
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const desplazable = useRef<ComponentRef<typeof KeyboardChatScrollView>>(null);
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return hilo.mensajes;
    return hilo.mensajes.filter(m => m.cuerpo.toLowerCase().includes(q));
  }, [hilo.mensajes, busqueda]);
  const enviar = async () => {
    const cuerpo = texto;
    setTexto('');
    try {
      await hilo.enviar(cuerpo);
    } catch (e) {
      setTexto(cuerpo);
      Alert.alert('No se envió el mensaje', e instanceof ErrorApi ? mensajeAmable(e) : 'Inténtalo de nuevo.');
    }
  };
  const titulo = hilo.chat?.titulo ?? 'Conversación';
  const cabecera = (
    <Cabecera
      alumno={true}
      inicio={`/${portal}`}
      titulo={titulo}
      avatar={hilo.otro?.avatarUrl ?? null}
      silenciada={hilo.chat?.silenciada ?? false}
      busqueda={busqueda}
      alBuscar={setBusqueda}
      alSilenciar={() => void hilo.silenciar(!(hilo.chat?.silenciada ?? false))}
      alEliminar={() =>
        Alert.alert('Eliminar conversación', 'Se quita de tu lista. El historial se conserva para la otra persona.', [
          {
            text: 'Cancelar',
            style: 'cancel',
          },
          {
            text: 'Eliminar',
            style: 'destructive',
            onPress: () => void hilo.archivar().then(() => router.back()),
          },
        ])
      }
    />
  );
  return (
    <Pagina
      migas={{
        actual: titulo,
      }}
      cabecera={cabecera}
      atras
      desplazable={false}
    >
      <View style={estilos.flex}>
        <View
          style={[
            estilos.hilo,
            {
              backgroundColor: c.surface,
            },
          ]}
        >
          {hilo.error && (
            <View
              style={{
                padding: 12,
              }}
            >
              <EstadoCarga cargando={false} error={hilo.error} recargar={hilo.recargar} que="la conversación" />
            </View>
          )}

          <KeyboardChatScrollView
            ref={desplazable}
            style={estilos.flex}
            contentContainerStyle={estilos.mensajes}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={MODO_OCULTAR_TECLADO}
            keyboardLiftBehavior="always"
            onContentSizeChange={() =>
              desplazable.current?.scrollToEnd({
                animated: false,
              })
            }
          >
            {hilo.cargando && visibles.length === 0 ? (
              <HiloEsqueleto />
            ) : visibles.length === 0 ? (
              <Texto tono="variante" style={estilos.vacio}>
                {busqueda.trim()
                  ? 'Ningún mensaje coincide con lo que buscás.'
                  : 'Escribí el primer mensaje de esta conversación.'}
              </Texto>
            ) : (
              visibles.map(m => (
                <View key={m.id} style={estilos.grupo}>
                  {m.divisor && !busqueda.trim() && <Separador rotulo={m.divisor} />}
                  <Burbuja
                    mensaje={m}
                    nombre={hilo.nombreDe(m.autorId)}
                    avatar={hilo.avatarDe(m.autorId)}
                    resaltar={busqueda}
                  />
                </View>
              ))
            )}
          </KeyboardChatScrollView>

          <KeyboardStickyView>
            <Redactor
              miNombre={cuenta.nombreCompleto}
              miAvatar={cuenta.avatar}
              texto={texto}
              alEscribir={setTexto}
              adjuntos={hilo.adjuntos}
              alEnviar={() => void enviar()}
              deshabilitado={
                hilo.chat?.bloqueada ? 'Bloqueaste esta conversación: podés leerla, pero no escribir.' : undefined
              }
            />
          </KeyboardStickyView>
        </View>
      </View>
    </Pagina>
  );
}

/**
 * La cabecera del hilo (`CabeceraChat`): nombre, buscar en el chat y opciones.
 * El alumno integra el regreso y las acciones en una única cabecera.
 */
function Cabecera({
  inicio,
  alumno,
  titulo,
  avatar,
  silenciada,
  busqueda,
  alBuscar,
  alSilenciar,
  alEliminar,
}: {
  inicio: `/${PortalMensajes}`;
  alumno: boolean;
  titulo: string;
  avatar: string | null;
  silenciada: boolean;
  busqueda: string;
  alBuscar: (texto: string) => void;
  alSilenciar: () => void;
  alEliminar: () => void;
}) {
  const { c } = useTema();
  const [buscando, setBuscando] = useState(false);
  const [menu, setMenu] = useState(false);
  const cerrarBusqueda = () => {
    setBuscando(false);
    alBuscar('');
  };
  const acciones = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={buscando ? 'Cerrar la búsqueda' : 'Buscar mensajes'}
        onPress={() => (buscando ? cerrarBusqueda() : setBuscando(true))}
        style={({ pressed }) => [
          estilos.accion,
          pressed && {
            backgroundColor: c.surfaceContainer,
          },
        ]}
      >
        {buscando ? (
          <X size={18} strokeWidth={1.75} color={c.onSurface} />
        ) : (
          <Search size={18} strokeWidth={1.75} color={c.onSurface} />
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Opciones del chat"
        onPress={() => setMenu(true)}
        style={({ pressed }) => [
          estilos.accion,
          pressed && {
            backgroundColor: c.surfaceContainer,
          },
        ]}
      >
        <EllipsisVertical size={18} strokeWidth={1.75} color={c.onSurface} />
      </Pressable>

      <Hoja visible={menu} alCerrar={() => setMenu(false)} titulo="Opciones del chat">
        <Opcion
          icono={silenciada ? Bell : BellOff}
          rotulo={silenciada ? 'Volver a recibir avisos' : 'Silenciar conversación'}
          alPulsar={() => {
            setMenu(false);
            alSilenciar();
          }}
        />
        <Opcion
          icono={Trash2}
          rotulo="Eliminar conversación"
          peligro
          alPulsar={() => {
            setMenu(false);
            setTimeout(alEliminar, 350);
          }}
        />
      </Hoja>
    </View>
  );
  const buscador = (
    <View
      style={[
        estilos.buscar,
        alumno && {
          flex: 0,
        },
        {
          borderColor: c.outlineVariant,
          backgroundColor: c.surfaceContainer,
        },
      ]}
    >
      <Search size={16} strokeWidth={1.75} color={c.onSurfaceVariant} />
      <TextInput
        autoFocus
        value={busqueda}
        onChangeText={alBuscar}
        placeholder="Buscar en esta conversación…"
        placeholderTextColor={c.onSurfaceVariant}
        accessibilityLabel="Buscar mensajes del chat"
        style={[
          estilos.campoBuscar,
          {
            color: c.onSurface,
          },
        ]}
      />
    </View>
  );
  if (alumno) {
    return (
      <CabeceraAlumno inicio={inicio} titulo={titulo} atras derecha={acciones}>
        {buscando && (
          <View
            style={{
              paddingHorizontal: 20,
              paddingBottom: 12,
            }}
          >
            {buscador}
          </View>
        )}
      </CabeceraAlumno>
    );
  }
  return (
    <View
      style={[
        estilos.cabecera,
        {
          borderBottomColor: c.outlineVariant,
        },
      ]}
    >
      {buscando ? (
        buscador
      ) : (
        <>
          <Avatar nombre={titulo} url={avatar} tamano={32} tono="gris" />
          <Texto numberOfLines={1} style={estilos.nombre}>
            {titulo}
          </Texto>
        </>
      )}
      {acciones}
    </View>
  );
}
function Opcion({
  icono: Icono,
  rotulo,
  peligro = false,
  alPulsar,
}: {
  icono: typeof Bell;
  rotulo: string;
  peligro?: boolean;
  alPulsar: () => void;
}) {
  const { c } = useTema();
  const color = peligro ? c.error : c.onSurface;
  return (
    <Pressable
      accessibilityRole="menuitem"
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.opcion,
        pressed && {
          backgroundColor: peligro ? c.errorContainer : c.surfaceContainer,
        },
      ]}
    >
      <Icono size={18} strokeWidth={1.75} color={color} />
      <Texto
        style={{
          fontFamily: FUENTE.media,
          fontSize: 15,
          color,
        }}
      >
        {rotulo}
      </Texto>
    </Pressable>
  );
}
function Separador({ rotulo }: { rotulo: string }) {
  const { c } = useTema();
  return (
    <View style={estilos.separador}>
      <View
        style={[
          estilos.linea,
          {
            backgroundColor: c.outlineVariant,
          },
        ]}
      />
      <Texto
        variante="detalle"
        tono="variante"
        style={{
          fontFamily: FUENTE.media,
        }}
      >
        {rotulo}
      </Texto>
      <View
        style={[
          estilos.linea,
          {
            backgroundColor: c.outlineVariant,
          },
        ]}
      />
    </View>
  );
}
function HiloEsqueleto() {
  return (
    <ZonaEsqueleto que="los mensajes">
      <View
        style={{
          gap: 20,
        }}
      >
        {[false, true, true, false, true].map((mio, i) => (
          <View
            key={i}
            style={[
              {
                flexDirection: 'row',
                gap: 10,
              },
              mio && {
                flexDirection: 'row-reverse',
              },
            ]}
          >
            <Esqueleto ancho={36} alto={36} radio={18} />
            <View
              style={{
                gap: 6,
                alignItems: mio ? 'flex-end' : 'flex-start',
                flex: 1,
              }}
            >
              <Esqueleto ancho={90} alto={12} />
              <Esqueleto ancho={i % 2 ? '70%' : '55%'} alto={40} radio={12} />
            </View>
          </View>
        ))}
      </View>
    </ZonaEsqueleto>
  );
}
const estilos = StyleSheet.create({
  flex: {
    flex: 1,
  },
  hilo: {
    flex: 1,
  },
  cabecera: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 16,
    paddingRight: 14,
    borderBottomWidth: 1,
  },
  nombre: {
    flex: 1,
    fontFamily: FUENTE.negrita,
    fontSize: 15,
    lineHeight: 24,
  },
  buscar: {
    flex: 1,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 19,
    borderWidth: 1,
  },
  campoBuscar: {
    flex: 1,
    fontFamily: FUENTE.normal,
    fontSize: 13,
  },
  accion: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mensajes: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 20,
  },
  grupo: {
    gap: 20,
  },
  vacio: {
    paddingVertical: 64,
    textAlign: 'center',
    fontFamily: FUENTE.media,
  },
  separador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  linea: {
    flex: 1,
    height: 1,
  },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
});
