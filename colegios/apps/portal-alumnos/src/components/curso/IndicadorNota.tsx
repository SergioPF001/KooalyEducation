import { formatearNota } from "../../data/notas";

export default function IndicadorNota({
  nota,
  sobre = 20,
  grande = false,
}: {
  nota: number;
  sobre?: number;
  grande?: boolean;
}) {
  return (
    <div className={`flex shrink-0 items-center text-primary ${grande ? "gap-3" : "gap-2"}`}>
      <IconoNota grande={grande} />
      <div className="leading-none text-left">
        <span className={`${grande ? "text-sm" : "text-xs"} block font-bold`}>Nota</span>
        <span className={`${grande ? "mt-1.5 text-3xl" : "mt-1 text-xl"} block font-extrabold tabular-nums`}>
          {formatearNota(nota)}/{sobre}
        </span>
      </div>
    </div>
  );
}

function IconoNota({ grande }: { grande: boolean }) {
  return (
    <svg viewBox="0 0 40 46" aria-hidden className={grande ? "h-14 w-12" : "h-10 w-9"} fill="none">
      <path d="M7 5h20l7 7v28H7zM27 5v8h7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="m12 17 2 2 3-4m-5 10 2 2 3-4m-5 10 2 2 3-4M20 18h9m-9 8h9m-9 8h9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 10H1v34h26v-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
