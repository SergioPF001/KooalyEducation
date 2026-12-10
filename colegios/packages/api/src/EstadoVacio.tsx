import { FileText, type LucideIcon } from "lucide-react";

export function EstadoVacio({
  titulo,
  descripcion,
  accion,
  onAccion,
  Icono = FileText,
  compacto = false,
}: {
  titulo: string;
  descripcion: string;
  accion?: string;
  onAccion?: () => void;
  Icono?: LucideIcon;
  compacto?: boolean;
}) {
  return (
    <div className={`flex w-full flex-col items-center justify-center text-center ${compacto ? "min-h-44 gap-3 px-4 py-6" : "min-h-[320px] gap-4 px-6 py-12"}`}>
      <span className={`flex items-center justify-center rounded-full bg-surface-container-highest text-on-surface-variant ${compacto ? "h-14 w-14" : "h-20 w-20"}`}>
        <Icono size={compacto ? 24 : 32} strokeWidth={1.75} />
      </span>
      <div className="max-w-[460px]">
        <h3 className={`${compacto ? "text-base" : "text-2xl"} font-bold leading-tight text-on-surface`}>{titulo}</h3>
        <p className={`${compacto ? "mt-1 text-xs leading-5" : "mt-2 text-base leading-6"} font-normal text-on-surface-variant`}>{descripcion}</p>
      </div>
      {accion && onAccion && (
        <button type="button" onClick={onAccion} className="mt-1 h-9 rounded-[9px] bg-action px-5 text-sm font-bold text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary">
          {accion}
        </button>
      )}
    </div>
  );
}
