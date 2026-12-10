import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import {
  partirVencimiento,
  sigueEnPanelSemanal,
  type Actividad,
  type ActividadEstado,
} from "../../data/actividades";
import { EstadoVacio, useRefrescoVisible } from "@kooaly/api";
import { useActividades } from "../../datos";
import { FilasActividadesEsqueleto } from "../esqueletos/Cursos";

/** Los tres estados que se muestran en este panel; el resto se filtra. */
type EstadoPanel = "Pendiente" | "Programado" | "Sin entregar";

/**
 * Este panel es la lista de «qué me falta esta semana», no el historial
 * completo: lo ya entregado o calificado no reclama nada del alumno, así que
 * no entra acá —para eso está la pestaña «Entregadas» de `/tareas`—. Lo que
 * cerró sin entregarse hace una semana o más tampoco: queda solo en la pestaña
 * «Sin entregar» de `/tareas` (`sigueEnPanelSemanal`). Y «Por
 * vencer» es la misma acción que «Pendiente» con más apuro, no un estado
 * aparte: en un panel tan chico, tres etiquetas se leen de un vistazo y seis
 * no.
 */
const ESTADOS_SEMANALES = new Set<ActividadEstado>([
  "Pendiente",
  "Por vencer",
  "Programado",
  "Sin entregar",
]);

/** «Por vencer» se muestra como «Pendiente»: mismo color, misma palabra. */
const estadoDelPanel = (estado: ActividadEstado): EstadoPanel =>
  estado === "Por vencer" || estado === "Pendiente" ? "Pendiente" : (estado as EstadoPanel);

/**
 * Un color por estado, compartido por el cuadro de fecha y la etiqueta de la
 * esquina: gris lo que todavía no abrió, azul lo que está en plazo y rojo lo
 * que se pasó sin entregar.
 */
const TONO_ESTADO: Record<EstadoPanel, { fecha: string; etiqueta: string }> = {
  Pendiente: {
    fecha: "bg-primary-container text-primary",
    etiqueta: "bg-primary-container text-primary",
  },
  Programado: {
    fecha: "bg-surface-container text-on-surface-variant",
    etiqueta: "bg-surface-container text-on-surface-variant",
  },
  "Sin entregar": {
    fecha: "bg-error-container text-on-error-container",
    etiqueta: "bg-error-container text-on-error-container",
  },
};

/**
 * Lleva a la página del curso ya parada en esta tarea: el `item` es el ítem
 * del plan, y el temario lo abre seleccionado.
 */
const destino = (a: Actividad) =>
  a.ruta;

/**
 * Panel de actividades de la semana, a la derecha de la grilla de cursos.
 *
 * Cada actividad es una tarjeta propia dentro del panel: a la izquierda el
 * cuadro con el día y el mes, y a la derecha el título, el curso y la hora de
 * cierre. Crece hacia abajo conforme entran actividades, sin barra propia.
 */
export default function ActividadesSemanales({
  className = "",
}: {
  className?: string;
}) {
  const { actividades, cargando, refrescando } = useActividades();
  /* Una tarea nueva o una nota puesta relee esta lista. El gris se queda
     dentro del panel: el título «Actividades semanales» y el enlace «Ver más»
     no se mueven, y con una respuesta rápida no llega a verse. */
  const releyendo = useRefrescoVisible(refrescando);
  const actividadesSemanales = actividades.filter(
    (a) => ESTADOS_SEMANALES.has(a.estado) && sigueEnPanelSemanal(a),
  );

  return (
    <section
      className={`flex flex-col rounded-[20px] border border-outline-variant bg-surface-container-low p-5 dark:bg-background ${className}`}
    >
      {/* Cabecera */}
      <div className="flex items-center gap-2">
        <CalendarDays
          size={18}
          strokeWidth={2}
          className="shrink-0 text-primary"
        />
        <h2 className="flex-1 truncate text-[15px] font-bold leading-5 text-on-surface">
          Actividades semanales
        </h2>
        <Link
          to="/tareas"
          className="shrink-0 rounded-[10px] text-[13px] font-semibold text-primary outline-none transition-colors hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-primary"
        >
          Ver más
        </Link>
      </div>

      {/* Actividades. Mientras llegan, el panel ya tiene su alto: si arrancara
          vacío, la columna de la derecha crecería de golpe al cargar y
          empujaría lo que hubiera debajo. */}
      <div className="mt-4 flex min-h-0 flex-1 flex-col">
        {(cargando && actividadesSemanales.length === 0) || releyendo ? (
          <FilasActividadesEsqueleto />
        ) : actividadesSemanales.length === 0 ? (
          <EstadoVacio
            titulo="No hay actividades esta semana"
            descripcion="Tus próximas tareas y evaluaciones aparecerán acá."
            compacto
          />
        ) : (
          <div className="flex flex-col gap-2.5">
            {actividadesSemanales.map((actividad) => (
              <TarjetaActividad key={actividad.id} actividad={actividad} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function TarjetaActividad({ actividad }: { actividad: Actividad }) {
  const { tipo, titulo, curso, vence } = actividad;
  const estado = estadoDelPanel(actividad.estado);
  const { dia, mes, hora } = partirVencimiento(vence);
  const tono = TONO_ESTADO[estado];

  return (
    <Link
      to={destino(actividad)}
      className="group flex items-center gap-3 rounded-[14px] bg-surface p-3 shadow-[0_1px_2px_rgba(15,23,42,0.05),0_2px_6px_-2px_rgba(15,23,42,0.08)] outline-none transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_-5px_rgba(15,23,42,0.16),0_3px_8px_-3px_rgba(15,23,42,0.12)] focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transform-none dark:bg-surface-container-lowest dark:shadow-none"
    >
      {/* Fecha */}
      <span
        className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg ${tono.fecha}`}
      >
        <span className="text-base font-bold leading-5">{dia}</span>
        <span className="text-[9px] font-bold uppercase leading-3 tracking-wide">
          {mes}
        </span>
      </span>

      {/* Detalle */}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* El título cede el ancho: la etiqueta de estado no se recorta. */}
        <span className="flex items-start justify-between gap-2">
          <span className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-[18px] text-on-surface transition-colors group-hover:text-primary">
            {titulo}
          </span>
          <span
            className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold leading-4 ${tono.etiqueta}`}
          >
            {estado}
          </span>
        </span>

        <span className="truncate text-[11px] font-medium leading-4 text-on-surface-variant">
          {curso}
        </span>
        <span className="truncate text-[11px] font-normal leading-4 text-on-surface-variant">
          {tipo} · {hora}
        </span>
      </span>
    </Link>
  );
}
