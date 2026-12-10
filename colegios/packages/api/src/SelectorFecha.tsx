import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock } from "lucide-react";

/**
 * Qué se elige y en qué forma viaja el valor:
 *
 *  · `fecha`     → `2026-08-29`
 *  · `hora`      → `09:00`
 *  · `fechaHora` → `2026-08-29T09:00`  (lo mismo que un `datetime-local`)
 *
 * Es la forma de los `<input type="date|time|datetime-local">` que reemplaza,
 * así que los formularios cambian el control sin tocar su estado.
 */
export type ModoSelector = "fecha" | "hora" | "fechaHora";

export interface SelectorFechaProps {
  modo: ModoSelector;
  /** Vacío mientras no se eligió nada. */
  valor: string;
  onCambio: (valor: string) => void;
  /** Lo que lee un lector de pantalla: «Fecha de apertura». */
  etiqueta: string;
  /** Lo que se ve mientras no hay valor. */
  placeholder?: string;
  /** Límites, en la misma forma que `valor`. En `fechaHora` cuentan por día. */
  min?: string;
  max?: string;
  /** Reemplaza el aspecto del campo; el desplegable no cambia. */
  className?: string;
  /** Sin el glifo del borde derecho, para campos que ya traen el suyo. */
  sinIcono?: boolean;
  disabled?: boolean;
}

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
] as const;
const DIAS = ["L", "M", "X", "J", "V", "S", "D"] as const;
const HORAS = Array.from({ length: 24 }, (_, i) => dos(i));
const MINUTOS = Array.from({ length: 60 }, (_, i) => dos(i));

/** Hora con la que arranca una fecha elegida cuando todavía no había ninguna. */
const HORA_POR_DEFECTO = "09:00";

/** Alto y ancho aproximados de cada desplegable, para decidir hacia dónde abre. */
const MEDIDAS: Record<ModoSelector, { alto: number; ancho: number; clase: string }> = {
  fecha: { alto: 372, ancho: 300, clase: "w-[300px]" },
  hora: { alto: 330, ancho: 232, clase: "w-[232px]" },
  fechaHora: { alto: 372, ancho: 500, clase: "w-[min(500px,calc(100vw-2rem))]" },
};

const CAMPO_BASE =
  "flex h-11 w-full min-w-0 items-center justify-between gap-2.5 rounded-[7px] border border-outline-variant bg-surface px-4 text-left text-xs font-medium tabular-nums outline-none transition-colors hover:bg-surface-container-low focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Selector de fecha y hora con el diseño del proyecto.
 *
 * Reemplaza a los `input` nativos de fecha y hora por tres razones: el glifo
 * del navegador desaparece en el tema claro, solo abre el panel al pulsar
 * sobre ese glifo y no sobre el campo, y el panel que abre es el del sistema
 * operativo, distinto en cada equipo y sin relación con el portal.
 *
 * Aquí todo el campo es el botón que abre el panel.
 */
export function SelectorFecha({
  modo,
  valor,
  onCambio,
  etiqueta,
  placeholder,
  min,
  max,
  className,
  sinIcono = false,
  disabled = false,
}: SelectorFechaProps) {
  const [abierto, setAbierto] = useState(false);
  const [arriba, setArriba] = useState(false);
  const [alDerecha, setAlDerecha] = useState(false);
  const [visible, setVisible] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  const { fecha, hora } = partir(modo, valor);
  const dia = fecha ? fechaDesdeIso(fecha) : null;
  const medidas = MEDIDAS[modo];
  const Icono = modo === "hora" ? Clock : CalendarDays;

  const [mes, setMes] = useState(() => primerDiaDelMes(dia ?? new Date()));

  /** Se decide hacia dónde abre según el hueco: dentro de una ventana pegada al borde no cabría. */
  const alternar = () => {
    if (abierto) {
      setAbierto(false);
      return;
    }
    const caja = boton.current?.getBoundingClientRect();
    if (caja && boton.current) {
      /* El hueco se mide contra el contenedor que desplaza al campo, no contra
         la ventana: dentro de un formulario con su propio scroll, el panel
         quedaría cortado aunque a la ventana le sobre sitio. */
      const limites = limitesDe(boton.current);
      const abajo = limites.bottom - caja.bottom;
      const encima = caja.top - limites.top;
      setArriba(abajo < medidas.alto + 24 && encima >= abajo);
      setAlDerecha(caja.left + medidas.ancho > window.innerWidth - 8);
    }
    setMes(primerDiaDelMes(dia ?? new Date()));
    setVisible(false);
    setAbierto(true);
  };

  useEffect(() => {
    if (!abierto) return;

    const fuera = (e: MouseEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAbierto(false);
    };
    /* En captura y cortando la propagación: Escape cierra el desplegable sin
       cerrar también la ventana que lo contiene. */
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setAbierto(false);
      boton.current?.focus();
    };

    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla, true);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla, true);
    };
  }, [abierto]);

  /* El panel entra con una transición: se monta oculto (`alternar` lo deja en
     falso) y se muestra al siguiente cuadro. Al cerrar desaparece de golpe. */
  useEffect(() => {
    if (!abierto) return;
    const cuadro = requestAnimationFrame(() => {
      setVisible(true);
      /* Si aun así se sale del contenedor, este se desplaza lo justo para
         mostrarlo entero. */
      panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    return () => cancelAnimationFrame(cuadro);
  }, [abierto]);

  // ── Cambios ────────────────────────────────────────────

  const elegirDia = (nuevo: string) => {
    if (modo === "fecha") {
      onCambio(nuevo);
      setAbierto(false);
    } else {
      onCambio(`${nuevo}T${hora || HORA_POR_DEFECTO}`);
    }
  };

  const elegirHora = (nueva: string, cerrar: boolean) => {
    if (modo === "hora") onCambio(nueva);
    else onCambio(`${fecha || aFechaIso(new Date())}T${nueva}`);
    if (cerrar) setAbierto(false);
  };

  const [hh = "", mm = ""] = hora.split(":");

  const texto =
    modo === "fecha"
      ? formatoFecha(fecha)
      : modo === "hora"
        ? hora
        : fecha
          ? `${formatoFecha(fecha)} ${hora}`
          : "";

  return (
    <div ref={raiz} className="relative w-full min-w-0">
      <button
        ref={boton}
        type="button"
        disabled={disabled}
        onClick={alternar}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-label={etiqueta}
        className={`${className ?? CAMPO_BASE} ${abierto ? "border-primary" : ""}`}
      >
        <span
          className={`min-w-0 flex-1 truncate ${texto ? "text-on-surface" : "text-on-surface-variant"}`}
        >
          {texto || placeholder || (modo === "hora" ? "Elegir hora" : modo === "fecha" ? "Elegir fecha" : "Elegir fecha y hora")}
        </span>
        {!sinIcono && (
          <Icono size={16} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
        )}
      </button>

      {abierto && (
        <div
          ref={panel}
          role="dialog"
          aria-label={etiqueta}
          className={`absolute z-50 scroll-my-3 rounded-2xl border border-outline-variant bg-surface p-3 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.35)] transition-[opacity,transform] duration-200 ease-out ${medidas.clase} ${
            alDerecha ? "right-0" : "left-0"
          } ${arriba ? "bottom-full mb-1.5 origin-bottom" : "top-full mt-1.5 origin-top"} ${
            visible
              ? "translate-y-0 scale-100 opacity-100"
              : `scale-[0.98] opacity-0 ${arriba ? "translate-y-1.5" : "-translate-y-1.5"}`
          }`}
        >
          <div className={modo === "fechaHora" ? "flex gap-3" : ""}>
            {modo !== "hora" && (
              <div className="min-w-0 flex-1">
                <Calendario
                  mes={mes}
                  onMes={setMes}
                  elegido={dia}
                  min={min ? min.slice(0, 10) : undefined}
                  max={max ? max.slice(0, 10) : undefined}
                  onElegir={elegirDia}
                />
              </div>
            )}

            {modo === "fechaHora" && (
              <div aria-hidden className="w-px shrink-0 self-stretch bg-outline-variant" />
            )}

            {modo !== "fecha" && (
              <div className={modo === "hora" ? "w-full" : "w-[132px] shrink-0"}>
                <div className="grid grid-cols-2 gap-2">
                  <ColumnaTiempo
                    titulo="Hora"
                    valores={HORAS}
                    seleccionado={hh}
                    onElegir={(v) => elegirHora(`${v}:${mm || "00"}`, false)}
                    deshabilitado={(v) => fueraDeRango(`${v}:59`, `${v}:00`, modo, min, max, fecha)}
                  />
                  <ColumnaTiempo
                    titulo="Min"
                    valores={MINUTOS}
                    seleccionado={mm}
                    onElegir={(v) => elegirHora(`${hh || "00"}:${v}`, modo === "hora")}
                    deshabilitado={(v) => fueraDeRango(`${hh || "00"}:${v}`, `${hh || "00"}:${v}`, modo, min, max, fecha)}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-outline-variant pt-2.5">
            <div className="flex items-center gap-1">
              <BotonPie
                onClick={() => {
                  onCambio("");
                  setAbierto(false);
                }}
              >
                Quitar
              </BotonPie>
              {modo !== "hora" && (
                <BotonPie
                  onClick={() => {
                    const hoy = aFechaIso(new Date());
                    if (dentroDeDias(hoy, min, max)) {
                      setMes(primerDiaDelMes(new Date()));
                      elegirDia(hoy);
                    }
                  }}
                >
                  Hoy
                </BotonPie>
              )}
            </div>

            {modo !== "fecha" && (
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="rounded-lg bg-action px-3.5 py-1.5 text-xs font-semibold text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary"
              >
                Listo
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Piezas ───────────────────────────────────────────────

function BotonPie({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
    >
      {children}
    </button>
  );
}

function Calendario({
  mes,
  onMes,
  elegido,
  min,
  max,
  onElegir,
}: {
  mes: Date;
  onMes: (mes: Date) => void;
  elegido: Date | null;
  min?: string;
  max?: string;
  onElegir: (fecha: string) => void;
}) {
  const hoy = new Date();
  const huecos = (mes.getDay() + 6) % 7;
  const cantidad = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  /* Una fecha de nacimiento está a décadas: pasar mes a mes no es camino. El
     título abre la lista de años. */
  const [eligiendoAnio, setEligiendoAnio] = useState(false);

  const mover = (delta: number) =>
    onMes(new Date(mes.getFullYear(), mes.getMonth() + delta, 1));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <BotonMes onClick={() => mover(-1)} etiqueta="Mes anterior">
          <ChevronLeft size={16} strokeWidth={1.75} />
        </BotonMes>
        <button
          type="button"
          onClick={() => setEligiendoAnio((v) => !v)}
          aria-expanded={eligiendoAnio}
          aria-label="Elegir año"
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-semibold capitalize text-on-surface outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
        >
          {MESES[mes.getMonth()]} {mes.getFullYear()}
          <ChevronDown
            size={14}
            strokeWidth={1.75}
            className={`text-on-surface-variant transition-transform duration-200 ${eligiendoAnio ? "rotate-180" : ""}`}
          />
        </button>
        <BotonMes onClick={() => mover(1)} etiqueta="Mes siguiente">
          <ChevronRight size={16} strokeWidth={1.75} />
        </BotonMes>
      </div>

      {eligiendoAnio ? (
        <ListaAnios
          actual={mes.getFullYear()}
          desde={min ? Number(min.slice(0, 4)) : hoy.getFullYear() - 100}
          hasta={max ? Number(max.slice(0, 4)) : hoy.getFullYear() + 10}
          onElegir={(anio) => {
            onMes(new Date(anio, mes.getMonth(), 1));
            setEligiendoAnio(false);
          }}
        />
      ) : (
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {DIAS.map((d, i) => (
          <span key={`${d}-${i}`} className="py-1 text-[11px] font-semibold text-on-surface-variant">
            {d}
          </span>
        ))}
        {Array.from({ length: huecos }, (_, i) => (
          <span key={`h-${i}`} />
        ))}
        {Array.from({ length: cantidad }, (_, i) => {
          const numero = i + 1;
          const dia = new Date(mes.getFullYear(), mes.getMonth(), numero);
          const iso = aFechaIso(dia);
          const activo = elegido ? mismaFecha(dia, elegido) : false;
          const esHoy = mismaFecha(dia, hoy);
          const permitido = dentroDeDias(iso, min, max);

          return (
            <button
              key={numero}
              type="button"
              disabled={!permitido}
              onClick={() => onElegir(iso)}
              aria-current={esHoy ? "date" : undefined}
              aria-pressed={activo}
              className={`flex h-8 items-center justify-center rounded-lg text-[13px] font-medium tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-35 ${
                activo
                  ? "bg-action font-semibold text-on-action"
                  : esHoy
                    ? "bg-primary-container font-semibold text-primary"
                    : "text-on-surface enabled:hover:bg-surface-container"
              }`}
            >
              {numero}
            </button>
          );
        })}
      </div>
      )}
    </div>
  );
}

/** Los años en cuadrícula, con el actual a la vista: son cien, no caben todos. */
function ListaAnios({
  actual,
  desde,
  hasta,
  onElegir,
}: {
  actual: number;
  desde: number;
  hasta: number;
  onElegir: (anio: number) => void;
}) {
  const lista = useRef<HTMLDivElement>(null);
  const anios = Array.from({ length: hasta - desde + 1 }, (_, i) => hasta - i);

  useLayoutEffect(() => {
    const activo = lista.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (activo && lista.current) {
      lista.current.scrollTop =
        activo.offsetTop - lista.current.clientHeight / 2 + activo.clientHeight / 2;
    }
  }, []);

  return (
    <div
      ref={lista}
      className="scroll-con-flechas grid h-[248px] grid-cols-4 content-start gap-1 overflow-y-auto overscroll-contain rounded-xl bg-surface-container-low p-1"
    >
      {anios.map((anio) => (
        <button
          key={anio}
          type="button"
          aria-pressed={anio === actual}
          onClick={() => onElegir(anio)}
          className={`rounded-lg py-2 text-[13px] font-medium tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary ${
            anio === actual
              ? "bg-action font-semibold text-on-action"
              : "text-on-surface hover:bg-surface-container"
          }`}
        >
          {anio}
        </button>
      ))}
    </div>
  );
}

function BotonMes({
  onClick,
  etiqueta,
  children,
}: {
  onClick: () => void;
  etiqueta: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
    >
      {children}
    </button>
  );
}

function ColumnaTiempo({
  titulo,
  valores,
  seleccionado,
  onElegir,
  deshabilitado,
}: {
  titulo: string;
  valores: string[];
  seleccionado: string;
  onElegir: (valor: string) => void;
  deshabilitado: (valor: string) => boolean;
}) {
  const lista = useRef<HTMLDivElement>(null);

  /* Al abrir, la columna se centra en lo elegido: sin esto, la hora 21 queda
     escondida al fondo de una lista de 24. */
  useLayoutEffect(() => {
    const activo = lista.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (activo && lista.current) {
      lista.current.scrollTop =
        activo.offsetTop - lista.current.clientHeight / 2 + activo.clientHeight / 2;
    }
    // Solo al montar: el panel se monta al abrirse.
  }, []);

  return (
    <div>
      <span className="mb-1 block text-center text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant">
        {titulo}
      </span>
      <div
        ref={lista}
        className="scroll-con-flechas flex h-[248px] flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-xl bg-surface-container-low p-1"
      >
        {valores.map((v) => (
          <button
            key={v}
            type="button"
            disabled={deshabilitado(v)}
            aria-pressed={v === seleccionado}
            onClick={() => onElegir(v)}
            className={`shrink-0 rounded-lg py-1.5 text-[13px] font-medium tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-35 ${
              v === seleccionado
                ? "bg-action font-semibold text-on-action"
                : "text-on-surface enabled:hover:bg-surface-container"
            }`}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Fechas ───────────────────────────────────────────────

/** El rectángulo por el que se puede desplazar el campo: su contenedor con scroll, o la ventana. */
function limitesDe(elemento: HTMLElement): { top: number; bottom: number } {
  for (let e = elemento.parentElement; e; e = e.parentElement) {
    const { overflowY } = getComputedStyle(e);
    if (/auto|scroll|hidden|clip/.test(overflowY)) {
      const r = e.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom };
    }
  }
  return { top: 0, bottom: window.innerHeight };
}

function dos(n: number): string {
  return String(n).padStart(2, "0");
}

/** Separa el valor según el modo: la fecha (`AAAA-MM-DD`) y la hora (`HH:mm`). */
function partir(modo: ModoSelector, valor: string): { fecha: string; hora: string } {
  if (modo === "fecha") return { fecha: valor, hora: "" };
  if (modo === "hora") return { fecha: "", hora: valor };
  const [fecha = "", hora = ""] = valor.split("T");
  return { fecha, hora: hora.slice(0, 5) };
}

function fechaDesdeIso(valor: string): Date | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  if (!partes) return null;
  return new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
}

function aFechaIso(fecha: Date): string {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

function primerDiaDelMes(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), 1);
}

function mismaFecha(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** `2026-08-29` → `29/08/2026`, como lo escribe quien lo lee. */
function formatoFecha(iso: string): string {
  const d = fechaDesdeIso(iso);
  return d ? `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}` : "";
}

/** Un día cabe entre los límites; las cadenas `AAAA-MM-DD` se comparan como texto. */
function dentroDeDias(iso: string, min?: string, max?: string): boolean {
  return (!min || iso >= min) && (!max || iso <= max);
}

/**
 * Si una hora queda fuera de los límites.
 *
 * En `hora` los límites son horas del día (`08:00`–`18:00`). En `fechaHora`
 * solo cuentan el mismo día que el límite: el resto de los días admite
 * cualquier hora. `mayor` es la hora más tardía que cubre el botón y `menor`
 * la más temprana —una columna de horas cubre sesenta minutos—.
 */
function fueraDeRango(
  mayor: string,
  menor: string,
  modo: ModoSelector,
  min: string | undefined,
  max: string | undefined,
  fecha: string,
): boolean {
  const limite = (l: string | undefined) => {
    if (!l) return undefined;
    if (modo === "hora") return l;
    const [dia, hora] = l.split("T");
    return dia === fecha && hora ? hora.slice(0, 5) : undefined;
  };
  const desde = limite(min);
  const hasta = limite(max);
  return (desde !== undefined && mayor < desde) || (hasta !== undefined && menor > hasta);
}
