import { useEffect, useMemo, useRef } from "react";
import { useParams } from "react-router-dom";
import { Headphones, Sparkles } from "lucide-react";
import { api, EstadoCarga, EstadoVacio } from "@kooaly/api";
import { Bloque } from "../../../components/curso/BloquesContenido";
import {
  LectorEsqueleto,
  LeccionEsqueleto,
} from "../../../components/esqueletos/Curso";
import { useLeccion } from "../../../datos/curso";
import { useContextoCurso } from "./ContextoCurso";
import { leccionesDe } from "./plan";
import PiezaNoDisponible from "./PiezaNoDisponible";

/**
 * Una lección, en `/clases/:asignacionId/leccion/:leccionId`.
 *
 * El envoltorio existe para remontar el lector en cada lección: sin la clave,
 * al pasar de una a otra se vería el cuerpo de la anterior hasta que llegue el
 * de la nueva.
 */
export default function VisorLeccion() {
  const { leccionId = "" } = useParams();
  return <Leccion key={leccionId} leccionId={leccionId} />;
}

function Leccion({ leccionId }: { leccionId: string }) {
  const { curso, asignacionId, cargandoEsquema, recargarTemario } =
    useContextoCurso();

  const leccion = useMemo(
    () => leccionesDe(curso.plan).find((l) => l.id === leccionId),
    [curso.plan, leccionId],
  );

  /* El cuerpo se pide solo cuando la lección existe en el esquema: un
     identificador que no es de este curso no dispara ninguna petición. */
  const cuerpo = useLeccion(leccion?.id ?? null, asignacionId);

  /* Entrar en un material que ya cargó correctamente equivale a leerlo. La
     marca queda en el servidor por alumno, por lo que el anillo conserva el
     avance al cambiar de curso, abrir otra sesión o volver más tarde. La ref
     impide una doble petición del efecto en desarrollo. */
  const marcado = useRef(false);
  useEffect(() => {
    if (
      !leccion ||
      leccion.estado === "completada" ||
      cuerpo.cargando ||
      cuerpo.error ||
      cuerpo.contenido.length === 0 ||
      marcado.current
    ) {
      return;
    }

    marcado.current = true;
    void api.marcarLeccion(leccion.id, "completada").then(recargarTemario, () => {
      /* Si falló por una interrupción transitoria, permitir un nuevo intento
         cuando el alumno vuelva a abrir el material. */
      marcado.current = false;
    });
  }, [leccion, cuerpo.cargando, cuerpo.error, cuerpo.contenido.length, recargarTemario]);

  if (!leccion) {
    return cargandoEsquema ? (
      <LectorEsqueleto />
    ) : (
      <PiezaNoDisponible asignacionId={asignacionId} que="la lección" />
    );
  }

  return (
    <article className="flex flex-col p-4">
      <div className="pb-2">
        <span className="inline-flex rounded-full bg-surface-container px-3 py-1 text-[10px] font-bold uppercase leading-3 tracking-[1px] text-on-surface-variant">
          {leccion.unidad}
        </span>
      </div>

      <h2 className="text-xl font-extrabold leading-8 text-on-surface">
        {leccion.titulo}
      </h2>

      <div className="flex flex-wrap items-center gap-2 pt-[4.7px]">
        <BotonAccion icono={Headphones}>Escuchar</BotonAccion>
        <BotonAccion icono={Sparkles}>Resumir</BotonAccion>
      </div>

      <div className="flex flex-col gap-[15px] pt-[15px]">
        {cuerpo.error && cuerpo.contenido.length === 0 ? (
          <EstadoCarga
            cargando={false}
            error={cuerpo.error}
            recargar={cuerpo.recargar}
            que="la lección"
          />
        ) : cuerpo.cargando && cuerpo.contenido.length === 0 ? (
          <LeccionEsqueleto />
        ) : cuerpo.contenido.length === 0 ? (
          <EstadoVacio
            titulo="Este material todavía no tiene contenido"
            descripcion="Puede que el docente aún esté preparando el material. Volvé a cargar para comprobar si ya está disponible."
            accion="Volver a cargar"
            onAccion={cuerpo.recargar}
          />
        ) : (
          /* La posición sirve de clave: el cuerpo se pinta entero de una vez y
             no se reordena, así que no hay nada que React tenga que seguir. */
          cuerpo.contenido.map((bloque, i) => <Bloque key={i} bloque={bloque} />)
        )}
      </div>
    </article>
  );
}

function BotonAccion({
  icono: Icono,
  children,
}: {
  icono: typeof Headphones;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="flex h-8 items-center justify-center gap-1.5 rounded-[7px] border border-outline-variant bg-surface px-3 shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Icono
        size={16}
        strokeWidth={1.33}
        className="shrink-0 text-on-surface-variant"
      />
      <span className="text-xs font-medium leading-4 text-on-surface">
        {children}
      </span>
    </button>
  );
}
