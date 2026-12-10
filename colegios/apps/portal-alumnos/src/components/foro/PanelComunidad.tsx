import { useState } from "react";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { comunidad as comunidadPorDefecto, normasComunidad } from "../../data/foro";

/** Lo que muestra la tarjeta de cabecera: quién es la comunidad de este foro. */
export interface ComunidadInfo {
  titulo: string;
  descripcion: string;
  /** Sin ella se mantiene la portada genérica; ninguna aula tiene una propia. */
  portada?: string;
}

/**
 * Columna derecha del foro: quiénes son la comunidad y con qué reglas se
 * publica. La comparten el listado y el detalle del post, y en pantallas
 * angostas no entra —el hilo manda—, así que la esconde quien la usa.
 *
 * `comunidad` es opcional: sin ella se mantiene el framing genérico de
 * «todo el colegio» (`data/foro.ts`); el foro por aula pasa el nombre real
 * de la sección en su lugar.
 */
export default function PanelComunidad({
  comunidad: comunidadProp,
}: { comunidad?: ComunidadInfo } = {}) {
  const comunidad = { ...comunidadPorDefecto, ...comunidadProp };

  /** Una norma abierta por vez: el panel es angosto y compiten por el alto. */
  const [abierta, setAbierta] = useState<number | null>(null);

  return (
    <aside className="flex w-[362px] shrink-0 flex-col gap-4">
      <section className="overflow-hidden rounded-xl bg-surface">
        <img
          src={comunidad.portada}
          alt=""
          className="h-[142px] w-full object-cover"
        />
        <div className="flex flex-col gap-2 p-5">
          <h2 className="text-[15px] font-bold leading-5 text-on-surface">
            {comunidad.titulo}
          </h2>
          <p className="text-sm font-normal leading-[22px] text-on-surface-variant">
            {comunidad.descripcion}
          </p>
        </div>
      </section>

      <section className="rounded-xl bg-surface px-5 py-4">
        <h2 className="pb-1 text-[15px] font-bold leading-5 text-on-surface">
          Normas de la comunidad
        </h2>

        <ul className="flex flex-col">
          {normasComunidad.map((norma, i) => {
            const abierto = abierta === i;
            return (
              <li
                key={norma.titulo}
                className="border-t border-outline-variant first:border-t-0"
              >
                <button
                  type="button"
                  onClick={() => setAbierta(abierto ? null : i)}
                  aria-expanded={abierto}
                  className="group flex w-full items-center gap-3 py-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="w-3 shrink-0 text-xs font-medium leading-5 text-on-surface-variant transition-colors group-hover:text-primary">
                    {i + 1}
                  </span>
                  {/* El título vira al azul de acento al pasar por encima:
                      es lo que anuncia que la fila se despliega. */}
                  <span className="min-w-0 flex-1 text-sm font-bold leading-5 text-on-surface transition-colors group-hover:text-primary">
                    {norma.titulo}
                  </span>
                  <ChevronDown
                    size={16}
                    strokeWidth={2}
                    className={`shrink-0 text-on-surface-variant transition-[transform,color] duration-200 group-hover:text-primary ${
                      abierto ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Igual que el acordeón del rail: de 0fr a 1fr, para plegar
                    hasta el alto real del texto sin fijarlo a mano. */}
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ${
                    abierto
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="pb-3.5 pl-6 pr-6 text-[13px] font-normal leading-[22px] text-on-surface-variant">
                      {norma.detalle}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="flex items-center gap-2 px-1 text-sm font-normal leading-5 text-on-surface-variant">
        <ShieldCheck size={16} strokeWidth={1.75} className="shrink-0" />
        Código de conducta
      </p>
    </aside>
  );
}
