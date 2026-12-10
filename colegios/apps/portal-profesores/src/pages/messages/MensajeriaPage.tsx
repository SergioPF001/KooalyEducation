import { useEffect, useMemo, useRef, useState } from "react";
import { MessagesSquare } from "lucide-react";
import Sidebar from "../../components/layout/Sidebar";
import TopNavBar from "../../components/layout/TopNavBar";
import MobileNav from "../../components/layout/MobileNav";
import Burbuja from "../../components/mensajeria/Burbuja";
import CabeceraChat from "../../components/mensajeria/CabeceraChat";
import IndicadorEscribiendo from "../../components/mensajeria/IndicadorEscribiendo";
import ListaChats, {
  type FiltroChats,
} from "../../components/mensajeria/ListaChats";
import Redactor from "../../components/mensajeria/Redactor";
import { HiloMensajesEsqueleto } from "../../components/esqueletos/Mensajeria";
import { EstadoCarga, usePantallaAncha } from "@kooaly/api";
import { useChat, useCuenta } from "../../datos";
import { adelanto, type Persona } from "../../data/mensajeria";

export default function MensajeriaPage() {
  const cuenta = useCuenta();
  /** En móvil la lista y el hilo no caben a la vez: se ve uno u otro. */
  const [enElHilo, setEnElHilo] = useState(false);
  /* Un chat se da por leído solo si su hilo está a la vista: siempre en
     pantalla ancha y, en el teléfono, después de abrirlo. */
  const pantallaAncha = usePantallaAncha();
  const {
    conversaciones,
    gente,
    directorio,
    activa,
    activaId,
    abrir,
    enviar,
    adjuntos,
    adjuntar,
    quitarAdjunto,
    limpiarAdjuntos,
    escribirA,
    silenciar,
    archivar,
    cargandoChats,
    cargandoHilo,
    error,
    recargar,
  } = useChat({ hiloVisible: enElHilo || pantallaAncha });

  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<FiltroChats>("todos");
  /** Busqueda dentro del hilo abierto; la de la izquierda es otra. */
  const [busquedaHilo, setBusquedaHilo] = useState("");
  const [texto, setTexto] = useState("");

  const feedRef = useRef<HTMLDivElement>(null);

  /* La misma caja busca en los chats abiertos y en el directorio; la píldora
     recorta antes la lista a los grupos. */
  const chatsVisibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const base =
      filtro === "grupos"
        ? conversaciones.filter((c) => c.esGrupo)
        : conversaciones;
    if (!q) return base;
    return base.filter(
      (c) =>
        c.nombre.toLowerCase().includes(q) ||
        adelanto(c).toLowerCase().includes(q),
    );
  }, [conversaciones, busqueda, filtro]);

  const personasVisibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    // En «Grupos» no tiene sentido ofrecer personas sueltas del directorio.
    if (!q || filtro === "grupos") return [];
    /* Van todas las que coinciden, tengan chat o no: el desplegable abre el
       que ya había en lugar de crear otro. */
    return directorio.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        p.usuario.toLowerCase().includes(q) ||
        p.correo.toLowerCase().includes(q),
    );
  }, [directorio, busqueda, filtro]);

  // Baja el hilo al último mensaje al cambiar de chat o al escribir uno nuevo.
  useEffect(() => {
    if (!feedRef.current) return;
    feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [activaId, activa?.mensajes.length]);

  function elegirConversacion(id: string) {
    abrir(id);
    setEnElHilo(true);
    setTexto("");
    limpiarAdjuntos();
    setBusquedaHilo("");
  }

  /**
   * Abre el chat con alguien del directorio.
   *
   * Lo crea el servidor, no la pantalla: la conversación tiene que existir en
   * la base antes de poder escribir en ella, y si ya había una con esa persona
   * el backend devuelve esa misma en lugar de abrir una segunda.
   */
  async function abrirChatCon(p: Persona) {
    setBusqueda("");
    setEnElHilo(true);
    await escribirA(p.id);
  }

  async function enviarMensaje() {
    const cuerpo = texto.trim();
    /* Un mensaje de solo archivos vale: se manda la separata sin escribir nada. */
    if (!cuerpo && adjuntos.length === 0) return;

    /* Se limpia antes de esperar la respuesta: el envío es optimista y el
       mensaje ya está en el hilo. `enviar` se lleva los adjuntos y los vacía
       por su cuenta, así que aquí solo se suelta el texto. */
    setTexto("");
    await enviar(cuerpo);
  }

  /** Lo que se ve del hilo: todo, o solo lo que coincide con la busqueda. */
  const mensajesVisibles = useMemo(() => {
    if (!activa) return [];
    const q = busquedaHilo.trim().toLowerCase();
    if (!q) return activa.mensajes;
    return activa.mensajes.filter((m) => m.texto?.toLowerCase().includes(q));
  }, [activa, busquedaHilo]);

  function silenciarActiva() {
    if (activa) void silenciar(activa.id, !activa.silenciada);
  }

  function eliminarActiva() {
    if (!activa) return;
    void archivar(activa.id);
    setBusquedaHilo("");
    setEnElHilo(false);
  }

  return (
    <div className="portal-shell flex h-screen overflow-hidden bg-background text-on-background">
      <Sidebar />

      <div className="portal-content flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface pb-20 md:pb-0">
          {/* Solo el aviso de error: la primera vez, la espera la cuenta el
              esqueleto de la lista, dentro de su columna. */}
          {error && (
            <div className="shrink-0 px-4 pt-4">
              <EstadoCarga
                cargando={false}
                error={error}
                recargar={recargar}
                que="tus conversaciones"
              />
            </div>
          )}

          {/* ── Cuerpo: chats + hilo ─────────────────────────────────
              Sin cajas: la columna de chats va pegada al borde, a todo el
              alto, y la separa del hilo un filete gris. */}
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <aside
              className={`min-w-0 shrink-0 flex-col overflow-hidden border-outline-variant lg:w-[320px] lg:border-r ${
                enElHilo ? "hidden lg:flex" : "flex w-full"
              }`}
            >
              <ListaChats
                cargando={cargandoChats && chatsVisibles.length === 0}
                conversaciones={chatsVisibles}
                activaId={activaId ?? ""}
                busqueda={busqueda}
                filtro={filtro}
                personas={personasVisibles}
                encabezado={{ titulo: "Chat", volver: { texto: "Volver a mis clases", to: "/home" } }}
                onBuscar={setBusqueda}
                onFiltrar={setFiltro}
                onElegir={elegirConversacion}
                onAbrirCon={abrirChatCon}
              />
            </aside>

            {/* Columna derecha: el hilo y, al pie, el redactor. */}
            <section
              className={`min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:flex ${
                enElHilo ? "flex" : "hidden"
              }`}
            >
              {activa ? (
                <>
                  <CabeceraChat
                    conversacion={activa}
                    gente={gente}
                    busqueda={busquedaHilo}
                    onBuscar={setBusquedaHilo}
                    onVolver={() => setEnElHilo(false)}
                    onSilenciar={silenciarActiva}
                    onEliminar={eliminarActiva}
                  />

                  <div
                    ref={feedRef}
                    className="scroll-con-flechas my-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6"
                  >
                    {/* El hilo se pide aparte de la lista de chats, así que
                        al abrir una conversación hay una segunda espera. Las
                        burbujas grises alternan de lado para que el hueco se
                        lea como una conversación en camino. */}
                    {cargandoHilo && mensajesVisibles.length === 0 ? (
                      <HiloMensajesEsqueleto />
                    ) : mensajesVisibles.length === 0 ? (
                      <p className="py-16 text-center text-sm font-medium text-on-surface-variant">
                        {busquedaHilo.trim()
                          ? "Ningún mensaje coincide con lo que buscás."
                          : "Escribí el primer mensaje de esta conversación."}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-5 py-1">
                        {mensajesVisibles.map((m) => (
                          <div key={m.id} className="flex flex-col gap-5">
                            {m.divisor && !busquedaHilo.trim() && (
                              <SeparadorFecha rotulo={m.divisor} />
                            )}
                            <Burbuja
                              mensaje={m}
                              gente={gente}
                              miAvatar={cuenta.avatar ?? undefined}
                              resaltar={busquedaHilo}
                            />
                          </div>
                        ))}

                        {/* Va al final del hilo, dentro del scroll: al subir
                            se pierde de vista como un mensaje más. */}
                        {!busquedaHilo.trim() && (
                          <IndicadorEscribiendo
                            nombres={activa.escribiendo}
                            gente={gente}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  <Redactor
                    miNombre={cuenta.nombreCompleto}
                    miAvatar={cuenta.avatar ?? undefined}
                    texto={texto}
                    adjuntos={adjuntos}
                    onTexto={setTexto}
                    onAdjuntar={adjuntar}
                    onQuitarAdjunto={quitarAdjunto}
                    onEnviar={enviarMensaje}
                  />
                </>
              ) : (
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center">
                  <MessagesSquare
                    size={40}
                    strokeWidth={1.5}
                    className="text-outline-variant"
                  />
                  <p className="text-sm font-bold text-on-surface">
                    Elegí una conversación
                  </p>
                  <p className="text-[13px] text-on-surface-variant">
                    O buscá a un compañero o profesor para escribirle.
                  </p>
                </div>
              )}
            </section>
          </div>
        </main>
      </div>

      <MobileNav />
    </div>
  );
}

/** Línea con la fecha en el medio, entre dos tandas de mensajes. */
function SeparadorFecha({ rotulo }: { rotulo: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-outline-variant" />
      <span className="shrink-0 text-xs font-medium leading-4 text-on-surface-variant">
        {rotulo}
      </span>
      <span className="h-px flex-1 bg-outline-variant" />
    </div>
  );
}
