import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import {
  partirVencimiento,
  type Actividad,
  type ActividadEstado,
} from "../../data/actividades";
import { rutaActividadEnCurso } from "../../data/cursos";
import { useActividadesDocente } from "../../datos";
import { FilasActividadesEsqueleto } from "../esqueletos/Cursos";
import { EstadoVacio, useRefrescoVisible } from "@kooaly/api";

/** El cuadro de fecha conserva la señal visual de cada momento del curso. */
const TONO_FECHA: Record<ActividadEstado, string> = {
  "Por vencer": "bg-warning-container text-on-warning-container",
  Pendiente: "bg-primary-container text-primary",
  Programado: "bg-surface-container text-on-surface-variant",
  "Por calificar": "bg-error-container text-on-error-container",
  Borrador: "bg-surface-container text-on-surface-variant",
  Calificado: "bg-success-container text-on-success-container",
};

/**
 * El único tag del resumen semanal es una llamada a la acción: hay entregas o
 * evaluaciones que el docente debe revisar. Los demás estados son contexto de
 * la actividad, no una acción, y recargaban visualmente cada fila.
 */
const requiereCalificacion = (actividad: Actividad) =>
  actividad.estado === "Por calificar" &&
  (actividad.tipo === "Tarea calificada" || actividad.tipo === "Evaluación");

/**
 * Lleva al temario del curso ya parado en esta actividad: abre su lector, y
 * desde ahí se corrige. Sin el `?actividad=` el temario abría su primera
 * pieza y el docente tenía que volver a buscar la tarea a mano.
 */
const destino = (a: Actividad) => rutaActividadEnCurso(a.cursoId, a.id);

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
  const {
    actividades: actividadesSemanales,
    cargando,
    refrescando,
  } = useActividadesDocente();
  /* Una tarea nueva o una nota puesta relee esta lista. El gris se queda
     dentro del panel: el título «Actividades semanales» y el enlace «Ver más»
     no se mueven, y con una respuesta rápida no llega a verse. */
  const releyendo = useRefrescoVisible(refrescando);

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
            descripcion="Las próximas entregas y evaluaciones aparecerán acá."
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
  const { tipo, titulo, curso, vence, estado } = actividad;
  const { dia, mes, hora } = partirVencimiento(vence);
  const tonoFecha = TONO_FECHA[estado];
  const muestraTag = requiereCalificacion(actividad);

  return (
    <Link
      to={destino(actividad)}
      className="group flex items-center gap-3 rounded-[14px] bg-surface p-3 shadow-[0_1px_2px_rgba(15,23,42,0.05),0_2px_6px_-2px_rgba(15,23,42,0.08)] outline-none transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_-5px_rgba(15,23,42,0.16),0_3px_8px_-3px_rgba(15,23,42,0.12)] focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transform-none dark:bg-surface-container-lowest dark:shadow-none"
    >
      {/* Fecha */}
      <span
        className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg ${tonoFecha}`}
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
          {muestraTag && (
            <span className="shrink-0 rounded-md bg-error-container px-2 py-0.5 text-[10px] font-bold leading-4 text-on-error-container">
              Por calificar
            </span>
          )}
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
