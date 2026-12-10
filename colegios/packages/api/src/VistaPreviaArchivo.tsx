import { lazy, Suspense, type ReactNode } from "react";
import { Download, FileText, LoaderCircle } from "lucide-react";
import { guardarArchivo, useArchivoLocal } from "./archivos";

/* El visor de PDF lleva pdf.js, cerca de un mega que solo hace falta al abrir
   un documento: se pide la primera vez que aparece uno en pantalla. */
const VisorPdf = lazy(() => import("./visor-pdf/VisorPdf"));
const VisorOffice = lazy(() => import("./visor-office/VisorOffice"));

/**
 * Lo mínimo que necesita la vista previa para dibujar un archivo. Coincide con
 * los adjuntos del temario y con los que suben los alumnos, así que el material
 * del docente, la lección del alumno y la revisión de entregas usan el mismo
 * componente.
 */
export type ArchivoVista = {
  id: string;
  nombre: string;
  peso: string;
  /**
   * URL local con la que se lo pinta: la del archivo recién elegido, antes de
   * que termine de subir. Los archivos de ejemplo no la tienen.
   */
  url?: string;
  /**
   * Identificador en el almacén. Con él se pide el contenido a la API, con la
   * sesión puesta; es lo que traen los archivos ya guardados.
   */
  archivoId?: string;
};

/** Con qué se puede pintar cada archivo, deducido de su extensión. */
export type FormatoVista = "imagen" | "pdf" | "word" | "presentacion" | "hoja" | "documento";

export function formatoDe(nombre: string): FormatoVista {
  const ext = nombre.split(".").pop()?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "gif", "webp", "avif", "svg"].includes(ext))
    return "imagen";
  if (ext === "pdf") return "pdf";
  if (ext === "docx") return "word";
  if (ext === "pptx") return "presentacion";
  if (ext === "xlsx") return "hoja";
  return "documento";
}

/** Formatos que este cliente puede representar sin salir de la aplicación. */
export function esPrevisualizable(nombre: string): boolean {
  return formatoDe(nombre) !== "documento";
}

/**
 * Vista previa de un archivo, para no obligar a descargarlo.
 *
 * Los PDF se abren en el visor propio, con páginas, búsqueda y zoom. Las
 * imágenes se pintan tal cual. DOCX y PPTX se interpretan localmente para no
 * exponer archivos protegidos a un visor externo. El resto muestra `respaldo`
 * —el contenido que la página tenga a mano— o la ficha con su descarga.
 */
export function VistaPreviaArchivo({
  archivo,
  respaldo,
  alto = "h-[520px]",
}: {
  archivo: ArchivoVista;
  /** Qué mostrar cuando el formato no se puede dibujar o falta el archivo. */
  respaldo?: ReactNode;
  /** Alto del visor; las pantallas angostas lo bajan. */
  alto?: string;
}) {
  const formato = formatoDe(archivo.nombre);

  /* Una imagen guardada no trae URL: se pide a la API y se pinta desde un
     `blob:`. Antes caía en «todavía no hay archivo» aunque estuviera subida. */
  const pedirImagen = formato === "imagen" && !archivo.url && archivo.archivoId;
  const remota = useArchivoLocal(pedirImagen ? (archivo.archivoId ?? null) : null);

  if (formato === "pdf" && (archivo.url || archivo.archivoId)) {
    return (
      <Suspense fallback={<VisorEnCamino alto={alto} />}>
        <VisorPdf
          key={archivo.archivoId ?? archivo.url}
          archivo={archivo}
          alto={alto}
        />
      </Suspense>
    );
  }

  /* Word, PowerPoint y Excel se leen en el navegador: del almacén si ya
     están guardados o de su URL local si se acaban de elegir. */
  if (
    (formato === "word" || formato === "presentacion" || formato === "hoja") &&
    (archivo.archivoId || archivo.url)
  ) {
    return (
      <Suspense fallback={<VisorEnCamino alto={alto} />}>
        <VisorOffice
          key={archivo.archivoId ?? archivo.url}
          archivo={archivo}
          formato={formato}
          alto={alto}
        />
      </Suspense>
    );
  }

  const url = archivo.url ?? remota ?? undefined;
  const esperandoImagen = Boolean(pedirImagen) && !remota;

  return (
    <figure className="flex flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
      {formato === "imagen" && url ? (
        <img
          src={url}
          alt={archivo.nombre}
          className={`w-full bg-surface object-contain ${alto.replace("h-", "max-h-")}`}
        />
      ) : esperandoImagen ? (
        <div className="flex items-center justify-center bg-surface px-6 py-12">
          <LoaderCircle
            size={22}
            strokeWidth={2}
            className="animate-spin text-on-surface-variant"
          />
        </div>
      ) : respaldo ? (
        <div className="bg-surface p-6 sm:p-10">{respaldo}</div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 bg-surface px-6 py-12 text-center">
          <FileText
            size={28}
            strokeWidth={1.5}
            className="text-on-surface-variant"
          />
          <p className="text-sm font-medium text-on-surface">
            {formato === "documento"
              ? "Este formato no se puede previsualizar en el navegador."
              : "Todavía no hay archivo cargado para mostrar."}
          </p>
          <p className="text-xs font-normal text-on-surface-variant">
            {formato === "documento"
              ? "Descargalo para abrirlo con su aplicación."
              : "Subilo para verlo acá."}
          </p>
        </div>
      )}

      <figcaption className="flex items-center gap-2.5 border-t border-outline-variant px-4 py-3">
        <FileText
          size={16}
          strokeWidth={1.5}
          className="shrink-0 text-on-surface-variant"
        />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-on-surface">
          {archivo.nombre}
        </span>
        <span className="shrink-0 text-xs font-normal text-on-surface-variant">
          {archivo.peso}
        </span>
        {archivo.archivoId && (
          <button
            type="button"
            onClick={() =>
              void guardarArchivo(archivo.archivoId as string, archivo.nombre)
            }
            aria-label={`Descargar ${archivo.nombre}`}
            title="Descargar"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Download size={15} strokeWidth={2} />
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/** Lo que ocupa el sitio del visor mientras llega pdf.js. */
function VisorEnCamino({ alto }: { alto: string }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 rounded-2xl border border-outline-variant bg-surface-container ${alto}`}
    >
      <LoaderCircle
        size={22}
        strokeWidth={2}
        className="animate-spin text-on-surface-variant"
      />
      <p className="text-[13px] font-medium text-on-surface-variant">
        Abriendo el visor…
      </p>
    </div>
  );
}
