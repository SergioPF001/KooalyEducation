import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import type { ChatResumen, Mensaje } from '@contrato';
import { api } from '@/api/endpoints';
import { formatoPeso } from '@/api/archivos';
import { useAdjuntos } from '@/consultas/useAdjuntos';
import { useConsulta } from '@/consultas/useConsulta';
import { useSesion } from '@/sesion/ProveedorSesion';
import { useSala, useSalaUsuario } from '@/tiempo-real/ProveedorTiempoReal';
import { avisarSincronizacion } from '@/tiempo-real/sincronizacion';

/**
 * La mensajería, con las reglas de `useMensajeria` de `@kooaly/api`. En el
 * teléfono la lista y el hilo son dos pantallas, así que se parte en dos:
 * `useChats` para la lista y `useHilo` para la conversación abierta.
 */

export const horaCorta = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function etiquetaDia(fecha: Date): string {
  const hoy = new Date();
  const ayer = new Date(hoy);
  ayer.setDate(hoy.getDate() - 1);
  if (fecha.toDateString() === hoy.toDateString()) return 'Hoy';
  if (fecha.toDateString() === ayer.toDateString()) return 'Ayer';
  return fecha.toLocaleDateString('es-PE', { day: 'numeric', month: 'long' });
}

function suscribirEstadoApp(avisar: () => void) {
  const suscripcion = AppState.addEventListener('change', avisar);
  return () => suscripcion.remove();
}

/** Si la app está al frente: en segundo plano nadie está leyendo el chat. */
function useAppActiva(): boolean {
  return useSyncExternalStore(suscribirEstadoApp, () => AppState.currentState === 'active', () => true);
}

/** El adelanto que se lee en la lista: el resumen del servidor (ver `adelantoChat`). */
export { adelanto, autorDelUltimo, rotuloAdjunto } from './adelantoChat';

/** Los chats y el directorio, con el punto de «no leído» en vivo. */
export function useChats() {
  const chats = useConsulta((senal) => api.chats(senal), [], { temas: ['mensajeria'] });
  const contactos = useConsulta((senal) => api.contactos(senal), []);

  /* Cualquier mensaje de cualquiera de los chats propios relee la lista. */
  useSalaUsuario(undefined, () => chats.recargar());

  /** Abre —o recupera— el chat con alguien: lo crea el servidor. */
  const escribirA = useCallback(
    async (usuarioId: string) => {
      const conversacion = await api.abrirDirecta(usuarioId);
      chats.recargar();
      return conversacion.id;
    },
    [chats],
  );

  return {
    chats: chats.datos ?? [],
    contactos: contactos.datos ?? [],
    cargando: chats.cargando,
    refrescando: chats.refrescando,
    error: chats.error,
    recargar: () => {
      chats.recargar();
      contactos.recargar();
    },
    escribirA,
  };
}

export interface MensajeVivo extends Mensaje {
  mio: boolean;
  enVuelo?: boolean;
  /** Rótulo del separador de fecha que va encima, si cambia el día. */
  divisor?: string;
}

/**
 * Una conversación abierta: su hilo, el envío optimista y las opciones.
 * Al enviar el mensaje aparece al instante y luego se confirma con el que
 * devuelve el servidor; si falla, se retira.
 */
export function useHilo(chatId: string) {
  const { usuario } = useSesion();
  const miId = usuario?.id ?? '';

  const chats = useConsulta((senal) => api.chats(senal), [], { temas: ['mensajeria'] });
  const chat: ChatResumen | null = chats.datos?.find((c) => c.id === chatId) ?? null;

  const hilo = useConsulta((senal) => api.mensajes(chatId, undefined, senal), [chatId]);
  const [optimistas, setOptimistas] = useState<MensajeVivo[]>([]);
  const adjuntos = useAdjuntos('mensajes');
  const adjuntosRef = useRef(adjuntos);
  useEffect(() => {
    adjuntosRef.current = adjuntos;
  });

  useSala<Mensaje>('conversacion', chatId, 'mensaje', (mensaje) => {
    if (mensaje.conversacionId === chatId) hilo.recargar();
  });
  useSalaUsuario(undefined, () => chats.recargar());

  const mensajes: MensajeVivo[] = useMemo(() => {
    const guardados = [...(hilo.datos?.datos ?? [])]
      .reverse()
      .map((m) => ({ ...m, mio: m.autorId === miId }));
    const confirmados = new Set(guardados.map((m) => m.id));
    const todos = [...guardados, ...optimistas.filter((m) => !confirmados.has(m.id))];
    let diaAnterior = '';
    return todos.map((m) => {
      const dia = new Date(m.enviadoEn).toDateString();
      const divisor = dia === diaAnterior ? undefined : etiquetaDia(new Date(m.enviadoEn));
      diaAnterior = dia;
      return { ...m, divisor };
    });
  }, [hilo.datos, optimistas, miId]);

  /* Marcar leído sincroniza el servidor con lo que se tiene delante: con la
     app al frente y cada vez que llega algo nuevo. Lo marcado se recuerda
     junto al último mensaje que había, así uno posterior —con el chat
     abierto— vuelve a marcarse. Después se avisa a todas las consultas de la
     mensajería: la lista de chats queda debajo de esta pantalla con su propia
     copia, y al volver tiene que mostrar el punto ya apagado. */
  const appActiva = useAppActiva();
  const marcadoHasta = useRef<string | null>(null);
  const porLeer = chat && chat.sinLeer > 0 ? chat : null;
  const clave = porLeer ? `${porLeer.id}|${porLeer.ultimoMensajeEn ?? ''}` : null;
  useEffect(() => {
    if (!clave || !appActiva || marcadoHasta.current === clave) return;
    marcadoHasta.current = clave;
    void api.marcarChatLeido(chatId).then(
      () => avisarSincronizacion(['mensajeria']),
      () => {
        if (marcadoHasta.current === clave) marcadoHasta.current = null;
      },
    );
  }, [clave, appActiva, chatId]);

  const enviar = useCallback(
    async (cuerpo: string) => {
      const texto = cuerpo.trim();
      const pendientes = adjuntosRef.current;
      const archivoIds = pendientes.idsListos;
      if (!texto && archivoIds.length === 0) return;

      const provisional: MensajeVivo = {
        id: `en-vuelo-${Date.now()}`,
        conversacionId: chatId,
        autorId: miId,
        cuerpo: texto,
        respondeAId: null,
        enviadoEn: new Date().toISOString(),
        editadoEn: null,
        adjuntos: pendientes.adjuntos
          .filter((a) => a.archivoId)
          .map((a) => ({
            id: a.archivoId as string,
            nombre: a.nombre,
            mime: a.mime,
            bytes: a.bytes,
            subidoEn: new Date().toISOString(),
            url: `/archivos/${a.archivoId as string}`,
          })),
        mio: true,
        enVuelo: true,
      };
      setOptimistas((p) => [...p, provisional]);
      pendientes.limpiar();

      try {
        const guardado = await api.enviarMensaje(chatId, texto, archivoIds);
        setOptimistas((p) => p.map((m) => (m.id === provisional.id ? { ...guardado, mio: true } : m)));
        chats.recargar();
      } catch (error) {
        setOptimistas((p) => p.filter((m) => m.id !== provisional.id));
        throw error;
      }
    },
    [chatId, miId, chats],
  );

  const silenciar = useCallback(
    async (silenciada: boolean) => {
      await api.ajustarChat(chatId, { silenciada });
      /* La lista de chats queda debajo de esta pantalla con su propia copia:
         el aviso la relee también, y al volver ya muestra el chat silenciado. */
      avisarSincronizacion(['mensajeria']);
    },
    [chatId],
  );

  /** Archiva en vez de borrar: el historial puede hacer falta después. */
  const archivar = useCallback(async () => {
    await api.ajustarChat(chatId, { archivada: true });
    avisarSincronizacion(['mensajeria']);
  }, [chatId]);

  const nombreDe = useCallback(
    (autorId: string) =>
      autorId === miId ? 'Tú' : (chat?.participantes.find((p) => p.usuarioId === autorId)?.nombre ?? 'Alguien'),
    [chat, miId],
  );

  const avatarDe = useCallback(
    (autorId: string) =>
      autorId === miId
        ? (usuario?.avatarUrl ?? null)
        : (chat?.participantes.find((p) => p.usuarioId === autorId)?.avatarUrl ?? null),
    [chat, miId, usuario?.avatarUrl],
  );

  /** En un chat de a dos, la persona del otro lado: su retrato va en la cabecera. */
  const otro = chat?.tipo === 'directa' ? (chat.participantes.find((p) => p.usuarioId !== miId) ?? null) : null;

  return {
    chat,
    otro,
    mensajes,
    enviar,
    silenciar,
    archivar,
    nombreDe,
    avatarDe,
    adjuntos,
    cargando: hilo.cargando,
    error: hilo.error ?? chats.error,
    recargar: () => {
      hilo.recargar();
      chats.recargar();
    },
    pesoDe: formatoPeso,
  };
}
