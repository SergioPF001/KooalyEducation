/**
 * El plan de un curso visto como recorrido.
 *
 * Funciones puras sobre el plan que arma `datos/curso.ts`: qué piezas hay, en
 * qué orden se cursan y a cuál se entra primero. No leen la red ni la URL;
 * quien las llama pone lo que sabe.
 */
import { rutaItem, type TipoItem } from "../../../data/cursos";
import type {
  ItemPlan,
  Leccion,
  Modulo,
} from "../../../data/curso-detalle";

/** Una pieza del curso: el tramo de URL que la abre y su identificador. */
export type Pieza = { tipo: TipoItem; id: string };

/** Las piezas del plan, sin los módulos: todo lo que se abre por su cuenta. */
export type PiezaPlan = Exclude<ItemPlan, { tipo: "modulo" }>;

/** Lecciones y piezas en fila, en el orden en que se cursan. */
export function recorridoDe(plan: ItemPlan[]): Pieza[] {
  return plan.flatMap<Pieza>((item) => {
    switch (item.tipo) {
      case "modulo":
        return item.modulo.lecciones.map((l) => ({ tipo: "leccion", id: l.id }));
      case "evaluacion":
        return [{ tipo: "evaluacion", id: item.evaluacion.id }];
      case "entrega":
        return [{ tipo: "tarea", id: item.entrega.id }];
      case "anuncio":
        return [{ tipo: "anuncio", id: item.anuncio.id }];
    }
  });
}

export function leccionesDe(plan: ItemPlan[]): Leccion[] {
  return plan.flatMap((i) => (i.tipo === "modulo" ? i.modulo.lecciones : []));
}

/**
 * Por dónde entra quien abre el curso: la lección donde quedó, o la primera; y
 * si el curso no tiene lecciones, lo primero que haya.
 */
export function piezaInicial(plan: ItemPlan[]): Pieza | null {
  const lecciones = leccionesDe(plan);
  const leccion = lecciones.find((l) => l.estado === "actual") ?? lecciones[0];
  if (leccion) return { tipo: "leccion", id: leccion.id };
  return recorridoDe(plan)[0] ?? null;
}

export const rutaDePieza = (asignacionId: string, pieza: Pieza) =>
  rutaItem(asignacionId, pieza.tipo, pieza.id);

type GrupoBimestre = {
  clave: string;
  rotulo: string;
  modulo: Modulo | null;
  piezas: PiezaPlan[];
};

/**
 * El contenido agrupado por bimestre. Esta es la única fuente de verdad para
 * el temario completo y sus filtros, así los separadores siempre delimitan
 * bimestres y nunca piezas individuales.
 */
/** `periodo` es el rótulo de cada grupo: «Bimestre», «Trimestre»… */
export function agruparPorBimestre(plan: ItemPlan[], periodo = "Bimestre") {
  const modulos = plan.flatMap((i) => (i.tipo === "modulo" ? [i.modulo] : []));
  const piezas = plan.filter((i): i is PiezaPlan => i.tipo !== "modulo");
  const conocidos = new Set(modulos.map((m) => m.id));

  const grupos: GrupoBimestre[] = modulos.map((m) => ({
    clave: m.id,
    rotulo: `${periodo} ${m.numero}`,
    modulo: m,
    piezas: piezas.filter((p) => p.unidadId === m.id),
  }));

  const sueltas = piezas.filter((p) => !p.unidadId || !conocidos.has(p.unidadId));
  if (sueltas.length > 0) {
    grupos.push({
      clave: "sueltas",
      rotulo: "Otros",
      modulo: null,
      piezas: sueltas,
    });
  }
  return grupos;
}
