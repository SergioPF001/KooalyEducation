import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./endpoints";
import { useConsulta } from "./consulta";
import { useSesion } from "./sesion";
import { useAdjuntos } from "./archivos";
import { usePestanaVisible } from "./pantalla";
import { useSalaConversacion, useSalaUsuario } from "./tiempo-real";
import type { ChatResumen, Mensaje } from "./tipos";

/**
 * El chat, completo: lista de conversaciones, hilo abierto y envío.
 *
 * Vive en el paquete compartido y no en cada portal porque los cuatro tienen
 * la misma pantalla de mensajería con el mismo diseño; lo único que cambia es
 * a quién puede escribir cada rol, y eso lo resuelve el backend.
 *
 * Dos decisiones que conviene tener presentes:
 *
 *  · El hilo se pide solo del chat abierto. Traer los mensajes de todas las
 *    conversaciones al entrar sería descargar el historial entero del usuario
 *    para leer uno.
 *
 *  · Al enviar se añade el mensaje de inmediato y luego se confirma con el
 *    que devuelve el servidor. Esperar la ida y vuelta para pintarlo hace que
 *    el chat se sienta roto en una conexión lenta, que es justo donde más se
 *    usa.
 */
export interface MensajeVivo extends Mensaje {
  /** Lo escribí yo; la burbuja va a la derecha. */
  mio: boolean;
  /** Todavía no confirmado por el servidor. */
  enVuelo?: boolean;
}

export interface OpcionesMensajeria {
  /**
   * Si el hilo abierto está a la vista. En el teléfono la lista y el hilo no
   * caben juntos: mientras se ve la lista, el chat elegido por defecto nadie
   * lo leyó y no se marca. Por omisión, sí está a la vista.
   */
  hiloVisible?: boolean;
}

export function useMensajeria({ hiloVisible = true }: OpcionesMensajeria = {}) {
  const { usuario } = useSesion();
  const pestanaVisible = usePestanaVisible();
  const miId = usuario?.id ?? "";

  const chats = useConsulta((senal) => api.chats(senal), []);
  const contactos = useConsulta((senal) => api.contactos(senal), []);

  const [activaId, setActivaId] = useState<string | null>(null);
  const [optimistas, setOptimistas] = useState<MensajeVivo[]>([]);

  /* Los archivos suben al elegirlos, no al enviar: al pulsar «enviar» solo
     viajan los identificadores, que es instantáneo aunque el archivo pese. */
  const adjuntos = useAdjuntos("mensajes");

  /* `enviar` lee los adjuntos por referencia y no por dependencia: el hook
     devuelve un objeto nuevo en cada render, y ponerlo en las dependencias
     cambiaría la identidad de `enviar` en cada tecla que se escribe. */
  const adjuntosRef = useRef(adjuntos);
  adjuntosRef.current = adjuntos;

  const lista = useMemo(() => chats.datos ?? [], [chats.datos]);

  /* Si no hay nada elegido —o lo elegido ya no está— se abre el primero. Se
     deriva en el render en lugar de fijarlo desde un efecto: con el efecto
     habría un paso intermedio con la lista cargada y el panel vacío. */
  const activa: ChatResumen | null =
    lista.find((c) => c.id === activaId) ?? lista[0] ?? null;

  const hilo = useConsulta(
    (senal) =>
      activa
        ? api.mensajes(activa.id, undefined, senal)
        : Promise.resolve(null),
    [activa?.id],
  );

  /* Tiempo real: el hilo abierto se recarga solo con cada mensaje nuevo de esa
     conversación; la lista de chats, con cualquier mensaje de cualquiera de
     las propias —así el punto de "no leído" aparece sin tener el chat
     abierto—. */
  useSalaConversacion(activa?.id, () => hilo.recargar());
  useSalaUsuario(undefined, () => chats.recargar());

  /* Los optimistas son de la conversación en que se escribieron: al cambiar de
     chat se descartan, o aparecerían pegados en el hilo equivocado. */
  const chatDeOptimistas = useRef<string | null>(null);
  if (activa && chatDeOptimistas.current !== activa.id) {
    chatDeOptimistas.current = activa.id;
    if (optimistas.length > 0) setOptimistas([]);
  }

  const mensajes: MensajeVivo[] = useMemo(() => {
    /* El backend pagina del más nuevo al más viejo, porque así el cursor sirve
       para ir hacia atrás; la pantalla los lee al revés. */
    const guardados = [...(hilo.datos?.datos ?? [])]
      .reverse()
      .map((m) => ({ ...m, mio: m.autorId === miId }));

    const confirmados = new Set(guardados.map((m) => m.id));
    return [...guardados, ...optimistas.filter((m) => !confirmados.has(m.id))];
  }, [hilo.datos, optimistas, miId]);

  /* Marcar leído es un efecto de verdad: sincroniza el servidor con lo que el
     usuario tiene delante. Solo con el hilo a la vista y la pestaña al
     frente, y cada vez que llega algo nuevo: lo marcado se recuerda junto al
     último mensaje que había, así un mensaje posterior —con el chat abierto o
     al volver a él— vuelve a marcarse en lugar de dejar el punto encendido. */
  const marcadoHasta = useRef(new Map<string, string>());
  const porLeer = activa && activa.sinLeer > 0 ? activa : null;
  useEffect(() => {
    if (!porLeer || !hiloVisible || !pestanaVisible) return;
    const id = porLeer.id;
    const hasta = porLeer.ultimoMensajeEn ?? "";
    if (marcadoHasta.current.get(id) === hasta) return;

    marcadoHasta.current.set(id, hasta);
    void api.marcarChatLeido(id).then(
      () => chats.recargar(),
      () => {
        if (marcadoHasta.current.get(id) === hasta) marcadoHasta.current.delete(id);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [porLeer?.id, porLeer?.ultimoMensajeEn, porLeer?.sinLeer, hiloVisible, pestanaVisible]);

  const enviar = useCallback(
    async (cuerpo: string) => {
      const texto = cuerpo.trim();
      const pendientes = adjuntosRef.current;
      const archivoIds = pendientes.idsListos;
      /* Un mensaje con solo archivos es válido: se adjunta la separata y ya. */
      if (!activa || (!texto && archivoIds.length === 0)) return;

      const provisional: MensajeVivo = {
        id: `en-vuelo-${Date.now()}`,
        conversacionId: activa.id,
        autorId: miId,
        cuerpo: texto,
        respondeAId: null,
        enviadoEn: new Date().toISOString(),
        editadoEn: null,
        /* Los adjuntos provisionales salen de lo ya subido, así que la burbuja
           los enseña en el acto y con el mismo nombre que tendrán. */
        adjuntos: pendientes.adjuntos
          .filter((a) => a.archivoId)
          .map((a) => ({
            id: a.archivoId as string,
            nombre: a.nombre,
            mime: "",
            bytes: a.bytes,
            subidoEn: new Date().toISOString(),
            url: `/archivos/${a.archivoId as string}`,
          })),
        mio: true,
        enVuelo: true,
      };
      setOptimistas((previos) => [...previos, provisional]);
      pendientes.limpiar();

      try {
        const guardado = await api.enviarMensaje(activa.id, texto, archivoIds);
        setOptimistas((previos) =>
          previos.map((m) =>
            m.id === provisional.id
              ? { ...guardado, mio: true, enVuelo: false }
              : m,
          ),
        );
        chats.recargar();
      } catch (error) {
        /* Se retira el provisional: dejarlo puesto haría creer que se envió. */
        setOptimistas((previos) =>
          previos.filter((m) => m.id !== provisional.id),
        );
        throw error;
      }
    },
    [activa, miId, chats],
  );

  /** Abre —o recupera— el chat con alguien y lo deja seleccionado. */
  const escribirA = useCallback(
    async (usuarioId: string) => {
      const conversacion = await api.abrirDirecta(usuarioId);
      setActivaId(conversacion.id);
      chats.recargar();
      return conversacion.id;
    },
    [chats],
  );

  const silenciar = useCallback(
    async (chatId: string, silenciada: boolean) => {
      await api.ajustarChat(chatId, { silenciada });
      chats.recargar();
    },
    [chats],
  );

  /**
   * Bloquea o desbloquea el hilo.
   *
   * Corta el envío en un solo sentido: quien bloquea deja de poder escribir
   * ahí. No se borra nada ni se avisa al otro lado, y el historial queda —en
   * un colegio, lo que se habló con una familia puede hacer falta después—.
   */
  const bloquear = useCallback(
    async (chatId: string, bloqueada: boolean) => {
      await api.ajustarChat(chatId, { bloqueada });
      chats.recargar();
    },
    [chats],
  );

  /**
   * Quita el chat de la lista.
   *
   * Archiva en vez de borrar: el historial de una conversación entre un
   * docente y una familia puede hacer falta más adelante, y el otro lado no
   * tiene por qué perder su copia porque uno se la quite de la vista.
   */
  const archivar = useCallback(
    async (chatId: string) => {
      await api.ajustarChat(chatId, { archivada: true });
      setActivaId(null);
      chats.recargar();
    },
    [chats],
  );

  /** El nombre de quien escribió, resuelto con los participantes del chat. */
  const nombreDe = useCallback(
    (autorId: string) =>
      autorId === miId
        ? "Tú"
        : (activa?.participantes.find((p) => p.usuarioId === autorId)?.nombre ??
          "Alguien"),
    [activa, miId],
  );

  return {
    miId,
    chats: lista,
    activa,
    activaId: activa?.id ?? null,
    abrir: setActivaId,
    mensajes,
    contactos: contactos.datos ?? [],
    enviar,
    adjuntos: adjuntos.adjuntos,
    adjuntar: adjuntos.agregar,
    quitarAdjunto: adjuntos.quitar,
    limpiarAdjuntos: adjuntos.limpiar,
    subiendoAdjuntos: adjuntos.subiendo,
    escribirA,
    silenciar,
    bloquear,
    archivar,
    nombreDe,
    cargandoChats: chats.cargando,
    cargandoHilo: hilo.cargando,
    error: chats.error ?? hilo.error,
    recargar: chats.recargar,
  };
}
