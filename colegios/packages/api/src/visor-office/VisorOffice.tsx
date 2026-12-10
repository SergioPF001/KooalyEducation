import { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, FileText, LoaderCircle, Presentation } from "lucide-react";
import JSZip from "jszip";
import { descargarArchivo, guardarArchivo } from "../archivos";
import type { ArchivoVista, FormatoVista } from "../VistaPreviaArchivo";
import { leerLibro, letraDeColumna, type Hoja } from "./libro";

type Diapositiva = { numero: number; textos: string[]; imagenes: string[] };

export default function VisorOffice({
  archivo,
  formato,
  alto,
}: {
  archivo: ArchivoVista;
  formato: Extract<FormatoVista, "word" | "presentacion" | "hoja">;
  alto: string;
}) {
  const wordRef = useRef<HTMLDivElement>(null);
  const [diapositivas, setDiapositivas] = useState<Diapositiva[]>([]);
  const [hojas, setHojas] = useState<Hoja[]>([]);
  const [hojaActiva, setHojaActiva] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setFallo(false);
    setDiapositivas([]);
    setHojas([]);
    setHojaActiva(0);
    if (wordRef.current) wordRef.current.replaceChildren();

    /* Recién elegido, el archivo ya está en el navegador: se lee de su URL
       local sin esperar a que termine de subir. Guardado, se pide a la API. */
    const fuente = archivo.url
      ? fetch(archivo.url).then((r) => r.blob())
      : descargarArchivo(archivo.archivoId as string);

    fuente
      .then(async (blob) => {
        if (!vigente) return;
        if (formato === "word") {
          const { renderAsync } = await import("docx-preview");
          if (!vigente || !wordRef.current) return;
          await renderAsync(blob, wordRef.current, wordRef.current, {
            inWrapper: true,
            breakPages: true,
            ignoreLastRenderedPageBreak: false,
            renderAltChunks: false,
          });
        } else if (formato === "hoja") {
          const libro = await leerLibro(blob);
          if (vigente) setHojas(libro);
        } else {
          const slides = await leerPresentacion(blob);
          if (vigente) setDiapositivas(slides);
        }
      })
      .catch(() => vigente && setFallo(true))
      .finally(() => vigente && setCargando(false));

    return () => {
      vigente = false;
      if (wordRef.current) wordRef.current.replaceChildren();
    };
  }, [archivo.archivoId, archivo.url, formato]);

  return (
    <figure className="flex flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
      <div className={`scroll-con-flechas overflow-auto bg-surface-container-low ${alto}`}>
        {cargando && (
          <div className="flex h-full items-center justify-center gap-3 text-sm font-medium text-on-surface-variant">
            <LoaderCircle size={22} className="animate-spin" /> Preparando la vista previa…
          </div>
        )}
        {fallo && (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-on-surface-variant">
            <FileText size={30} strokeWidth={1.5} />
            <p className="text-sm font-semibold text-on-surface">No se pudo abrir la vista previa.</p>
            <p className="text-xs">Podés descargar el archivo para revisarlo.</p>
          </div>
        )}
        <div
          ref={wordRef}
          className={`${formato === "word" && !cargando && !fallo ? "block" : "hidden"} min-h-full [&_.docx-wrapper]:!bg-surface-container-low [&_.docx-wrapper]:!py-6`}
        />
        {formato === "presentacion" && !cargando && !fallo && (
          <div className="flex flex-col items-center gap-5 p-5">
            {diapositivas.map((slide) => (
              <article key={slide.numero} className="flex w-full max-w-[900px] flex-col rounded-xl border border-outline-variant bg-white p-4 text-slate-900 shadow-sm md:aspect-video md:overflow-hidden md:p-8">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-slate-400">Diapositiva {slide.numero}</p>
                <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-2 md:overflow-hidden">
                  <div className="flex flex-col gap-3 md:overflow-hidden">
                    {slide.textos.map((texto, i) => <p key={i} className={i === 0 ? "text-lg font-bold md:text-2xl" : "text-sm leading-6"}>{texto}</p>)}
                  </div>
                  {slide.imagenes.length > 0 && (
                    <div className="grid min-h-0 grid-cols-2 gap-2">
                      {slide.imagenes.map((src, i) => <img key={i} src={src} alt="" className="h-full min-h-0 w-full rounded-lg object-contain" />)}
                    </div>
                  )}
                </div>
              </article>
            ))}
            {diapositivas.length === 0 && <p className="py-12 text-sm text-on-surface-variant">La presentación no contiene diapositivas legibles.</p>}
          </div>
        )}
        {formato === "hoja" && !cargando && !fallo && <TablaHoja hoja={hojas[hojaActiva]} />}
      </div>
      {/* Pestañas de hojas, como al pie de Excel; con una sola no hace falta. */}
      {formato === "hoja" && hojas.length > 1 && !cargando && !fallo && (
        <div role="tablist" aria-label="Hojas del libro" className="flex gap-1 overflow-x-auto border-t border-outline-variant bg-surface px-2 py-1.5">
          {hojas.map((hoja, indice) => (
            <button
              key={`${indice}-${hoja.nombre}`}
              type="button"
              role="tab"
              aria-selected={indice === hojaActiva}
              onClick={() => setHojaActiva(indice)}
              className={`h-7 shrink-0 rounded-[7px] px-3 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
                indice === hojaActiva
                  ? "bg-primary-container text-primary"
                  : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
              }`}
            >
              {hoja.nombre}
            </button>
          ))}
        </div>
      )}
      <figcaption className="flex items-center gap-2.5 border-t border-outline-variant bg-surface px-4 py-3">
        {formato === "presentacion" ? <Presentation size={16} className="shrink-0 text-primary" /> : formato === "hoja" ? <FileSpreadsheet size={16} className="shrink-0 text-primary" /> : <FileText size={16} className="shrink-0 text-primary" />}
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-on-surface">{archivo.nombre}</span>
        <span className="shrink-0 text-xs text-on-surface-variant">{archivo.peso}</span>
        {/* Mientras sube todavía no hay nada que descargar del almacén. */}
        {archivo.archivoId && (
          <button type="button" onClick={() => void guardarArchivo(archivo.archivoId as string, archivo.nombre)} aria-label={`Descargar ${archivo.nombre}`} className="flex h-7 w-7 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary">
            <Download size={15} />
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/**
 * Una hoja como tabla: letras de columna arriba y número de fila a la
 * izquierda, fijos al desplazarse, como en la hoja de cálculo.
 */
function TablaHoja({ hoja }: { hoja: Hoja | undefined }) {
  if (!hoja || hoja.filas.length === 0) {
    return <p className="py-12 text-center text-sm text-on-surface-variant">La hoja está vacía.</p>;
  }
  const columnas = Array.from({ length: hoja.columnas }, (_, i) => i);
  return (
    <div className="min-w-full">
      <table className="border-separate border-spacing-0 bg-surface text-xs text-on-surface">
        <thead>
          <tr>
            <th className="sticky left-0 top-0 z-20 h-7 min-w-10 border-b border-r border-outline-variant bg-surface-container" />
            {columnas.map((c) => (
              <th key={c} scope="col" className="sticky top-0 z-10 h-7 min-w-24 border-b border-r border-outline-variant bg-surface-container px-2 font-semibold text-on-surface-variant">
                {letraDeColumna(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hoja.filas.map((fila, f) => (
            <tr key={f}>
              <th scope="row" className="sticky left-0 z-10 h-7 border-b border-r border-outline-variant bg-surface-container px-2 text-right font-semibold tabular-nums text-on-surface-variant">
                {f + 1}
              </th>
              {columnas.map((c) => {
                const valor = fila[c] ?? "";
                /* Los números se alinean a la derecha, como en Excel. */
                const esNumero = /^-?\d+([.,]\d+)?$/.test(valor);
                return (
                  <td key={c} title={valor.length > 40 ? valor : undefined} className={`h-7 max-w-72 truncate border-b border-r border-outline-variant px-2 ${esNumero ? "text-right tabular-nums" : ""}`}>
                    {valor}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {hoja.recortada && (
        <p className="px-4 py-3 text-xs text-on-surface-variant">
          Se muestran las primeras filas y columnas. Descargá el archivo para verlo completo.
        </p>
      )}
    </div>
  );
}

async function leerPresentacion(blob: Blob): Promise<Diapositiva[]> {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const nombres = Object.keys(zip.files)
    .filter((nombre) => /^ppt\/slides\/slide\d+\.xml$/.test(nombre))
    .sort((a, b) => numeroDeSlide(a) - numeroDeSlide(b));

  return Promise.all(nombres.map(async (nombre) => {
    const numero = numeroDeSlide(nombre);
    const xml = new DOMParser().parseFromString(await zip.file(nombre)!.async("text"), "application/xml");
    const textos = Array.from(xml.getElementsByTagNameNS("*", "t"))
      .map((n) => n.textContent?.trim() ?? "")
      .filter(Boolean);
    const relacionesNombre = `ppt/slides/_rels/slide${numero}.xml.rels`;
    const relacionesArchivo = zip.file(relacionesNombre);
    const imagenes: string[] = [];
    if (relacionesArchivo) {
      const relaciones = new DOMParser().parseFromString(await relacionesArchivo.async("text"), "application/xml");
      for (const relacion of Array.from(relaciones.getElementsByTagNameNS("*", "Relationship"))) {
        const destino = relacion.getAttribute("Target") ?? "";
        if (!destino.includes("media/")) continue;
        const ruta = normalizarRuta(`ppt/slides/${destino}`);
        const imagen = zip.file(ruta);
        if (!imagen) continue;
        const ext = ruta.split(".").pop()?.toLowerCase() ?? "png";
        const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "svg" ? "image/svg+xml" : `image/${ext}`;
        imagenes.push(`data:${mime};base64,${await imagen.async("base64")}`);
      }
    }
    return { numero, textos, imagenes };
  }));
}

function numeroDeSlide(nombre: string): number {
  return Number(nombre.match(/slide(\d+)\.xml$/)?.[1] ?? 0);
}

function normalizarRuta(ruta: string): string {
  const partes: string[] = [];
  for (const parte of ruta.split("/")) {
    if (parte === "..") partes.pop();
    else if (parte !== ".") partes.push(parte);
  }
  return partes.join("/");
}
