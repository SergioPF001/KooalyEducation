/**
 * El temario de un curso: leerlo y editarlo.
 *
 * Lo usan el portal del docente y el panel del colegio, que editan lo mismo:
 * arma el plan con lo que hay en la base y devuelve las acciones que lo
 * modifican. Administración no necesita endpoints propios —el backend ya
 * exceptúa al admin del control de «soy el docente de esa asignación»—, así
 * que las dos pantallas hablan con la misma API por el mismo camino.
 *
 * Dos cosas que conviene tener presentes:
 *
 *  · Un «bimestre» de la pantalla es una **unidad** del temario. El colegio
 *    organiza el año en cuatro bimestres, pero el material se ordena por
 *    unidades y un bimestre puede llevar varias; el rótulo se mantiene porque
 *    es el que usa el colegio, y la unidad es lo que se guarda.
 *
 *  · Los archivos suben en cuanto se eligen y lo que viaja después es su
 *    identificador. Así, guardar una clase con tres separatas es instantáneo
 *    aunque pesen treinta megas.
 */
import { useCallback, useMemo } from "react";
import { api } from "../endpoints";
import { formatoPeso } from "../archivos";
import { textoDeConsigna } from "../consigna";
import { useConsulta } from "../consulta";
import { useSalaAsignacion } from "../tiempo-real";
import type {
  Actividad as ActividadApi,
  ActividadDeTablero,
  AnuncioCurso,
  BloqueLeccion,
  DefinicionCuestionario,
  TemarioUnidad,
  TipoBloque,
} from "../tipos";
import { claveDeBloque, type BloqueEditable } from "./tipos";

/**
 * Un bloque del cuerpo de una lección, tal como lo edita el docente.
 *
 * `clave` es solo para React: identifica la fila mientras se la mueve por la
 * lista. No viaja al servidor —el orden lo da la posición— y por eso no es el
 * `id` del bloque guardado, que cambia en cada guardado.
 */

export type TipoContenido = "clase" | "pdf" | "video" | "enlace";

/**
 * Una clase del temario.
 *
 * No lleva el cuerpo: son tantas peticiones como lecciones tenga el curso para
 * leer una. Lo trae `useContenidoDe` al abrirla.
 */
export interface ContenidoMaterial {
  id: string;
  titulo: string;
  tipo: TipoContenido;
  publicado: boolean;
}

export interface ActividadMaterial {
  id: string;
  /** Bimestre al que pertenece; nulo si cuelga del curso entero. */
  unidadId: string | null;
  titulo: string;
  resumen: string;
  tipo: "calificada" | "no-calificada" | "evaluacion";
  publicado: boolean;
  desde: string;
  hasta: string;
  /** Valores sin formato, aptos para un `datetime-local`. */
  desdeValor: string;
  hastaValor: string;
  puntajeMaximo: number;
  entregados: number;
  total: number;
  grupal: boolean;
  grupos?: import('../tipos').GrupoTarea[];
  intentos: number;
  entregables: string[];
  archivos: {
    archivoId: string;
    nombre: string;
    peso: string;
  }[];
}

/** Un aviso del curso, en la forma que pinta la pantalla. */
export interface AnuncioMaterial {
  id: string;
  unidadId: string | null;
  titulo: string;
  fecha: string;
  cuerpo: BloqueEditable[];
  mensaje?: string;
  archivos?: import("./tipos").ArchivoAdjunto[];
  leido: boolean;
  /** En borrador los alumnos todavía no lo ven. */
  visible: boolean;
}

/** Una unidad del temario con lo que cuelga de ella. */
export interface UnidadMaterial {
  id: string;
  numero: number;
  titulo: string;
  publicado: boolean;
  contenidos: ContenidoMaterial[];
  actividades: ActividadMaterial[];
}

export function useMaterialCurso(asignacionId: string | undefined) {
  const temario = useConsulta(
    (senal) =>
      asignacionId
        ? api.temario(asignacionId, senal)
        : Promise.resolve([] as TemarioUnidad[]),
    [asignacionId],
    { temas: ["contenido"] },
  );

  const actividades = useConsulta(
    (senal) =>
      asignacionId
        ? api.actividadesDeAsignacion(asignacionId, senal)
        : Promise.resolve([] as ActividadApi[]),
    [asignacionId],
    { temas: ["actividades", "entregas", "calificacion"] },
  );

  /* Este tablero trae los conteos reales de la nómina y de las entregas. La
     lista simple de actividades no los incluye. */
  const tablero = useConsulta(
    (senal) =>
      asignacionId
        ? api.tableroDeAsignacion(asignacionId, senal)
        : Promise.resolve([] as ActividadDeTablero[]),
    [asignacionId],
    { temas: ["actividades", "entregas", "calificacion"] },
  );

  const avisos = useConsulta(
    (senal) =>
      asignacionId
        ? api.anunciosDeCurso(asignacionId, senal)
        : Promise.resolve([] as AnuncioCurso[]),
    [asignacionId],
    { temas: ["contenido"] },
  );

  const plan: UnidadMaterial[] = useMemo(
    () => armar(temario.datos ?? [], actividades.datos ?? [], tablero.datos ?? []),
    [temario.datos, actividades.datos, tablero.datos],
  );

  /* Los avisos no cuelgan de una unidad: son del curso entero, y por eso van
     en su propia lista en vez de repartidos por el plan. */
  const anuncios: AnuncioMaterial[] = useMemo(
    () => (avisos.datos ?? []).map(aAnuncio),
    [avisos.datos],
  );

  const recargar = useCallback(() => {
    temario.recargar();
    actividades.recargar();
    tablero.recargar();
    avisos.recargar();
  }, [temario, actividades, tablero, avisos]);

  /* Cualquier cambio de material, actividad o anuncio de esta asignación
     —lo haga este docente en otra pestaña o alguien más con acceso— refresca
     las tres listas solo. Sin esto, "Guardar cambios" solo se ve a sí mismo
     hasta que alguien recargue la página a mano. */
  useSalaAsignacion(asignacionId, useCallback(() => recargar(), [recargar]));

  // ── Acciones ─────────────────────────────────────────────

  const crearUnidad = useCallback(
    async (titulo: string) => {
      if (!asignacionId) return;
      await api.crearUnidad({ asignacionId, titulo });
      recargar();
    },
    [asignacionId, recargar],
  );

  const renombrarUnidad = useCallback(
    async (unidadId: string, titulo: string) => {
      await api.renombrarUnidad(unidadId, titulo);
      recargar();
    },
    [recargar],
  );

  const eliminarUnidad = useCallback(
    async (unidadId: string) => {
      await api.eliminarUnidad(unidadId);
      recargar();
    },
    [recargar],
  );

  /**
   * Guarda una clase: la lección y su cuerpo, en el orden en que se compuso.
   *
   * El cuerpo viaja entero en una sola llamada. Antes iba bloque por bloque
   * —borrar los viejos, crear los nuevos—, así que una lección de seis piezas
   * eran siete peticiones, el alumno podía verla a medio guardar y un fallo a
   * mitad la dejaba incompleta.
   */
  const guardarContenido = useCallback(
    async (
      unidadId: string,
      contenido: { id?: string; titulo: string; bloques: BloqueEditable[] },
    ) => {
      const leccionId = contenido.id
        ? (await api.editarLeccion(contenido.id, { titulo: contenido.titulo }))
            .id
        : (await api.crearLeccion({ unidadId, titulo: contenido.titulo })).id;

      await api.guardarCuerpoLeccion(leccionId, contenido.bloques.map(aEnvio));

      recargar();
      return leccionId;
    },
    [recargar],
  );

  const publicarContenido = useCallback(
    async (leccionId: string, publicada: boolean) => {
      await api.publicarLeccion(leccionId, publicada);
      recargar();
    },
    [recargar],
  );

  const eliminarContenido = useCallback(
    async (leccionId: string) => {
      await api.eliminarLeccion(leccionId);
      recargar();
    },
    [recargar],
  );

  /**
   * Crea la actividad y, si es una evaluación, guarda su cuestionario.
   *
   * Las dos cosas van juntas porque una evaluación sin preguntas no se puede
   * rendir: el alumno abriría un examen vacío. Devuelve el identificador para
   * que la pantalla pueda abrir lo que acaba de crear.
   */
  const crearActividad = useCallback(
    async (
      unidadId: string,
      datos: {
        titulo: string;
        tipo: "calificada" | "no-calificada" | "evaluacion";
        resumen?: string;
        desde?: string;
        hasta?: string;
        puntajeMaximo?: number;
        grupal?: boolean;
        grupos?: import('../tipos').GrupoTarea[];
        intentos?: number;
        entregables?: string[];
        archivos?: { archivoId: string; nombre: string; peso: string }[];
        cuestionario?: DefinicionCuestionario;
      },
    ) => {
      if (!asignacionId) return;
      const creada = await api.crearActividad({
        asignacionId,
        unidadId,
        tipo:
          datos.tipo === "evaluacion"
            ? "evaluacion"
            : datos.tipo === "calificada"
              ? "tarea_calificada"
              : "tarea_libre",
        titulo: datos.titulo,
        consigna: consignaDeActividad(datos.resumen, datos),
        ...(datos.puntajeMaximo !== undefined
          ? { puntajeMax: datos.puntajeMaximo }
          : {}),
        ...(datos.desde ? { abreEn: datos.desde } : {}),
        ...(datos.hasta ? { cierraEn: datos.hasta } : {}),
      });

      if (datos.cuestionario?.preguntas.length) {
        await api.guardarCuestionario(creada.id, datos.cuestionario);
      }

      recargar();
      return creada.id;
    },
    [asignacionId, recargar],
  );

  /**
   * Cambia una actividad ya creada.
   *
   * Existe desde que el servidor admite editarlas: antes «Guardar cambios»
   * cerraba el editor sin mandar nada, así que corregir el enunciado de una
   * tarea publicada no hacía absolutamente nada.
   */
  const editarActividad = useCallback(
    async (
      actividadId: string,
      cambios: {
        titulo?: string;
        resumen?: string;
        desde?: string | null;
        hasta?: string | null;
        puntajeMaximo?: number;
        grupal?: boolean;
        grupos?: import('../tipos').GrupoTarea[];
        intentos?: number;
        entregables?: string[];
        archivos?: { archivoId: string; nombre: string; peso: string }[];
      },
    ) => {
      await api.editarActividad(actividadId, {
        ...(cambios.titulo !== undefined ? { titulo: cambios.titulo } : {}),
        ...(cambios.resumen !== undefined ||
        cambios.grupal !== undefined ||
        cambios.grupos !== undefined ||
        cambios.intentos !== undefined ||
        cambios.entregables !== undefined ||
        cambios.archivos !== undefined
          ? {
              consigna: consignaDeActividad(cambios.resumen, cambios),
            }
          : {}),
        ...(cambios.puntajeMaximo !== undefined
          ? { puntajeMax: cambios.puntajeMaximo }
          : {}),
        ...(cambios.desde !== undefined ? { abreEn: cambios.desde } : {}),
        ...(cambios.hasta !== undefined ? { cierraEn: cambios.hasta } : {}),
      });
      recargar();
    },
    [recargar],
  );

  /** Reemplaza las preguntas de una evaluación ya creada. */
  const guardarCuestionario = useCallback(
    async (actividadId: string, cuestionario: DefinicionCuestionario) => {
      await api.guardarCuestionario(actividadId, cuestionario);
      recargar();
    },
    [recargar],
  );

  const publicarActividad = useCallback(
    async (actividadId: string, publicada: boolean) => {
      await api.publicarActividad(actividadId, publicada);
      recargar();
    },
    [recargar],
  );

  const eliminarActividad = useCallback(
    async (actividadId: string) => {
      await api.eliminarActividad(actividadId);
      recargar();
    },
    [recargar],
  );

  const guardarAnuncio = useCallback(
    async (datos: {
      id?: string;
      unidadId: string;
      titulo: string;
      cuerpo: BloqueEditable[];
      mensaje?: string;
      archivos?: import("./tipos").ArchivoAdjunto[];
    }) => {
      /* El formulario entrega el texto y los adjuntos por separado. Se arma
       * aquí —junto a la llamada HTTP— para que crear y editar recorran el
       * mismo camino y nunca manden un cuerpo vacío por una transición visual. */
      const bloques = datos.mensaje !== undefined || datos.archivos !== undefined
        ? [
            ...(datos.mensaje ?? "").split("\n").map(texto => ({
              clave: claveDeBloque(), tipo: "texto" as const, texto,
            })),
            ...(datos.archivos ?? []).flatMap(archivo => archivo.archivoId ? [{
              clave: archivo.id,
              tipo: esImagenNombre(archivo.nombre) ? ("imagen" as const) : ("archivo" as const),
              archivoId: archivo.archivoId,
              nombre: archivo.nombre,
              peso: archivo.peso,
            }] : []),
          ]
        : datos.cuerpo;
      const cuerpo = bloques.filter(bloque => {
        if (bloque.tipo === "texto") return bloque.texto.trim().length > 0;
        return "url" in bloque ? bloque.url.trim().length > 0 : Boolean(bloque.archivoId);
      }).map(aBloqueDeAnuncio);

      const guardado = datos.id
        ? await api.editarAnuncio(datos.id, { unidadId: datos.unidadId, titulo: datos.titulo, cuerpo })
        : asignacionId
          ? await api.crearAnuncio({ asignacionId, unidadId: datos.unidadId, titulo: datos.titulo, cuerpo })
          : null;

      recargar();
      return guardado?.id;
    },
    [asignacionId, recargar],
  );

  const publicarAnuncio = useCallback(
    async (anuncioId: string, visible: boolean) => {
      await api.publicarAnuncio(anuncioId, visible);
      recargar();
    },
    [recargar],
  );

  const eliminarAnuncio = useCallback(
    async (anuncioId: string) => {
      await api.eliminarAnuncio(anuncioId);
      recargar();
    },
    [recargar],
  );

  const marcarAnuncioLeido = useCallback(
    async (anuncioId: string) => {
      await api.marcarAnuncioLeido(anuncioId);
      recargar();
    },
    [recargar],
  );

  return {
    plan,
    anuncios,
    cargando:
      temario.cargando || actividades.cargando || tablero.cargando || avisos.cargando,
    /* Lo que se está releyendo en segundo plano, casi siempre porque alguien
       cambió algo del curso desde otro portal. Separado de `cargando` para
       que la pantalla pinte el gris solo donde de verdad cambió algo. */
    refrescando:
      temario.refrescando ||
      actividades.refrescando ||
      tablero.refrescando ||
      avisos.refrescando,
    error: temario.error ?? actividades.error ?? tablero.error ?? avisos.error,
    recargar,
    crearUnidad,
    renombrarUnidad,
    eliminarUnidad,
    guardarContenido,
    publicarContenido,
    eliminarContenido,
    crearActividad,
    editarActividad,
    guardarCuestionario,
    publicarActividad,
    eliminarActividad,
    guardarAnuncio,
    publicarAnuncio,
    eliminarAnuncio,
    marcarAnuncioLeido,
  };
}

/**
 * El cuerpo de una lección, en el orden en que se lee.
 *
 * Se devuelve como la secuencia que es. Antes se aplanaba —todos los textos
 * juntos en un campo, el primer enlace, los archivos aparte—, así que abrir y
 * guardar una lección con un PDF entre dos párrafos la reordenaba sola.
 */
export function useContenidoDe(
  leccionId: string | null,
  asignacionId: string | undefined,
) {
  const consulta = useConsulta(
    (senal) =>
      leccionId
        ? api.bloquesDeLeccion(leccionId, senal)
        : Promise.resolve([] as BloqueLeccion[]),
    [leccionId],
    { temas: ["contenido"] },
  );

  /* Si esta misma lección se guarda desde otra pestaña mientras está abierta
     acá, el cuerpo se refresca solo: `recargar()` de la lista no llega hasta
     acá porque es una consulta aparte. */
  useSalaAsignacion(
    asignacionId,
    useCallback(
      (cambio) => {
        if (cambio.leccionId === leccionId) consulta.recargar();
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [leccionId, consulta.recargar],
    ),
  );

  const bloques: BloqueEditable[] = useMemo(
    () => (consulta.datos ?? []).map(aEditable),
    [consulta.datos],
  );

  return { ...consulta, bloques };
}

/**
 * El cuestionario de una evaluación, para editarlo.
 *
 * Solo se pide cuando hace falta: el temario trae las actividades, pero las
 * preguntas de un examen son suyas y se leen al abrirlo.
 */
export function useCuestionarioDe(
  actividadId: string | null,
  asignacionId?: string,
) {
  const consulta = useConsulta(
    (senal) =>
      actividadId
        ? api.cuestionarioDocente(actividadId, senal)
        : Promise.resolve(null),
    [actividadId],
    { temas: ["actividades"] },
  );

  /* El cuestionario es una consulta distinta de la lista de actividades. Un
     evento de guardado debe refrescar también esta copia; de lo contrario la
     base queda correcta, pero al cerrar y volver a editar se reutilizan las
     preguntas, intentos y tiempo que estaban cargados antes de guardar. */
  useSalaAsignacion(
    asignacionId,
    useCallback(
      (cambio) => {
        if (cambio.actividadId === actividadId) consulta.recargar();
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [actividadId, consulta.recargar],
    ),
  );

  return { ...consulta, cuestionario: consulta.datos };
}

/** Un bloque del servidor, en la forma que edita la pantalla. */
function aEditable(bloque: BloqueLeccion): BloqueEditable {
  const texto = (campo: string): string => {
    const valor = bloque.contenido[campo];
    return typeof valor === "string" ? valor : "";
  };

  const clave = bloque.id;

  if (bloque.tipo === "archivo" || bloque.tipo === "imagen") {
    return {
      clave,
      tipo: bloque.tipo,
      archivoId: bloque.archivo?.id ?? "",
      nombre: bloque.archivo?.nombre ?? "",
      peso: formatoPeso(bloque.archivo?.bytes ?? 0),
      ...(texto("pie") ? { pie: texto("pie") } : {}),
    };
  }

  if (bloque.tipo === "video" || bloque.tipo === "enlace") {
    return {
      clave,
      tipo: bloque.tipo,
      url: texto("url"),
      ...(texto("titulo") ? { titulo: texto("titulo") } : {}),
    };
  }

  /* El podcast no tiene contenedor propio en el editor todavía: se conserva
     como texto, igual que antes, para no perder lo que ya estuviera guardado. */
  if (bloque.tipo === "podcast") {
    const titulo = texto("titulo");
    const url = texto("url");
    return {
      clave,
      tipo: "texto",
      texto: titulo && titulo !== url ? `${titulo}: ${url}` : url,
    };
  }

  /* El texto es HTML solo si lo escribió el editor con formato; el que venía
     de antes es texto plano, y se escapa antes de mostrarlo en un editor que
     interpreta HTML —si no, un «<» o un «&» sueltos de una clase de
     matemática romperían el marcado en vez de mostrarse—. */
  const contenidoFormato = bloque.contenido.formato;
  return contenidoFormato === "html"
    ? { clave, tipo: "texto", texto: texto("texto"), html: true }
    : { clave, tipo: "texto", texto: escaparHtml(texto("texto")) };
}

/** Vuelve seguro para un `contentEditable` un texto que no es HTML todavía. */
function escaparHtml(texto: string): string {
  return texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Y el camino de vuelta: lo que espera el servidor. */
function aEnvio(bloque: BloqueEditable): {
  tipo: TipoBloque;
  contenido: Record<string, unknown>;
} {
  if (bloque.tipo === "texto") {
    return {
      tipo: "texto",
      contenido: {
        texto: bloque.texto,
        ...(bloque.html ? { formato: "html" } : {}),
      },
    };
  }
  if ("url" in bloque) {
    return {
      tipo: bloque.tipo,
      contenido: {
        url: bloque.url,
        ...(bloque.titulo ? { titulo: bloque.titulo } : {}),
      },
    };
  }
  return {
    tipo: bloque.tipo,
    contenido: {
      archivoId: bloque.archivoId,
      /* El nombre del archivo hace de texto alternativo mientras el docente no
         escriba uno: mejor eso que una imagen sin describir. */
      ...(bloque.tipo === "imagen" ? { alt: bloque.nombre } : {}),
      ...(bloque.pie ? { pie: bloque.pie } : {}),
    },
  };
}

function armar(
  unidades: TemarioUnidad[],
  actividades: ActividadApi[],
  tablero: ActividadDeTablero[],
): UnidadMaterial[] {
  const conteos = new Map(tablero.map((a) => [a.actividadId, a]));

  return unidades.map((unidad) => ({
    id: unidad.id,
    numero: unidad.numero,
    titulo: unidad.titulo,
    /* Una unidad cuenta como publicada cuando el alumno ve algo de ella. */
    publicado: unidad.lecciones.some((l) => l.publicada),
    contenidos: unidad.lecciones.map(
      (l): ContenidoMaterial => ({
        id: l.id,
        titulo: l.titulo,
        /* El temario del alumno no distingue tipos: todo es una lección, y lo
           que la hace un PDF o un vídeo son sus bloques. Se pinta como clase y
           el editor muestra lo que haya dentro. */
        tipo: "clase",
        /* Al docente del curso el temario le trae también los borradores:
           así una lección devuelta a borrador sigue en su bimestre. */
        publicado: l.publicada,
      }),
    ),
    actividades: actividades
      .filter((a) => a.unidadId === unidad.id)
      .map((a) => aActividad(a, conteos.get(a.id))),
  }));
}

function aActividad(
  a: ActividadApi,
  conteo: ActividadDeTablero | undefined,
): ActividadMaterial {
  const fecha = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString("es-PE", {
          day: "numeric",
          month: "short",
        })
      : "—";
  const configuracion = configuracionDeActividad(a.consigna);

  return {
    id: a.id,
    unidadId: a.unidadId,
    titulo: a.titulo,
    resumen: textoDeConsigna(a.consigna),
    tipo:
      a.tipo === "evaluacion"
        ? "evaluacion"
        : a.tipo === "tarea_calificada"
          ? "calificada"
          : "no-calificada",
    publicado: a.publicadaEn !== null,
    desde: fecha(a.abreEn),
    hasta: fecha(a.cierraEn),
    desdeValor: aFechaLocal(a.abreEn),
    hastaValor: aFechaLocal(a.cierraEn),
    puntajeMaximo: Number(a.puntajeMax),
    entregados: conteo?.entregas ?? 0,
    total: conteo?.matriculados ?? 0,
    grupal: configuracion.grupal,
    grupos: configuracion.grupos,
    intentos: configuracion.intentos,
    entregables: configuracion.entregables,
    archivos: configuracion.archivos,
  };
}

function aFechaLocal(iso: string | null): string {
  if (!iso) return "";
  const fecha = new Date(iso);
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function configuracionDeActividad(consigna: unknown[]): {
  grupal: boolean;
  grupos: import('../tipos').GrupoTarea[];
  entregables: string[];
  archivos: { archivoId: string; nombre: string; peso: string }[];
  intentos: number;
} {
  let configuracion: Record<string, unknown> = {};
  for (const parte of consigna) {
    if (esRegistro(parte) && esRegistro(parte.configuracion)) {
      configuracion = parte.configuracion;
      break;
    }
  }
  const entregablesBrutos: unknown[] = Array.isArray(configuracion.entregables)
    ? configuracion.entregables
    : [];
  const archivosBrutos: unknown[] = Array.isArray(configuracion.archivos)
    ? configuracion.archivos
    : [];
  const entregables = entregablesBrutos.length
    ? entregablesBrutos.filter(
        (valor): valor is string => typeof valor === "string",
      )
    : [];
  const archivos = archivosBrutos.length
    ? archivosBrutos.flatMap((valor) => {
        if (!esRegistro(valor)) return [];
        const archivoId = valor.archivoId;
        const nombre = valor.nombre;
        const peso = valor.peso;
        return typeof archivoId === "string" &&
          typeof nombre === "string" &&
          typeof peso === "string"
          ? [{ archivoId, nombre, peso }]
          : [];
      })
    : [];

  return {
    grupal: configuracion.grupal === true,
    grupos: (Array.isArray(configuracion.grupos) ? configuracion.grupos : []).flatMap((valor) =>
      esRegistro(valor) && typeof valor.id === 'string' && typeof valor.nombre === 'string' &&
      typeof valor.liderAlumnoId === 'string' && Array.isArray(valor.alumnoIds)
        ? [{ id: valor.id, nombre: valor.nombre, liderAlumnoId: valor.liderAlumnoId,
            alumnoIds: valor.alumnoIds.filter((id): id is string => typeof id === 'string') }]
        : []),
    entregables,
    archivos,
    intentos:
      Number.isInteger(Number(configuracion.intentos)) && Number(configuracion.intentos) >= 1
        ? Math.min(Number(configuracion.intentos), 10)
        : 1,
  };
}

function consignaDeActividad(
  resumen: string | undefined,
  configuracion: {
    grupal?: boolean;
    grupos?: import('../tipos').GrupoTarea[];
    entregables?: string[];
    archivos?: { archivoId: string; nombre: string; peso: string }[];
    intentos?: number;
  },
): unknown[] {
  return [
    ...(resumen?.trim() ? [{ texto: resumen.trim() }] : []),
    {
      configuracion: {
        grupal: configuracion.grupal ?? false,
        grupos: configuracion.grupos ?? [],
        entregables: configuracion.entregables ?? [],
        archivos: configuracion.archivos ?? [],
        intentos: configuracion.intentos ?? 1,
      },
    },
  ];
}

function aAnuncio(a: AnuncioCurso): AnuncioMaterial {
  return {
    id: a.id,
    unidadId: a.unidadId,
    titulo: a.titulo,
    fecha: new Date(a.publicadoEn ?? a.creadoEn).toLocaleDateString("es-PE", {
      day: "numeric",
      month: "long",
    }),
    cuerpo: a.cuerpo.flatMap(aBloqueAnuncio),
    mensaje: a.cuerpo.flatMap(aBloqueAnuncio)
      .filter((bloque): bloque is Extract<BloqueEditable, { tipo: "texto" }> => bloque.tipo === "texto")
      .map(bloque => bloque.texto)
      .join("\n"),
    archivos: a.cuerpo.flatMap(aBloqueAnuncio).flatMap(bloque =>
      bloque.tipo === "archivo" || bloque.tipo === "imagen"
        ? [{ id: bloque.clave, archivoId: bloque.archivoId, nombre: bloque.nombre, peso: bloque.peso }]
        : []
    ),
    leido: a.leido,
    visible: a.publicadoEn !== null,
  };
}

/** El aviso antiguo solo tenía `{ texto }`; se conserva al abrirlo y los
 * nuevos adjuntos usan la misma forma segura que las lecciones. */
function aBloqueAnuncio(parte: unknown): BloqueEditable[] {
  if (typeof parte === "string") {
    return [{ clave: claveDeBloque(), tipo: "texto", texto: parte }];
  }
  if (!parte || typeof parte !== "object" || Array.isArray(parte)) return [];
  const datos = parte as Record<string, unknown>;
  const texto = typeof datos.texto === "string" ? datos.texto : null;
  if (datos.tipo === "texto" || texto !== null) {
    return texto === null ? [] : [{ clave: claveDeBloque(), tipo: "texto", texto }];
  }
  if ((datos.tipo === "archivo" || datos.tipo === "imagen") && typeof datos.archivoId === "string") {
    return [{
      clave: claveDeBloque(),
      tipo: datos.tipo,
      archivoId: datos.archivoId,
      nombre: typeof datos.nombre === "string" ? datos.nombre : "Archivo adjunto",
      peso: typeof datos.peso === "string" ? datos.peso : "",
    }];
  }
  return [];
}

function aBloqueDeAnuncio(bloque: BloqueEditable): Record<string, unknown> {
  if (bloque.tipo === "texto") return { tipo: "texto", texto: bloque.texto.trim() };
  if (bloque.tipo === "archivo" || bloque.tipo === "imagen") {
    return { tipo: bloque.tipo, archivoId: bloque.archivoId, nombre: bloque.nombre, peso: bloque.peso };
  }
  if ("url" in bloque) return { tipo: "texto", texto: bloque.url.trim() };
  return { tipo: "texto", texto: "" };
}

function esImagenNombre(nombre: string): boolean {
  return ["jpg", "jpeg", "png", "webp"].includes(nombre.split(".").pop()?.toLowerCase() ?? "");
}
