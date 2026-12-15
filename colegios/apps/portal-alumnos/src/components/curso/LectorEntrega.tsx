import { useState, useMemo } from "react";
import {
  Eye,
  Upload,
  FileText,
  X,
  ChevronDown,
  Check,
  CircleCheck,
  Lock,
  Award,
  MoreVertical,
  CalendarDays,
  RefreshCw,
  ClockAlert,
} from "lucide-react";
import {
  api,
  AdjuntoPrevisualizable,
  mensajeAmable,
  TextoConEnlaces,
  useAccion,
  useAdjuntos,
  useConsulta,
} from "@kooaly/api";
import { ESTADO_ENTREGA } from "../../datos/curso";
import { Bloque } from "./BloquesContenido";
import ModalCriterios from "./ModalCriterios";
import IndicadorNota from "./IndicadorNota";
import type {
  Entrega,
  EntregaEstado,
  Entregado,
  Nota,
} from "../../data/curso-detalle";

/**
 * Los cuatro tramos por los que pasa una entrega hasta la devolución.
 *
 * `titulo` es el nombre del tramo una vez alcanzado y `tituloPendiente` el que
 * lleva mientras no se llegó —solo el primero cambia de nombre—. `detalle` es
 * la línea que se muestra en acento cuando ese tramo es el que está en curso.
 */
const PASOS = [
  {
    titulo: "Entregado",
    tituloPendiente: "Sin entregar",
    detalle: "Completá el formulario para enviarla",
  },
  {
    titulo: "Corrección en cola",
    detalle: "Preparando el entorno de corrección",
  },
  {
    titulo: "Revisión de tu profesor",
    detalle: "Tu profesor la está mirando",
  },
  {
    titulo: "Devolución lista",
    detalle: "Ya podés leer la devolución",
  },
] as const;

/** Qué se acepta como adjunto y hasta qué tamaño. */
const EXTENSIONES = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".zip"];
const PESO_MAXIMO = 10 * 1024 * 1024;

/** Devuelve el motivo del rechazo, o `null` si el archivo sirve. */
function revisarArchivo(archivo: File): string | null {
  const punto = archivo.name.lastIndexOf(".");
  const extension = punto === -1 ? "" : archivo.name.slice(punto).toLowerCase();

  if (!EXTENSIONES.includes(extension)) {
    return `«${archivo.name}» no es un formato aceptado.`;
  }
  if (archivo.size > PESO_MAXIMO) {
    return `«${archivo.name}» supera los 10 MB.`;
  }
  return null;
}

/**
 * Cuántos tramos quedan cumplidos según en qué punto está la entrega.
 * `No habilitada` y `Sin entregar` van en -1: ninguno cumplido y ninguno en
 * curso, porque en los dos casos el recorrido nunca llegó a arrancar —uno
 * porque todavía no abrió, el otro porque cerró sin que se entregara nada—.
 */
const PASOS_CUMPLIDOS: Record<EntregaEstado, number> = {
  "No habilitada": -1,
  "Sin entregar": -1,
  Pendiente: 0,
  Entregada: 1,
  Corregida: PASOS.length,
};

/**
 * Vista de una pre-entrega: encabezado con su estado, el formulario para
 * entregar y la consigna del ejercicio, plegable.
 *
 * Lo que se escribe y se adjunta va al servidor: los archivos suben en cuanto
 * se eligen y al pulsar «enviar» solo viajan sus identificadores, de modo que
 * el botón responde igual con un texto corto que con veinte megas de vídeo.
 * Al montarse con `key` por entrega, cambiar de una a otra lo reinicia solo.
 */
export default function LectorEntrega({ entrega }: { entrega: Entrega }) {
  const [texto, setTexto] = useState("");
  const [rechazo, setRechazoArchivo] = useState<string | null>(null);

  /* Lo ya entregado, del servidor: sin esto el alumno reenviaba a ciegas
     porque no veía qué había mandado la vez anterior. */
  const guardada = useConsulta(
    (senal) => api.miEntrega(entrega.id, senal),
    [entrega.id],
  );
  const equipo = useConsulta((senal) => api.miGrupo(entrega.id, senal), [entrega.id]);
  const grupoVisible = guardada.datos?.grupo ?? equipo.datos;
  const presentadoPor = guardada.datos?.presentadoPor;
  const presentoYo = guardada.datos?.presentoYo;

  const subida = useAdjuntos("entregas");
  const envio = useAccion((archivoIds: string[]) =>
    api.enviarEntrega({
      actividadId: entrega.id,
      texto: texto.trim(),
      archivoIds,
    }),
  );

  /* Los `File` sueltos ya no hacen falta: el hook de adjuntos lleva la cola de
     subida, y de ella sale la lista que pinta el formulario. */
  const archivos = subida.adjuntos;
  const [consignaAbierta, setConsignaAbierta] = useState(true);
  const [arrastrando, setArrastrando] = useState(false);
  const [criteriosAbiertos, setCriteriosAbiertos] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [reentregando, setReentregando] = useState(false);

  /* El estado manda el servidor; «No habilitada» y «Sin entregar» las decide
     la ventana de la actividad, que no depende de si hay entrega —por
     definición, en las dos no la hay—. */
  const estado: EntregaEstado =
    entrega.estado === "No habilitada" || entrega.estado === "Sin entregar"
      ? entrega.estado
      : (ESTADO_ENTREGA[guardada.datos?.estado ?? ""] ?? entrega.estado);
  const etiquetaEstado = estado === "Pendiente" ? "Sin entregar" : estado;
  const cumplidos = PASOS_CUMPLIDOS[estado];

  /** Ya sea porque no abrió o porque cerró sin entrega: no hay formulario que mostrar. */
  const cerrada = estado === "No habilitada" || estado === "Sin entregar";

  /**
   * Enviada, la entrega queda bloqueada: ni se escribe ni se adjunta. Incluye
   * las que ya vienen entregadas del backend, no solo las de esta sesión.
   */
  const entregada = estado === "Entregada" || estado === "Corregida";
  const intentosMax = guardada.datos?.intentosMax ?? entrega.intentosMax;
  const intentosUsados = guardada.datos?.intentosUsados ?? entrega.intentosUsados;
  const puedeReentregar = entregada && !cerrada && intentosUsados < intentosMax && guardada.datos?.presentoYo !== false;
  const mostrarFormulario = !entregada || reentregando;
  /* No se puede enviar mientras algún archivo siga subiendo: el envío manda
     identificadores, y los que aún no terminaron no tienen ninguno. */
  const puedeEnviar =
    (texto.trim().length > 0 || subida.idsListos.length > 0) &&
    !subida.subiendo &&
    !envio.enCurso;

  /**
   * Qué se muestra como «lo entregado»: si se mandó en esta sesión, lo que hay
   * en el formulario; si ya venía entregada, lo que trae el curso.
   */
  /** Lo entregado sale del servidor, así que sobrevive a recargar la página. */
  const loEntregado: Entregado = useMemo(() => {
    const propia = guardada.datos;
    if (!propia) return { texto: "", archivos: [], fecha: "" };

    return {
      texto: propia.texto ?? "",
      archivos: propia.archivos.map((a) => ({
        nombre: a.nombre,
        peso: a.bytes,
        /* Sin `url`: la descarga pasa por la API con la sesión puesta, y un
           enlace directo no lleva la cabecera del token. */
        id: a.id,
      })),
      fecha: propia.entregadoEn
        ? new Date(propia.entregadoEn).toLocaleDateString("es-PE", {
            day: "numeric",
            month: "long",
          })
        : "",
    };
  }, [guardada.datos]);

  const intentosEntregados = useMemo(() => {
    const propia = guardada.datos;
    if (!propia) return [];
    if (propia.intentos.length === 0) {
      return [{ numero: 1, ...loEntregado }];
    }
    return propia.intentos.map((intento) => ({
      numero: intento.numero,
      texto: intento.texto ?? "",
      archivos: intento.archivos.map((archivo) => ({
        nombre: archivo.nombre,
        peso: archivo.bytes,
        id: archivo.id,
      })),
      fecha: new Date(intento.entregadoEn).toLocaleString("es-PE", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    }));
  }, [guardada.datos, loEntregado]);

  const nota: Nota | undefined = useMemo(() => {
    const valor = guardada.datos?.nota;
    if (valor === null || valor === undefined) return entrega.nota;
    return {
      valor,
      sobre: 20,
      ...(guardada.datos?.retroalimentacion
        ? { comentario: guardada.datos.retroalimentacion }
        : {}),
    };
  }, [entrega.nota, guardada.datos]);

  /**
   * Revisa y encola.
   *
   * El filtro local sigue estando aunque el servidor valide igual: rechazar un
   * archivo de cien megas antes de empezar a subirlo ahorra la subida entera,
   * y el aviso llega en el acto.
   */
  const sumarArchivos = (lista: FileList | null) => {
    if (!lista?.length) return;

    envio.limpiarError();

    const aceptados: File[] = [];
    const motivos: string[] = [];

    Array.from(lista).forEach((archivo) => {
      const motivo = revisarArchivo(archivo);
      if (motivo) motivos.push(motivo);
      else aceptados.push(archivo);
    });

    setRechazoArchivo(motivos.length ? motivos.join(" ") : null);
    if (!aceptados.length) return;

    const transferencia = new DataTransfer();
    aceptados.forEach((a) => transferencia.items.add(a));
    subida.agregar(transferencia.files);
  };

  const quitarArchivo = (id: string) => subida.quitar(id);

  async function enviar() {
    const resultado = await envio.ejecutar(subida.idsListos);
    if (!resultado) return;
    subida.limpiar();
    setTexto("");
    setReentregando(false);
    guardada.recargar();
  }

  return (
    <article className="flex flex-col gap-4 p-4">
      {/* ── Encabezado ──────────────────────────────────────────── */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold leading-9 text-on-surface">
                {entrega.tituloLargo}
              </h2>
              <span className="shrink-0 rounded-full bg-surface-container px-3 py-1 text-xs font-semibold leading-3 text-on-surface">
                {etiquetaEstado}
              </span>
            </div>
          </div>

          <div className="relative flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setCriteriosAbiertos(true)}
              aria-haspopup="dialog"
              className="flex h-8 shrink-0 items-center justify-center gap-1 rounded-[7px] border border-outline-variant bg-surface px-3 shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Eye
                size={16}
                strokeWidth={1.33}
                className="shrink-0 text-on-surface"
              />
              <span className="text-xs font-medium leading-4 text-on-surface">
                Criterios de evaluación
              </span>
            </button>
            {puedeReentregar && (
              <>
                <button
                  type="button"
                  onClick={() => setMenuAbierto(v => !v)}
                  aria-label="Más opciones"
                  aria-haspopup="menu"
                  aria-expanded={menuAbierto}
                  className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-outline-variant bg-surface text-on-surface outline-none hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <MoreVertical size={17} />
                </button>
                {menuAbierto && (
                  <div role="menu" aria-label="Más opciones" className="absolute right-0 top-10 z-20 min-w-44 rounded-xl border border-outline-variant bg-surface p-1.5 shadow-lg">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setReentregando(true);
                        setMenuAbierto(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-on-surface hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <RefreshCw size={16} /> Volver a entregar
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <div aria-hidden className="h-px w-full bg-outline-variant" />
      </div>

      <ModalCriterios
        abierto={criteriosAbiertos}
        tipo={entrega.tipo}
        criterios={entrega.criterios.map(c => ({
          ...c,
          cumplido: guardada.datos?.criteriosCumplidos.includes(c.titulo) ?? false,
        }))}
        minimoAprobacion={entrega.minimoAprobacion}
        onCerrar={() => setCriteriosAbiertos(false)}
      />

      {grupoVisible && (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-sm text-on-surface">
          <p className="font-semibold">{grupoVisible.nombre} · Entrega en grupo</p>
          <p className="mt-1 text-on-surface-variant">
            {grupoVisible.miembros.map((miembro) => `${miembro.alumnoId === grupoVisible.liderAlumnoId ? '👑 ' : ''}${miembro.nombre}`).join(' · ')}
          </p>
          {presentadoPor && (
            <p className="mt-2 font-medium">Presentó: {presentadoPor.nombre}{!presentoYo ? '. La tarea ya figura entregada para todo el grupo.' : ''}</p>
          )}
        </div>
      )}

      {/* ── Formulario de entrega ───────────────────────────────── */}
      <section className="flex flex-col rounded-[20px] border border-outline-variant bg-surface shadow-xs">
        <div className="flex items-center gap-2 px-4 py-3">
          <span
            className={
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg " +
              (estado === "Sin entregar"
                ? "bg-error-container"
                : cerrada
                  ? "bg-surface-container-highest"
                  : entregada
                    ? "bg-primary-container"
                    : "bg-action")
            }
          >
            {estado === "Sin entregar" ? (
              <ClockAlert
                size={16}
                strokeWidth={2}
                className="text-on-error-container"
              />
            ) : cerrada ? (
              <Lock
                size={16}
                strokeWidth={2}
                className="text-on-surface-variant"
              />
            ) : entregada ? (
              <Check size={16} strokeWidth={2.5} className="text-primary" />
            ) : (
              <Upload size={16} strokeWidth={1.75} className="text-on-action" />
            )}
          </span>
          <h3 className="min-w-0 flex-1 truncate text-xl font-semibold leading-[30px] text-on-surface">
            {estado === "Sin entregar"
              ? "El plazo venció"
              : cerrada
                ? "Entrega no habilitada"
                : entregada
                  ? "Tu entrega"
                  : "Subí tu entregable"}
          </h3>
          {estado === "Corregida" && nota && (
            <IndicadorNota nota={nota.valor} sobre={nota.sobre} />
          )}
        </div>

        <div className="flex flex-col gap-4 p-4">
          {!entregada && !cerrada && (
            <div className="grid gap-3 md:grid-cols-2">
              <DatoEntrega icono={<CalendarDays size={20} />} titulo="Fecha límite">
                {entrega.cierraEn
                  ? new Date(entrega.cierraEn).toLocaleString("es-PE", { dateStyle: "full", timeStyle: "short" })
                  : "Sin fecha límite"}
              </DatoEntrega>
              <DatoEntrega icono={<RefreshCw size={20} />} titulo="Intentos permitidos">
                Llevás {intentosUsados} de {intentosMax} intento{intentosMax === 1 ? "" : "s"}.
              </DatoEntrega>
            </div>
          )}
          {cerrada ? (
            <AvisoNoHabilitada
              mensaje={entrega.disponibilidad}
              vencido={estado === "Sin entregar"}
            />
          ) : entregada && !reentregando ? (
            <ResumenEntrega
              estado={estado}
              intentos={intentosEntregados}
              nota={nota}
            />
          ) : mostrarFormulario ? (
            <>
              {reentregando && (
                /* Sin entrega previa esto ya lo dice la tarjeta de «Intentos
                   permitidos»; al reintentar esa tarjeta no se pinta, así que
                   acá es la única referencia al número de intento. */
                <p className="text-sm font-normal leading-[21px] text-on-surface">
                  {`Prepará el intento ${intentosUsados + 1} de ${intentosMax}.`}
                </p>
              )}

              {/* Texto */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={"texto-" + entrega.id}
                  className="text-sm font-medium leading-[21px] text-on-surface"
                >
                  Escribí tu entrega
                </label>
                <textarea
                  id={"texto-" + entrega.id}
                  value={texto}
                  onChange={(e) => {
                    setTexto(e.target.value);
                    envio.limpiarError();
                  }}
                  rows={5}
                  placeholder="Contá qué resolviste, qué decisiones tomaste y por qué…"
                  className="w-full resize-y rounded-2xl border border-outline-variant bg-transparent px-3 py-2 text-sm font-normal leading-6 text-on-surface shadow-xs outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
                />
                <p className="text-xs font-normal leading-[18px] text-on-surface-variant">
                  Podés editarla las veces que quieras mientras no la hayas
                  enviado.
                </p>
              </div>

              {/* Archivos */}
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium leading-[21px] text-on-surface">
                  Adjuntá tus archivos
                </span>

                {/* Soltar un archivo encima equivale a elegirlo: el `label`
                  atiende el clic y los handlers de arrastre, el `drop`. */}
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setArrastrando(true);
                  }}
                  onDragLeave={() => setArrastrando(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setArrastrando(false);
                    sumarArchivos(e.dataTransfer.files);
                  }}
                  /* El trazo va en 2px: el navegador dibuja el guion proporcional
                   al grosor del borde, así que subirlo engrosa la línea y de
                   paso alarga los guiones, que es lo que hace que sean menos. */
                  className={
                    "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors " +
                    (arrastrando
                      ? "border-primary bg-primary-container"
                      : "border-outline-variant bg-surface-container-low hover:border-primary hover:bg-surface-container")
                  }
                >
                  <input
                    type="file"
                    multiple
                    accept={EXTENSIONES.join(",")}
                    onChange={(e) => {
                      sumarArchivos(e.target.files);
                      e.target.value = "";
                    }}
                    className="sr-only"
                  />
                  <Upload
                    size={24}
                    strokeWidth={1.75}
                    className="text-on-surface-variant"
                  />
                  <span className="text-base font-normal leading-6 text-on-surface-variant">
                    Arrastrá un archivo o hacé click para seleccionar
                  </span>
                  <span className="text-sm font-normal leading-5 text-outline">
                    Aceptamos PDF, Word, Excel, PowerPoint o ZIP. Tamaño máximo 10 MB.
                  </span>
                </label>

                {rechazo && (
                  <p
                    role="alert"
                    className="text-xs font-medium leading-[18px] text-error"
                  >
                    {rechazo}
                  </p>
                )}

                {archivos.length > 0 && (
                  <ul className="flex flex-col gap-1.5 pt-1">
                    {archivos.map((archivo) => (
                      <li
                        key={archivo.id}
                        className={`flex items-center gap-2.5 rounded-2xl border bg-surface px-3 py-2 ${
                          archivo.error ? "border-error" : "border-outline-variant"
                        }`}
                      >
                        <FileText
                          size={16}
                          strokeWidth={1.75}
                          className="shrink-0 text-on-surface-variant"
                        />
                        {/* Un archivo que no se subió —por ejemplo, de más de
                            50 MB— dice por qué en rojo, bajo su nombre. */}
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-[13px] font-medium leading-5 text-on-surface">
                            {archivo.nombre}
                          </span>
                          {archivo.error && (
                            <span role="alert" className="text-xs font-medium leading-4 text-error">
                              {archivo.error}
                            </span>
                          )}
                        </span>
                        {/* Mientras sube se enseña el avance en lugar del peso:
                          es lo único que cambia de esta fila, así que ocupa el
                          mismo hueco. */}
                        {!archivo.error && (
                          <span className="shrink-0 text-xs font-normal text-on-surface-variant">
                            {archivo.archivoId ? archivo.peso : `${archivo.avance}%`}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => quitarArchivo(archivo.id)}
                          aria-label={"Quitar " + archivo.nombre}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-on-surface-variant outline-none transition-colors hover:bg-error-container hover:text-error focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <X size={14} strokeWidth={2} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void enviar()}
                  disabled={!puedeEnviar}
                  className="h-9 rounded-[7px] bg-action px-4 text-sm font-semibold leading-5 text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {envio.enCurso ? "Enviando…" : "Enviar entrega"}
                </button>
              </div>

              {envio.error && (
                <p
                  role="alert"
                  className="rounded-2xl border border-error/30 bg-error-container px-4 py-3 text-sm font-medium leading-5 text-on-error-container"
                >
                  {mensajeAmable(envio.error)}
                </p>
              )}
            </>
          ) : null}

          <ProgresoEntrega cumplidos={cumplidos} />
        </div>
      </section>

      {/* ── Consigna ─────────────────────────────────────────────
          Va en su propia caja, hermana de la del formulario: son dos
          secciones distintas —lo que entregás y lo que te piden—, no dos
          bloques de una misma tarjeta. */}
      <section className="flex flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface shadow-xs">
        <button
          type="button"
          onClick={() => setConsignaAbierta((v) => !v)}
          aria-expanded={consignaAbierta}
          className="flex items-center justify-between gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-primary"
        >
          <h3 className="text-xl font-semibold leading-[30px] text-on-surface">
            Ejercicio
          </h3>
          <ChevronDown
            size={16}
            strokeWidth={1.33}
            className={
              "shrink-0 text-on-surface-variant transition-transform duration-300 " +
              (consignaAbierta ? "rotate-180" : "")
            }
          />
        </button>

        <div
          className={
            "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] " +
            (consignaAbierta ? "grid-rows-[1fr]" : "grid-rows-[0fr]")
          }
        >
          <div className="overflow-hidden">
            <div className="flex flex-col gap-[15px] px-4 pb-4 pt-1">
              <p className="text-base font-medium leading-6 text-primary">
                Actividad
              </p>
              <h4 className="text-[18px] font-semibold leading-[22.5px] text-on-surface">
                {entrega.tituloLargo}
              </h4>
              {entrega.consigna.map((bloque, i) => (
                <Bloque key={i} bloque={bloque} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </article>
  );
}

function DatoEntrega({
  icono,
  titulo,
  children,
}: {
  icono: React.ReactNode;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-4 rounded-xl border border-outline-variant bg-surface px-5 py-4">
      <span className="mt-0.5 shrink-0 text-on-surface">{icono}</span>
      <div>
        <p className="text-sm font-bold text-on-surface">{titulo}</p>
        <p className="mt-0.5 text-[13px] leading-5 text-on-surface-variant">{children}</p>
      </div>
    </div>
  );
}

/** Qué se le dice al alumno según en qué punto quedó su entrega. */
const MENSAJE_BLOQUEO: Partial<Record<EntregaEstado, string>> = {
  Entregada:
    "Está en proceso de revisión. No podés modificarla y la nota todavía no está disponible.",
  Corregida: "La revisión terminó. Abajo tenés tu calificación.",
};

/**
 * Lo que se muestra en vez del formulario cuando no se puede entregar: antes
 * de que abra, o después de que cerró sin que se entregara nada. El segundo
 * caso se marca en tono de error —no es una espera, es un cierre sin vuelta
 * atrás salvo que el docente mueva la fecha—.
 */
function AvisoNoHabilitada({
  mensaje,
  vencido,
}: {
  mensaje: string;
  /** El plazo venció; no es que todavía no haya abierto. */
  vencido: boolean;
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border p-4 ${
        vencido
          ? "border-error/30 bg-error-container"
          : "border-outline-variant bg-surface-container-low"
      }`}
    >
      {vencido ? (
        <ClockAlert
          size={20}
          strokeWidth={2}
          className="mt-0.5 shrink-0 text-on-error-container"
        />
      ) : (
        <Lock
          size={20}
          strokeWidth={2}
          className="mt-0.5 shrink-0 text-on-surface-variant"
        />
      )}
      <div className="min-w-0 flex-1">
        <p
          className={`text-sm font-semibold leading-5 ${vencido ? "text-on-error-container" : "text-on-surface"}`}
        >
          {vencido ? "Ya no se admiten entregas" : "Todavía no está habilitada"}
        </p>
        <p
          className={`mt-0.5 text-[13px] font-normal leading-5 ${vencido ? "text-on-error-container" : "text-on-surface-variant"}`}
        >
          {vencido
            ? `${mensaje}`
            : mensaje}
        </p>
      </div>
    </div>
  );
}

/**
 * Calificación de la entrega. Solo se muestra corregida: mientras está
 * entregada, la nota no existe todavía.
 */
function PanelNota({ nota }: { nota: Nota }) {
  if (!nota.comentario) return null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary-container p-4">
      <div className="flex items-center gap-3">
        <Award
          size={20}
          strokeWidth={2}
          className="shrink-0 text-primary"
        />
        <span className="flex-1 text-sm font-semibold leading-5 text-primary">
          Comentario del profesor
        </span>
      </div>

      <p className="text-[13px] font-normal leading-5 text-primary">
        {nota.comentario}
      </p>
    </div>
  );
}

/**
 * Lo que se ve en lugar del formulario una vez enviada la entrega: el aviso de
 * que quedó cerrada y, si se mandó desde esta sesión, lo que se entregó.
 *
 * Las entregas que ya vienen enviadas del backend no traen el contenido, así
 * que en ese caso solo se muestra el aviso.
 */
function ResumenEntrega({
  estado,
  intentos,
  nota,
}: {
  estado: EntregaEstado;
  intentos: (Entregado & { numero: number })[];
  nota?: Nota;
}) {
  const [abierto, setAbierto] = useState(false);
  const tieneTexto = intentos.some((intento) => intento.texto.trim().length > 0);
  const cantidad = intentos.reduce((total, intento) => total + intento.archivos.length, 0);
  const ultimoIntento = intentos[intentos.length - 1];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4">
        <CircleCheck
          size={20}
          strokeWidth={2}
          className="mt-0.5 shrink-0 text-primary"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-5 text-on-surface">
            Entrega enviada
          </p>
          <p className="mt-0.5 text-[13px] font-normal leading-5 text-on-surface-variant">
            {MENSAJE_BLOQUEO[estado] ?? "No podés modificarla."}
          </p>
          {ultimoIntento?.fecha && (
            <p className="mt-1 text-xs font-normal leading-[18px] text-on-surface-variant">
              Última entrega: {ultimoIntento.fecha}
            </p>
          )}
        </div>
      </div>

      {nota && <PanelNota nota={nota} />}

      {/* Lo enviado va plegado: el alumno lo abre cuando quiere repasar qué
          mandó, sin que ocupe la vista por defecto. */}
      <div className="flex flex-col overflow-hidden rounded-2xl border border-outline-variant">
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          className="flex items-center justify-between gap-3 bg-surface-container-low px-4 py-3 text-left outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-5 text-on-surface">
              Ver lo que entregaste
            </span>
            <span className="mt-0.5 block text-xs font-normal leading-[18px] text-on-surface-variant">
              {resumirEnvio(tieneTexto, cantidad)}
            </span>
          </span>
          <ChevronDown
            size={16}
            strokeWidth={1.75}
            className={
              "shrink-0 text-on-surface-variant transition-transform duration-300 " +
              (abierto ? "rotate-180" : "")
            }
          />
        </button>

        <div
          className={
            "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] " +
            (abierto ? "grid-rows-[1fr]" : "grid-rows-[0fr]")
          }
        >
          <div className="overflow-hidden">
            <div className="flex flex-col gap-4 border-t border-outline-variant p-4">
              {intentos.map((intento) => (
                <section key={intento.numero} className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-on-surface">Intento {intento.numero}</h4>
                    {intento.fecha && <span className="text-xs text-on-surface-variant">{intento.fecha}</span>}
                  </div>

                  {intento.texto.trim() && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Tu respuesta</span>
                      <TextoConEnlaces texto={intento.texto} className="rounded-xl bg-surface-container-low px-3 py-2 text-sm font-normal leading-6 text-on-surface" />
                    </div>
                  )}

                  {intento.archivos.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Archivos adjuntos</span>
                      <ul className="flex flex-col gap-1.5">
                        {intento.archivos.map((archivo) => (
                          <li key={archivo.id ?? archivo.nombre + archivo.peso}>
                            {archivo.id ? (
                              <AdjuntoPrevisualizable
                                archivo={{ id: archivo.id, nombre: archivo.nombre, peso: formatearPeso(archivo.peso) }}
                                ancho="max-w-none"
                              />
                            ) : (
                              <span className="text-sm text-on-surface-variant">{archivo.nombre} · No disponible</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              ))}

              {!tieneTexto && cantidad === 0 && (
                <p className="text-[13px] font-normal leading-5 text-on-surface-variant">
                  No quedó registro del contenido de esta entrega.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Línea de apoyo del desplegable: qué incluye el envío. */
function resumirEnvio(tieneTexto: boolean, archivos: number) {
  const partes: string[] = [];
  if (tieneTexto) partes.push("tu respuesta");
  if (archivos === 1) partes.push("1 archivo");
  else if (archivos > 1) partes.push(archivos + " archivos");
  return partes.length
    ? "Incluye " + partes.join(" y ") + "."
    : "Sin contenido registrado.";
}

/**
 * Línea de tiempo de la entrega. Cada tramo puede estar cumplido (círculo
 * relleno con tilde), en curso (anillo con punto) o pendiente (círculo vacío).
 * El conector se pinta en acento solo si el tramo del que sale ya se cumplió,
 * así el color llega hasta el punto donde está la entrega y no más allá.
 */
function ProgresoEntrega({ cumplidos }: { cumplidos: number }) {
  return (
    <div className="flex items-start">
      {PASOS.map((paso, i) => {
        const cumplido = i < cumplidos;
        const actual = i === cumplidos;
        const titulo =
          !cumplido && "tituloPendiente" in paso
            ? paso.tituloPendiente
            : paso.titulo;

        return (
          <div
            key={paso.titulo}
            className="flex min-w-[120px] flex-1 flex-col gap-2"
          >
            {/* Marca y conector */}
            <div className="flex items-center">
              <span
                className={
                  "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full " +
                  (cumplido
                    ? "bg-action"
                    : actual
                      ? "border-2 border-action bg-surface"
                      : "border-2 border-outline-variant bg-surface")
                }
              >
                {cumplido && (
                  <Check
                    size={11}
                    strokeWidth={3.5}
                    className="text-on-action"
                  />
                )}
                {actual && (
                  <span className="h-1.5 w-1.5 rounded-full bg-action" />
                )}
              </span>

              {i < PASOS.length - 1 && (
                <span className="flex-1 px-0.5">
                  <span
                    className={
                      "block h-[2px] " +
                      (cumplido ? "bg-action" : "bg-outline-variant")
                    }
                  />
                </span>
              )}
            </div>

            {/* Rótulos */}
            <div className="flex flex-col gap-0.5 pr-3">
              <span
                className={
                  "text-xs font-semibold leading-4 " +
                  (cumplido || actual
                    ? "text-on-surface"
                    : "text-on-surface-variant")
                }
              >
                {titulo}
              </span>

              {/* Cumplido no lleva segunda línea: el tilde ya lo dice todo. */}
              {!cumplido && (
                <span
                  className={
                    "text-[11px] font-medium leading-[15px] " +
                    (actual ? "text-primary" : "text-on-surface-variant")
                  }
                >
                  {actual ? paso.detalle : "Pendiente"}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Peso del archivo en la unidad más corta que lo represente. */
function formatearPeso(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
