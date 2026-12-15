import { useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, MessageCircle } from "lucide-react";
import TopNavBar from "../../components/layout/TopNavBar";
import Avatar from "../../components/foro/Avatar";
import EtiquetaCategoria from "../../components/foro/EtiquetaCategoria";
import PanelComunidad from "../../components/foro/PanelComunidad";
import { PildoraVoto } from "../../components/foro/Pildoras";
import HiloRespuestas from "../../components/foro/HiloRespuestas";
import EditorForo from "../../components/foro/EditorForo";
import CuerpoForo from "../../components/foro/CuerpoForo";
import { BotonEliminar, BotonFijar, EtiquetaFijado } from "../../components/foro/Moderacion";
import { HiloEsqueleto } from "../../components/esqueletos/Foro";
import { EstadoCarga, EtiquetaDocente, useSalaAula } from "@kooaly/api";
import {
  useAccionesForo,
  useCategoriasForo,
  useMiAulaForo,
  usePost,
} from "../../datos";

export default function PostPage() {
  const { postId = "" } = useParams();
  const { post, cargando, error, recargar } = usePost(postId);
  const { estiloDe } = useCategoriasForo();
  const {
    votar,
    responder: enviarRespuesta,
    fijar,
    eliminarPost,
    eliminarRespuesta,
  } = useAccionesForo();
  const [borrador, setBorrador] = useState("");
  const [fijando, setFijando] = useState(false);
  const navigate = useNavigate();

  /* La misma aula elegida en el listado —persistida en la URL— se usa acá
     para saber a qué sala en vivo unirse y qué nombre mostrar en el panel
     de Comunidad. No condiciona el acceso al post: eso ya lo valida el
     servidor contra el aula real del post, la traiga o no la URL. */
  const { aulas } = useMiAulaForo();
  const [params] = useSearchParams();
  const aula = aulas.find((a) => a.aulaId === params.get("aula")) ?? aulas[0];
  useSalaAula(aula?.aulaId, () => recargar());
  const comunidadAula = aula
    ? {
        titulo: `Foro de ${aula.nombre}`,
        descripcion:
          "Espacio privado para los alumnos y el tutor de esta aula.",
      }
    : undefined;

  /* Mientras carga no se decide nada: redirigir antes de tener respuesta
     mandaría al listado a quien abrió un enlace perfectamente válido.

     El esqueleto va dentro del marco de la página —rail, barra superior y la
     misma caja del hilo— y no en una pantalla centrada aparte: así el hilo
     aparece donde ya estaba el gris, en vez de sustituir una pantalla por
     otra. */
  if (cargando && !post) {
    return (
      <div className="flex h-screen overflow-hidden bg-background text-on-background">

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
          <div className="h-16 w-full shrink-0">
            <TopNavBar />
          </div>

          <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
            <div className="mx-auto flex w-full max-w-[1285px] gap-8 px-6 pb-10 pt-4">
              <section className="flex min-w-0 flex-1 flex-col gap-4 xl:max-w-[860px]">
                <Link
                  to="/foro"
                  className="flex w-fit items-center gap-2 rounded-sm text-[15px] font-medium leading-6 text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ArrowLeft size={18} strokeWidth={1.75} className="shrink-0" />
                  Volver
                </Link>

                <HiloEsqueleto />
              </section>

              <div className="hidden border-l border-outline-variant pl-8 xl:block">
                <PanelComunidad comunidad={comunidadAula} />
              </div>
            </div>
          </main>
        </div>

      </div>
    );
  }

  // Un id que no existe —enlace viejo o escrito a mano— vuelve al listado.
  if (!post) {
    if (error && error.codigo !== "NO_ENCONTRADO") {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-background px-6">
          <EstadoCarga
            cargando={false}
            error={error}
            recargar={recargar}
            que="el hilo"
          />
        </div>
      );
    }
    return <Navigate to="/foro" replace />;
  }

  const responder = (e: React.FormEvent) => {
    e.preventDefault();
    const texto = borrador.trim();
    if (!texto) return;
    setBorrador("");
    void enviarRespuesta(post.id, texto).then(recargar);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background text-on-background">

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="h-16 w-full shrink-0">
          <TopNavBar />
        </div>

        <main className="flex-1 overflow-y-auto overscroll-contain bg-background pb-20 md:pb-0">
          <div className="mx-auto flex w-full max-w-[1285px] gap-8 px-6 pb-10 pt-4">
            {/* ── Hilo ─────────────────────────────────────────────── */}
            <section className="flex min-w-0 flex-1 flex-col gap-4 xl:max-w-[860px]">
              <Link
                to="/foro"
                className="flex w-fit items-center gap-2 rounded-sm text-[15px] font-medium leading-6 text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowLeft size={18} strokeWidth={1.75} className="shrink-0" />
                Volver
              </Link>

              <article className="flex flex-col gap-3">
                {post.fijado && <EtiquetaFijado />}
                <div className="flex flex-wrap items-center gap-[7px]">
                  <Avatar nombre={post.autor} />
                  <span className="text-[13px] font-bold leading-5 text-on-surface">
                    {post.autor}
                  </span>
                  {post.docente && <EtiquetaDocente />}
                  <span className="text-[13px] leading-5 text-on-surface-variant opacity-60">
                    ·
                  </span>
                  <span className="text-[13px] font-normal leading-5 text-on-surface-variant">
                    {post.hace}
                  </span>
                </div>

                <h1 className="text-[28px] font-bold leading-9 text-on-surface">
                  {post.titulo}
                </h1>

                <div className="flex flex-wrap items-center gap-1.5">
                  {post.categorias.map((nombre) => (
                    <EtiquetaCategoria key={nombre} nombre={nombre} estilo={estiloDe(nombre)} />
                  ))}
                </div>

                <CuerpoForo
                  texto={post.cuerpo}
                  className="text-[15px] font-normal leading-6 text-on-surface-variant"
                />

                <div className="flex items-center gap-2 pt-1">
                  <PildoraVoto
                    votos={post.votos}
                    votado={post.votado ?? false}
                    onClick={() => {
                      void votar("post", post.id).then(recargar);
                    }}
                  />
                  {/* Acá el contador no lleva a ninguna parte: ya estamos en el hilo. */}
                  <span className="flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-3 text-[13px] font-semibold leading-5 text-on-surface-variant">
                    <MessageCircle
                      size={16}
                      strokeWidth={1.75}
                      className="shrink-0"
                    />
                    {post.respuestas.length}
                  </span>

                  {/* El tutor del aula modera: fija el tema o lo borra
                      con todo su hilo. */}
                  {post.puedoModerar && (
                    <span className="ml-auto flex items-center gap-2">
                      <BotonFijar
                        fijado={post.fijado ?? false}
                        ocupado={fijando}
                        onClick={() => {
                          setFijando(true);
                          void fijar(post.id, !post.fijado)
                            .then(recargar)
                            .finally(() => setFijando(false));
                        }}
                      />
                      <BotonEliminar
                        etiqueta="el tema"
                        onConfirmar={() => {
                          void eliminarPost(post.id).then(() =>
                            navigate("/foro", { replace: true }),
                          );
                        }}
                      />
                    </span>
                  )}
                </div>
              </article>

              {/* Responder — sin tarjeta propia: el campo y el botón van sueltos */}
              <form onSubmit={responder} className="flex flex-col gap-3">
                <EditorForo
                  valor={borrador}
                  onCambio={setBorrador}
                  filas={3}
                  etiqueta="Tu respuesta"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!borrador.trim()}
                    className="flex h-9 items-center rounded-[7px] bg-action px-4 text-sm font-medium text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Responder
                  </button>
                </div>
              </form>

              {/* Respuestas */}
              {post.respuestas.length === 0 ? (
                <p className="pt-2 text-[15px] font-normal leading-6 text-on-surface-variant">
                  Todavía no hay respuestas.
                </p>
              ) : (
                <HiloRespuestas
                  respuestas={post.respuestas}
                  puedoModerar={post.puedoModerar ?? false}
                  onVotar={(id) => {
                    void votar("respuesta", id).then(recargar);
                  }}
                  onResponder={(respondeAId, cuerpo) =>
                    enviarRespuesta(post.id, cuerpo, respondeAId).then(recargar)
                  }
                  onEliminar={(id) => {
                    void eliminarRespuesta(id).then(recargar);
                  }}
                />
              )}
            </section>

            {/* ── Comunidad, separada del hilo por una línea gris ──── */}
            <div className="hidden border-l border-outline-variant pl-8 xl:block">
              <PanelComunidad comunidad={comunidadAula} />
            </div>
          </div>
        </main>
      </div>

    </div>
  );
}
