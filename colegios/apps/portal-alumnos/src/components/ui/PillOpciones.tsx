/* ────────────────────────────────────────────────────────────
   Píldora de opciones: el fondo se desliza hasta la elegida en
   vez de encenderse y apagarse. Las columnas miden lo mismo, así
   el fondo cae justo sobre cada rótulo sin tener que medirlos.
   ──────────────────────────────────────────────────────────── */

type Props<T extends string> = {
  opciones: readonly { id: T; label: string }[];
  valor: T;
  /* `NoInfer` deja fuera este parámetro al deducir T: si no, pasar un
     `setState` —cuyo argumento es `T | ((prev: T) => T)`— ensancha T hasta
     `string` y el resto de las props dejan de encajar. */
  onCambio: (valor: NoInfer<T>) => void;
  /** Va al `aria-label` del grupo. */
  etiqueta: string;
  /** Ancho y márgenes; el alto y el resto ya vienen dados. */
  className?: string;
};

export default function PillOpciones<T extends string>({
  opciones,
  valor,
  onCambio,
  etiqueta,
  className = "w-full",
}: Props<T>) {
  const indice = Math.max(
    opciones.findIndex((o) => o.id === valor),
    0,
  );
  const columnas = opciones.length;

  return (
    <div
      role="tablist"
      aria-label={etiqueta}
      style={{ gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))` }}
      className={`relative grid h-9 items-center rounded-full border border-outline-variant bg-surface-container p-[3px] ${className}`}
    >
      {/* El pulgar no cambia de tamaño: se corre un ancho de columna entera,
          por eso el paso se lee como un desplazamiento y no como un salto. */}
      <span
        aria-hidden
        style={{
          width: `calc((100% - 6px) / ${columnas})`,
          transform: `translateX(${indice * 100}%)`,
        }}
        className="absolute inset-y-[3px] left-[3px] rounded-full border border-outline-variant bg-surface shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.28,0.64,1)] motion-reduce:transition-none"
      />

      {opciones.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={id === valor}
          onClick={() => onCambio(id)}
          className={`relative z-10 flex h-full items-center justify-center truncate rounded-full px-2 text-[13px] font-semibold outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-primary ${
            id === valor
              ? "text-on-surface"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
