import { useRef, useState } from "react";
import { CircleAlert, Paperclip, X } from "lucide-react";
import { VisorImagenes } from "@kooaly/api";
import AvatarPersona from "./AvatarPersona";
import type { Adjunto } from "../../data/mensajeria";

/** Un adjunto del redactor: el que se sube, con su avance y su vista previa. */
type AdjuntoRedactor = Adjunto & {
  archivoId?: string | null;
  avance?: number;
  error?: string | null;
  /** `blob:` del archivo elegido, si es una imagen. */
  vistaPrevia?: string | null;
};

/**
 * Barra de redacción: retrato, campo de texto, adjuntar y enviar. No hay
 * micrófono ni emojis a propósito: en este portal el chat es solo texto y
 * archivos.
 */
export default function Redactor({
  miNombre,
  miAvatar,
  texto,
  adjuntos,
  onTexto,
  onAdjuntar,
  onQuitarAdjunto,
  onEnviar,
}: {
  /** Quién escribe; el avatar del redactor es el suyo. */
  miNombre: string;
  miAvatar?: string;
  texto: string;
  adjuntos: AdjuntoRedactor[];
  onTexto: (valor: string) => void;
  onAdjuntar: (archivos: FileList | null) => void;
  onQuitarAdjunto: (id: string) => void;
  onEnviar: () => void;
}) {
  const archivosRef = useRef<HTMLInputElement>(null);
  /* La imagen adjunta que se está mirando en grande. */
  const [abierta, setAbierta] = useState<number | null>(null);

  /* Una imagen sin vista previa —llegó sin el archivo local— va como ficha. */
  const imagenes = adjuntos.filter((a) => a.vistaPrevia);
  const documentos = adjuntos.filter((a) => !a.vistaPrevia);
  /* Lo que no se pudo subir —por ejemplo, un archivo de más de 50 MB— se
     dice con palabras: el borde rojo solo no explica qué pasó. */
  const conError = adjuntos.filter((a) => a.error);

  const puedeEnviar = Boolean(texto.trim() || adjuntos.length);

  const enviar = () => {
    if (puedeEnviar) onEnviar();
  };

  return (
    <div className="shrink-0 border-t border-outline-variant px-5 py-3 sm:px-6">
      {/* Las imágenes elegidas, en miniatura: se ven antes de que terminen
          de subir y se abren en grande con un clic. */}
      {imagenes.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2" aria-label="Imágenes adjuntas">
          {imagenes.map((a, i) => {
            const subiendo = !a.archivoId && !a.error;
            return (
              <li key={a.id} className="relative">
                <button
                  type="button"
                  onClick={() => setAbierta(i)}
                  title={a.error ? `${a.nombre}: ${a.error}` : `Ver ${a.nombre}`}
                  aria-label={`Ver ${a.nombre}`}
                  className={`block h-16 w-16 overflow-hidden rounded-lg bg-surface-container outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    a.error ? "ring-2 ring-error" : ""
                  }`}
                >
                  <img
                    src={a.vistaPrevia ?? undefined}
                    alt={a.nombre}
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                  {subiendo && (
                    <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45 text-[11px] font-semibold tabular-nums text-white">
                      {a.avance ?? 0}%
                    </span>
                  )}
                  {a.error && (
                    <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45 text-white">
                      <CircleAlert size={18} strokeWidth={2} />
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onQuitarAdjunto(a.id)}
                  aria-label={`Quitar ${a.nombre}`}
                  title="Quitar"
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-inverse-surface text-inverse-on-surface shadow-sm outline-none transition-colors hover:bg-error hover:text-on-error focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {abierta !== null && (
        <VisorImagenes
          imagenes={imagenes.map((a) => ({ url: a.vistaPrevia, nombre: a.nombre }))}
          inicial={abierta}
          onCerrar={() => setAbierta(null)}
        />
      )}

      {documentos.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {documentos.map((a) => (
            <li
              key={a.id}
              className={`flex max-w-full items-center gap-2 rounded-lg border bg-surface px-3 py-1.5 text-[13px] leading-5 ${
                a.error ? "border-error" : "border-outline-variant"
              }`}
            >
              <span className="truncate font-medium text-on-surface">
                {a.nombre}
              </span>
              <span className="shrink-0 text-on-surface-variant">{a.peso}</span>
              <button
                type="button"
                onClick={() => onQuitarAdjunto(a.id)}
                aria-label={`Quitar ${a.nombre}`}
                className="shrink-0 rounded-md text-on-surface-variant outline-none transition-colors hover:text-error focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X size={14} strokeWidth={2} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {conError.length > 0 && (
        <ul role="alert" className="mb-2 flex flex-col gap-0.5">
          {conError.map((a) => (
            <li key={a.id} className="text-xs font-medium leading-4 text-error">
              {a.error}
            </li>
          ))}
        </ul>
      )}

      <div className="flex h-12 items-center gap-3 rounded-[8px] border border-outline-variant bg-surface-container-low pl-3 pr-2 dark:bg-surface-container-lowest">
        <AvatarPersona nombre={miNombre} avatar={miAvatar} tam={32} />

        <input
          value={texto}
          onChange={(e) => onTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              enviar();
            }
          }}
          placeholder="Tu mensaje"
          aria-label="Escribir un mensaje"
          className="min-w-0 flex-1 bg-transparent text-sm font-normal text-on-surface outline-none placeholder:text-on-surface-variant"
        />

        <input
          ref={archivosRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            onAdjuntar(e.target.files);
            e.target.value = "";
          }}
        />

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => archivosRef.current?.click()}
            title="Adjuntar archivo"
            aria-label="Adjuntar archivo"
            className="flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Paperclip size={17} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={enviar}
            disabled={!puedeEnviar}
            className="ml-1 flex h-9 items-center rounded-[7px] border border-outline-variant bg-surface px-4 text-[13px] font-medium leading-5 text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40 disabled:hover:bg-surface"
          >
            Enviar
          </button>
        </div>
      </div>
    </div>
  );
}
