import { useEffect, useMemo, useRef } from "react";
import { useParams } from "react-router-dom";
import {
  api,
  EstadoCarga,
  EstadoVacio,
  TextoConEnlaces,
  VistaPreviaArchivo,
} from "@kooaly/api";
import { AnuncioEsqueleto } from "../../../components/esqueletos/Curso";
import { useAnuncio } from "../../../datos/curso";
import { useContextoCurso } from "./ContextoCurso";
import PiezaNoDisponible from "./PiezaNoDisponible";

/**
 * Un aviso del docente, en `/clases/:asignacionId/anuncio/:anuncioId`.
 *
 * El esquema trae el título y la fecha; el texto se pide al abrirlo. Abrirlo
 * es también leerlo: al llegar se marca como leído y el temario apaga su «Nuevo».
 */
export default function VisorAnuncio() {
  const { anuncioId = "" } = useParams();
  return <Anuncio key={anuncioId} anuncioId={anuncioId} />;
}

function Anuncio({ anuncioId }: { anuncioId: string }) {
  const { curso, asignacionId, cargandoEsquema, recargarAnuncios } =
    useContextoCurso();

  const resumen = useMemo(
    () =>
      curso.plan
        .flatMap((i) => (i.tipo === "anuncio" ? [i.anuncio] : []))
        .find((a) => a.id === anuncioId),
    [curso.plan, anuncioId],
  );

  const detalle = useAnuncio(resumen ? anuncioId : null, asignacionId);
  const anuncio = detalle.datos;

  /* Una sola marca por aviso abierto. Después se vuelve a pedir solo el
     índice de avisos —no el curso entero—, y con ello `leido` cambia en el esquema, no aquí. */
  const marcado = useRef(false);
  useEffect(() => {
    if (!anuncio || anuncio.leido || marcado.current) return;
    marcado.current = true;
    void api.marcarAnuncioLeido(anuncio.id).then(recargarAnuncios, () => {
      marcado.current = false;
    });
  }, [anuncio, recargarAnuncios]);

  if (!resumen) {
    return cargandoEsquema ? (
      <AnuncioEsqueleto />
    ) : (
      <PiezaNoDisponible asignacionId={asignacionId} que="el anuncio" />
    );
  }

  if (detalle.error && !anuncio) {
    return (
      <div className="p-4">
        <EstadoCarga
          cargando={false}
          error={detalle.error}
          recargar={detalle.recargar}
          que="el anuncio"
        />
      </div>
    );
  }

  if (!anuncio) return <AnuncioEsqueleto />;

  const bloques = bloquesDeAnuncio(anuncio.cuerpo);

  return (
    <article className="flex flex-col gap-3 p-4">
      <div>
        <span className="inline-flex rounded-full bg-surface-container px-3 py-1 text-[10px] font-bold uppercase leading-3 tracking-[1px] text-on-surface-variant">
          Anuncio del docente
        </span>
      </div>

      <h2 className="text-xl font-extrabold leading-8 text-on-surface">
        {anuncio.titulo}
      </h2>
      <p className="text-[13px] leading-5 text-on-surface-variant">
        Publicado el {resumen.fecha}
      </p>

      {bloques.length === 0 ? (
        <EstadoVacio
          titulo="Este anuncio no tiene contenido"
          descripcion="El docente lo publicó sin texto ni adjuntos."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {bloques.map((bloque, i) =>
            bloque.tipo === "texto" ? (
              /* `div` y no `p`: el texto con enlaces arma sus propios bloques
                 (y el reproductor de un vídeo enlazado), que dentro de un
                 párrafo son HTML inválido. */
              <div
                key={`texto-${i}`}
                className="whitespace-pre-line text-[15px] leading-6 text-on-surface"
              >
                <TextoConEnlaces texto={bloque.texto} />
              </div>
            ) : (
              <VistaPreviaArchivo
                key={bloque.archivoId}
                archivo={{
                  id: bloque.archivoId,
                  archivoId: bloque.archivoId,
                  nombre: bloque.nombre,
                  peso: bloque.peso,
                }}
                alto={bloque.tipo === "imagen" ? "h-[min(52vh,560px)]" : "h-[min(76vh,860px)]"}
              />
            ),
          )}
        </div>
      )}
    </article>
  );
}

type BloqueAnuncioLeible =
  | { tipo: "texto"; texto: string }
  | { tipo: "archivo" | "imagen"; archivoId: string; nombre: string; peso: string };

/** Acepta avisos existentes (solo `{ texto }`) y los nuevos bloques con
 * adjuntos. El servidor vuelve a validar y normalizar ambos formatos. */
function bloquesDeAnuncio(cuerpo: unknown[]): BloqueAnuncioLeible[] {
  return cuerpo.flatMap<BloqueAnuncioLeible>((parte): BloqueAnuncioLeible[] => {
    if (typeof parte === "string") return [{ tipo: "texto" as const, texto: parte }];
    if (!parte || typeof parte !== "object" || Array.isArray(parte)) return [];
    const datos = parte as Record<string, unknown>;
    if ((datos.tipo === "texto" || datos.tipo === undefined) && typeof datos.texto === "string") {
      return [{ tipo: "texto" as const, texto: datos.texto }];
    }
    if (
      (datos.tipo === "archivo" || datos.tipo === "imagen") &&
      typeof datos.archivoId === "string"
    ) {
      return [{
        tipo: datos.tipo,
        archivoId: datos.archivoId,
        nombre: typeof datos.nombre === "string" ? datos.nombre : "Archivo adjunto",
        peso: typeof datos.peso === "string" ? datos.peso : "",
      }];
    }
    return [];
  });
}
