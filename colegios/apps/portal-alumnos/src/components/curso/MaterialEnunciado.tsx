import { useState } from "react";
import { Download, Eye, EyeOff, FileText, Image as ImageIcon, LoaderCircle } from "lucide-react";
import {
  esPrevisualizable,
  formatoPeso,
  guardarArchivo,
  VistaPreviaArchivo,
  type Archivo,
} from "@kooaly/api";

/** Las extensiones que se leen como imagen. */
const IMAGEN = /\.(png|jpe?g|gif|webp|avif|svg)$/i;

/**
 * El material que el docente adjuntó al enunciado de una pregunta.
 *
 * Una fila por archivo con su nombre y peso, y al lado dos acciones: la vista
 * previa, que se despliega debajo sin salir de la evaluación, y la descarga.
 * La vista previa va a pedido —no abierta— porque una pregunta puede traer
 * varios archivos y abrirlos todos empujaría la respuesta fuera de la vista.
 */
export default function MaterialEnunciado({ archivos }: { archivos: Archivo[] }) {
  if (archivos.length === 0) return null;
  return (
    <ul aria-label="Material de la pregunta" className="flex flex-col gap-2 px-2">
      {archivos.map((archivo) => (
        <FichaMaterial key={archivo.id} archivo={archivo} />
      ))}
    </ul>
  );
}

function FichaMaterial({ archivo }: { archivo: Archivo }) {
  const [viendo, setViendo] = useState(false);
  const [bajando, setBajando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const previsualizable = esPrevisualizable(archivo.nombre);
  const Icono = IMAGEN.test(archivo.nombre) ? ImageIcon : FileText;
  const peso = formatoPeso(archivo.bytes);

  const descargar = async () => {
    setBajando(true);
    setFallo(false);
    try {
      await guardarArchivo(archivo.id, archivo.nombre);
    } catch {
      setFallo(true);
    } finally {
      setBajando(false);
    }
  };

  return (
    <li className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
      <div className="flex items-center gap-3 px-4 py-3">
        <Icono size={18} strokeWidth={2} className="shrink-0 text-on-surface-variant" />

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold leading-5 text-on-surface">
            {archivo.nombre}
          </span>
          <span
            className={`block truncate text-xs font-normal leading-4 ${
              fallo ? "text-error" : "text-on-surface-variant"
            }`}
          >
            {fallo ? "No se pudo descargar. Inténtalo de nuevo." : peso}
          </span>
        </span>

        {previsualizable && (
          <button
            type="button"
            onClick={() => setViendo((v) => !v)}
            aria-expanded={viendo}
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-[7px] border px-3 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
              viendo
                ? "border-primary bg-primary-container text-primary"
                : "border-outline-variant bg-surface text-on-surface hover:bg-surface-container"
            }`}
          >
            {viendo ? (
              <EyeOff size={15} strokeWidth={2} />
            ) : (
              <Eye size={15} strokeWidth={2} />
            )}
            {viendo ? "Ocultar" : "Vista previa"}
          </button>
        )}
        <button
          type="button"
          onClick={() => void descargar()}
          disabled={bajando}
          aria-label={`Descargar ${archivo.nombre}`}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-[7px] border border-outline-variant bg-surface px-3 text-xs font-semibold text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
        >
          {bajando ? (
            <LoaderCircle size={15} strokeWidth={2} className="animate-spin" />
          ) : (
            <Download size={15} strokeWidth={2} />
          )}
          Descargar
        </button>
      </div>

      {previsualizable && viendo && (
        <div className="px-4 pb-4">
          <VistaPreviaArchivo
            archivo={{
              id: archivo.id,
              archivoId: archivo.id,
              nombre: archivo.nombre,
              peso,
            }}
            alto="h-[min(60vh,640px)]"
          />
        </div>
      )}
    </li>
  );
}
