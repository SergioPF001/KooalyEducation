import { useRotuloPeriodo } from "@kooaly/api"
import { Fragment, useMemo, type ReactNode } from "react";
import type { CursoDetalle } from "../../data/curso-detalle";
import { rutaItem } from "../../data/cursos";
import { TemarioEsqueleto } from "../esqueletos/Curso";
import { SIN_PIEZAS, TIPO_DE_FILTRO, type Filtro } from "./filtros";
import {
  RotuloModulo,
  SeparadorBloque,
  TarjetaAnuncio,
  TarjetaEntrega,
  TarjetaEvaluacion,
  TarjetaModulo,
} from "./TarjetasTemario";
import {
  agruparPorBimestre,
  type Pieza,
  type PiezaPlan,
} from "../../pages/classes/curso/plan";

/**
 * El temario: los módulos con sus lecciones, y las tareas, evaluaciones y
 * avisos que los acompañan.
 *
 * Solo pinta el esquema. Ninguna tarjeta pide nada al abrirse: cada una es un
 * enlace, y lo que hay detrás se carga cuando la página de esa pieza se abre.
 */
export default function Temario({
  curso,
  filtro,
  activa,
  cargando,
  releyendo = false,
  abiertos,
  onAlternar,
}: {
  curso: CursoDetalle;
  filtro: Filtro;
  /** La pieza que se está leyendo, según la URL. */
  activa: Pieza | null;
  cargando: boolean;
  /**
   * El temario se está releyendo porque el docente publicó o movió algo.
   *
   * Va aparte de `cargando` a propósito: `cargando` es «todavía no hay plan»
   * y pinta el gris solo con la lista vacía; esto es «el plan que hay ya no
   * es el vigente», y ahí el gris tiene que salir aunque haya contenido.
   */
  releyendo?: boolean;
  abiertos: Record<string, boolean>;
  onAlternar: (moduloId: string) => void;
}) {
  const rotuloPeriodo = useRotuloPeriodo().singular;
  const grupos = useMemo(
    () => agruparPorBimestre(curso.plan, rotuloPeriodo),
    [curso.plan, rotuloPeriodo],
  );

  if ((cargando && curso.plan.length === 0) || releyendo)
    return <TemarioEsqueleto />;

  const ruta = (tipo: Pieza["tipo"], id: string) => rutaItem(curso.id, tipo, id);
  const esActiva = (tipo: Pieza["tipo"], id: string) =>
    activa?.tipo === tipo && activa.id === id;

  const pieza = (item: PiezaPlan): ReactNode => {
    switch (item.tipo) {
      case "evaluacion":
        return (
          <TarjetaEvaluacion
            key={item.evaluacion.id}
            evaluacion={item.evaluacion}
            activa={esActiva("evaluacion", item.evaluacion.id)}
            to={ruta("evaluacion", item.evaluacion.id)}
          />
        );
      case "entrega":
        return (
          <TarjetaEntrega
            key={item.entrega.id}
            entrega={item.entrega}
            activa={esActiva("tarea", item.entrega.id)}
            to={ruta("tarea", item.entrega.id)}
          />
        );
      case "anuncio":
        return (
          <TarjetaAnuncio
            key={item.anuncio.id}
            anuncio={item.anuncio}
            activa={esActiva("anuncio", item.anuncio.id)}
            to={ruta("anuncio", item.anuncio.id)}
          />
        );
    }
  };

  let cuerpo: ReactNode;
  if (filtro === "Contenido") {
    cuerpo = grupos.map((grupo, indice) => (
      <Fragment key={grupo.clave}>
        {grupo.modulo ? (
          <TarjetaModulo
            modulo={grupo.modulo}
            abierto={!!abiertos[grupo.modulo.id]}
            onAlternar={() => onAlternar(grupo.modulo!.id)}
            leccionActivaId={
              activa?.tipo === "leccion" ? activa.id : undefined
            }
            rutaLeccion={(id) => ruta("leccion", id)}
          />
        ) : (
          <RotuloModulo rotulo={grupo.rotulo} />
        )}
        {grupo.piezas.filter((p) => p.tipo !== "anuncio").map(pieza)}
        {indice < grupos.length - 1 && <SeparadorBloque />}
      </Fragment>
    ));
  } else {
    const tipo = TIPO_DE_FILTRO[filtro];
    const conPiezas = grupos
      .map((g) => ({ ...g, piezas: g.piezas.filter((p) => p.tipo === tipo) }))
      .filter((g) => g.piezas.length > 0);

    /* Con el filtro puesto no hay módulos que abrir: cada grupo se rotula con
       el bimestre al que pertenece. */
    cuerpo =
      conPiezas.length === 0 ? (
        <p className="px-1 py-2 text-[13px] leading-5 text-on-surface-variant">
          {SIN_PIEZAS[filtro]}
        </p>
      ) : (
        conPiezas.map((g, indice) => (
          <Fragment key={g.clave}>
            <RotuloModulo rotulo={g.rotulo} />
            {g.piezas.map(pieza)}
            {indice < conPiezas.length - 1 && <SeparadorBloque />}
          </Fragment>
        ))
      );
  }

  return <>{cuerpo}</>;
}
