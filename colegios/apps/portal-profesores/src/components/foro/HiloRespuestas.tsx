import { useMemo, useState } from "react";
import { ChevronDown, CornerDownRight } from "lucide-react";
import { EtiquetaDocente } from "@kooaly/api";
import Avatar from "./Avatar";
import { PildoraVoto } from "./Pildoras";
import { BotonEliminar } from "./Moderacion";
import type { RespuestaForo } from "../../data/foro";

/* ────────────────────────────────────────────────────────────
   Las respuestas de un tema, en árbol: cada una puede tener sus
   contestaciones debajo, colgadas de una línea que marca de quién
   cuelgan. El servidor las manda planas y en orden de llegada; el
   árbol se arma acá.

   Hasta cuatro niveles se sangra; más adentro las contestaciones
   siguen en la misma columna del cuarto. Sangrar sin límite deja
   a los hilos largos en una tira de dos palabras por renglón.
   ──────────────────────────────────────────────────────────── */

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

/** Cuántas respuestas cuelgan de un nodo, contando las de sus hijos. */
function contar(nodo: Nodo): number {
  return nodo.hijos.reduce((total, h) => total + 1 + contar(h), 0);
}

export default function HiloRespuestas({
  respuestas,
  puedoModerar,
  onVotar,
  onResponder,
  onEliminar,
}: {
  respuestas: RespuestaForo[];
  puedoModerar: boolean;
  onVotar: (id: string) => void;
  /** Contesta a una respuesta; devuelve la promesa para cerrar el editor al terminar. */
  onResponder: (respondeAId: string, cuerpo: string) => Promise<unknown>;
  onEliminar: (id: string) => void;
}) {
  const arbol = useMemo(() => armarArbol(respuestas), [respuestas]);

  return (
    <ul className="flex flex-col">
      {arbol.map((nodo) => (
        <li
          key={nodo.id}
          className="border-t border-outline-variant py-4 first:border-t-0"
        >
          <Rama
            nodo={nodo}
            nivel={0}
            puedoModerar={puedoModerar}
            onVotar={onVotar}
            onResponder={onResponder}
            onEliminar={onEliminar}
          />
        </li>
      ))}
    </ul>
  );
}

function Rama({
  nodo,
  nivel,
  puedoModerar,
  onVotar,
  onResponder,
  onEliminar,
}: {
  nodo: Nodo;
  nivel: number;
  puedoModerar: boolean;
  onVotar: (id: string) => void;
  onResponder: (respondeAId: string, cuerpo: string) => Promise<unknown>;
  onEliminar: (id: string) => void;
}) {
  const [respondiendo, setRespondiendo] = useState(false);
  const [plegado, setPlegado] = useState(false);
  const cuelgan = contar(nodo);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-[7px]">
        <Avatar nombre={nodo.autor} tam={24} />
        <span className="text-[13px] font-bold leading-5 text-on-surface">
          {nodo.autor}
        </span>
        {nodo.docente && <EtiquetaDocente />}
        <span className="text-[13px] leading-5 text-on-surface-variant opacity-60">
          ·
        </span>
        <span className="text-[13px] font-normal leading-5 text-on-surface-variant">
          {nodo.hace}
        </span>
      </div>

      <p className="whitespace-pre-line text-sm font-normal leading-[22px] text-on-surface-variant">
        {nodo.cuerpo}
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <PildoraVoto
          votos={nodo.votos}
          votado={nodo.votado ?? false}
          onClick={() => onVotar(nodo.id)}
        />
        <button
          type="button"
          onClick={() => setRespondiendo((v) => !v)}
          aria-expanded={respondiendo}
          className="flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold leading-5 text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
        >
          <CornerDownRight size={15} strokeWidth={1.75} className="shrink-0" />
          Responder
        </button>
        {cuelgan > 0 && (
          <button
            type="button"
            onClick={() => setPlegado((v) => !v)}
            aria-expanded={!plegado}
            className="flex h-7 items-center gap-1 rounded-full px-2.5 text-[13px] font-medium leading-5 text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ChevronDown
              size={15}
              strokeWidth={2}
              className={`shrink-0 transition-transform ${plegado ? "-rotate-90" : ""}`}
            />
            {plegado
              ? `Ver ${cuelgan} respuesta${cuelgan === 1 ? "" : "s"}`
              : "Ocultar"}
          </button>
        )}
        {puedoModerar && (
          <BotonEliminar
            compacto
            etiqueta={`la respuesta de ${nodo.autor}`}
            onConfirmar={() => onEliminar(nodo.id)}
          />
        )}
      </div>

      {respondiendo && (
        <Editor
          destinatario={nodo.autor}
          onCancelar={() => setRespondiendo(false)}
          onEnviar={(texto) =>
            onResponder(nodo.id, texto).then(() => {
              setRespondiendo(false);
              setPlegado(false);
            })
          }
        />
      )}

      {cuelgan > 0 && !plegado && (
        <ul
          className={
            nivel + 1 < MAX_SANGRIA
              ? "mt-1 flex flex-col gap-4 border-l-2 border-outline-variant pl-4"
              : "mt-1 flex flex-col gap-4"
          }
        >
          {nodo.hijos.map((hijo) => (
            <li key={hijo.id}>
              <Rama
                nodo={hijo}
                nivel={nivel + 1}
                puedoModerar={puedoModerar}
                onVotar={onVotar}
                onResponder={onResponder}
                onEliminar={onEliminar}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Editor de una contestación, abierto debajo de la respuesta a la que contesta. */
function Editor({
  destinatario,
  onCancelar,
  onEnviar,
}: {
  destinatario: string;
  onCancelar: () => void;
  onEnviar: (texto: string) => Promise<unknown>;
}) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const limpio = texto.trim();
        if (!limpio) return;
        setEnviando(true);
        void onEnviar(limpio).finally(() => setEnviando(false));
      }}
      className="flex flex-col gap-2 rounded-xl border border-outline-variant bg-surface p-3"
    >
      <textarea
        autoFocus
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={2}
        placeholder={`Responder a ${destinatario}…`}
        aria-label={`Respuesta a ${destinatario}`}
        className="resize-none rounded-lg border border-outline-variant bg-surface-container px-3 py-2 text-sm leading-[22px] text-on-surface outline-none placeholder:text-on-surface-variant focus-visible:ring-2 focus-visible:ring-primary"
      />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancelar}
          className="flex h-8 items-center rounded-[7px] px-3 text-[13px] font-medium text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={!texto.trim() || enviando}
          className="flex h-8 items-center rounded-[7px] bg-inverse-surface px-3.5 text-[13px] font-medium text-inverse-on-surface outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40"
        >
          {enviando ? "Enviando…" : "Responder"}
        </button>
      </div>
    </form>
  );
}
