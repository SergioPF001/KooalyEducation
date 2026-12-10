import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";

/**
 * Tarjeta de la columna derecha: un título con su icono, un enlace opcional
 * para ver el listado completo y debajo las filas.
 *
 * La comparten «Mis notas» y «Mi horario», así que los paneles laterales del
 * portal se ven iguales sin que cada página vuelva a describir el marco.
 */
export default function PanelLateral({
  titulo,
  icono: Icono,
  accion,
  children,
}: {
  titulo: string;
  icono: LucideIcon;
  /** Enlace al detalle, alineado a la derecha del título. */
  accion?: { texto: string; to: string };
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-outline-variant bg-surface p-5">
      <div className="flex items-center gap-2">
        <Icono size={18} strokeWidth={2} className="shrink-0 text-primary" />
        <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold leading-5 text-on-surface">
          {titulo}
        </h2>
        {accion && (
          <Link
            to={accion.to}
            className="shrink-0 rounded-sm text-xs font-semibold text-primary outline-none transition-colors hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-primary"
          >
            {accion.texto}
          </Link>
        )}
      </div>

      <div className="mt-2 flex flex-col">{children}</div>
    </section>
  );
}
