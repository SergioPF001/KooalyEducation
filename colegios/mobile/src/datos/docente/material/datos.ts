import { useCallback, useMemo } from 'react';
import type {
  Actividad as ActividadApi,
  ActividadDeTablero,
  AnuncioCurso,
  BloqueLeccion,
  DefinicionCuestionario,
  TemarioUnidad,
  TipoBloque,
} from '@contrato';
import { api } from '@/api/endpoints';
import { formatoPeso } from '@/api/archivos';
import { useConsulta } from '@/consultas/useConsulta';
import { useSalaAsignacion } from '@/tiempo-real/ProveedorTiempoReal';
import { claveDeBloque, type ArchivoAdjunto, type BloqueEditable, type BloqueTexto, type ContenidoTipo } from './tipos';
import { aFechaLocal, esImagen, textoDeConsigna } from './util';

/**
 * El temario de una clase: leerlo y editarlo, como
 * `packages/api/src/material/datos.ts`.
 *
 *  · Un «bimestre» de la pantalla es una **unidad** del temario: el rótulo
 *    es el que usa el colegio y la unidad es lo que se guarda.
 *  · Los archivos suben en cuanto se eligen y lo que viaja después es su
 *    identificador: guardar una clase con tres separatas es instantáneo.
 */

export interface ContenidoMaterial {
  id: string;
  titulo: string;
  tipo: ContenidoTipo;
  publicado: boolean;
}

export interface ActividadMaterial {
  id: string;
  unidadId: string | null;
  titulo: string;
  resumen: string;
  tipo: 'calificada' | 'no-calificada' | 'evaluacion';
  publicado: boolean;
  desde: string;
  hasta: string;
  desdeValor: string;
  hastaValor: string;
  puntajeMaximo: number;
  entregados: number;
  total: number;
  grupal: boolean;
  grupos?: import('@contrato').GrupoTarea[];
  intentos: number;
  entregables: string[];
  archivos: { archivoId: string; nombre: string; peso: string }[];
}

export interface AnuncioMaterial {
  id: string;
  unidadId: string | null;
  titulo: string;
  fecha: string;
  cuerpo: BloqueEditable[];
  mensaje?: string;
  archivos?: ArchivoAdjunto[];
  leido: boolean;
  visible: boolean;
}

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
    (senal) => (asignacionId ? api.temario(asignacionId, senal) : Promise.resolve([] as TemarioUnidad[])),
    [asignacionId],
    { temas: ['contenido'] },
  );
  const actividades = useConsulta(
    (senal) => (asignacionId ? api.actividadesDeAsignacion(asignacionId, senal) : Promise.resolve([] as ActividadApi[])),
    [asignacionId],
    { temas: ['actividades', 'entregas', 'calificacion'] },
  );
  /* Los conteos reales de la nómina y de las entregas: la lista simple no los trae. */
  const tablero = useConsulta(
    (senal) =>
      asignacionId ? api.tableroDeAsignacion(asignacionId, senal) : Promise.resolve([] as ActividadDeTablero[]),
    [asignacionId],
    { temas: ['actividades', 'entregas', 'calificacion'] },
  );
  const avisos = useConsulta(
    (senal) => (asignacionId ? api.anunciosDeCurso(asignacionId, senal) : Promise.resolve([] as AnuncioCurso[])),
    [asignacionId],
    { temas: ['contenido'] },
  );

  const plan: UnidadMaterial[] = useMemo(
    () => armar(temario.datos ?? [], actividades.datos ?? [], tablero.datos ?? []),
    [temario.datos, actividades.datos, tablero.datos],
  );
  const anuncios: AnuncioMaterial[] = useMemo(() => (avisos.datos ?? []).map(aAnuncio), [avisos.datos]);

  const { recargar: recargarTemario } = temario;
  const { recargar: recargarActividades } = actividades;
  const { recargar: recargarTablero } = tablero;
  const { recargar: recargarAvisos } = avisos;
  const recargar = useCallback(() => {
    recargarTemario();
    recargarActividades();
    recargarTablero();
    recargarAvisos();
  }, [recargarTemario, recargarActividades, recargarTablero, recargarAvisos]);

  /* Lo que cambie otro portal —o este docente en la web— refresca las listas. */
  useSalaAsignacion(asignacionId, () => recargar());

  /* ── Acciones ── */

  const renombrarUnidad = useCallback(
    async (unidadId: string, titulo: string) => {
      await api.renombrarUnidad(unidadId, titulo);
      recargar();
    },
    [recargar],
  );

  /** Guarda una clase con su cuerpo en una sola llamada. */
  const guardarContenido = useCallback(
    async (unidadId: string, contenido: { id?: string; titulo: string; bloques: BloqueEditable[] }) => {
      const leccionId = contenido.id
        ? (await api.editarLeccion(contenido.id, { titulo: contenido.titulo })).id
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

  /** Crea la actividad y, si es una evaluación, guarda su cuestionario. */
  const crearActividad = useCallback(
    async (
      unidadId: string,
      datos: {
        titulo: string;
        tipo: 'calificada' | 'no-calificada' | 'evaluacion';
        resumen?: string;
        desde?: string;
        hasta?: string;
        puntajeMaximo?: number;
        grupal?: boolean;
        grupos?: import('@contrato').GrupoTarea[];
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
        tipo: datos.tipo === 'evaluacion' ? 'evaluacion' : datos.tipo === 'calificada' ? 'tarea_calificada' : 'tarea_libre',
        titulo: datos.titulo,
        consigna: consignaDeActividad(datos.resumen, datos),
        ...(datos.puntajeMaximo !== undefined ? { puntajeMax: datos.puntajeMaximo } : {}),
        ...(datos.desde ? { abreEn: datos.desde } : {}),
        ...(datos.hasta ? { cierraEn: datos.hasta } : {}),
      });
      if (datos.cuestionario?.preguntas.length) await api.guardarCuestionario(creada.id, datos.cuestionario);
      recargar();
      return creada.id;
    },
    [asignacionId, recargar],
  );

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
        grupos?: import('@contrato').GrupoTarea[];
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
          ? { consigna: consignaDeActividad(cambios.resumen, cambios) }
          : {}),
        ...(cambios.puntajeMaximo !== undefined ? { puntajeMax: cambios.puntajeMaximo } : {}),
        ...(cambios.desde !== undefined ? { abreEn: cambios.desde } : {}),
        ...(cambios.hasta !== undefined ? { cierraEn: cambios.hasta } : {}),
      });
      recargar();
    },
    [recargar],
  );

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

  /** Crear y editar recorren el mismo camino: nunca un cuerpo vacío por descuido. */
  const guardarAnuncio = useCallback(
    async (datos: {
      id?: string;
      unidadId: string;
      titulo: string;
      cuerpo: BloqueEditable[];
      mensaje?: string;
      archivos?: ArchivoAdjunto[];
    }) => {
      const bloques =
        datos.mensaje !== undefined || datos.archivos !== undefined
          ? [
              ...(datos.mensaje ?? '').split('\n').map((texto) => ({ clave: claveDeBloque(), tipo: 'texto' as const, texto })),
              ...(datos.archivos ?? []).flatMap((archivo) =>
                archivo.archivoId
                  ? [
                      {
                        clave: archivo.id,
                        tipo: esImagen(archivo.nombre) ? ('imagen' as const) : ('archivo' as const),
                        archivoId: archivo.archivoId,
                        nombre: archivo.nombre,
                        peso: archivo.peso,
                      },
                    ]
                  : [],
              ),
            ]
          : datos.cuerpo;
      const cuerpo = bloques
        .filter((bloque) => {
          if (bloque.tipo === 'texto') return bloque.texto.trim().length > 0;
          return 'url' in bloque ? bloque.url.trim().length > 0 : Boolean(bloque.archivoId);
        })
        .map(aBloqueDeAnuncio);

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

  return {
    plan,
    anuncios,
    cargando: temario.cargando || actividades.cargando || tablero.cargando || avisos.cargando,
    refrescando: temario.refrescando || actividades.refrescando || tablero.refrescando || avisos.refrescando,
    error: temario.error ?? actividades.error ?? tablero.error ?? avisos.error,
    recargar,
    renombrarUnidad,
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
  };
}

export type AccionesMaterial = ReturnType<typeof useMaterialCurso>;

/** El cuerpo de una lección, en el orden en que se lee. */
export function useContenidoDe(leccionId: string | null, asignacionId: string | undefined) {
  const consulta = useConsulta(
    (senal) => (leccionId ? api.bloquesDeLeccion(leccionId, senal) : Promise.resolve([] as BloqueLeccion[])),
    [leccionId],
    { temas: ['contenido'] },
  );
  /* Si esta lección se guarda desde otro lado mientras está abierta, se refresca. */
  useSalaAsignacion(asignacionId, (cambio) => {
    if (cambio.leccionId === leccionId) consulta.recargar();
  });
  const bloques: BloqueEditable[] = useMemo(() => (consulta.datos ?? []).map(aEditable), [consulta.datos]);
  return { ...consulta, bloques };
}

/** Las preguntas de una evaluación, para editarla sin partir de cero. */
export function useCuestionarioDe(actividadId: string | null, asignacionId?: string) {
  const consulta = useConsulta(
    (senal) => (actividadId ? api.cuestionarioDocente(actividadId, senal) : Promise.resolve(null)),
    [actividadId],
    { temas: ['actividades'] },
  );
  useSalaAsignacion(asignacionId, (cambio) => {
    if (cambio.actividadId === actividadId) consulta.recargar();
  });
  return { ...consulta, cuestionario: consulta.datos };
}

/* ── Traducciones ─────────────────────────────────────────────── */

function aEditable(bloque: BloqueLeccion): BloqueEditable {
  const texto = (campo: string): string => {
    const valor = bloque.contenido[campo];
    return typeof valor === 'string' ? valor : '';
  };
  const clave = bloque.id;

  if (bloque.tipo === 'archivo' || bloque.tipo === 'imagen') {
    return {
      clave,
      tipo: bloque.tipo,
      archivoId: bloque.archivo?.id ?? '',
      nombre: bloque.archivo?.nombre ?? '',
      peso: formatoPeso(bloque.archivo?.bytes ?? 0),
      ...(texto('pie') ? { pie: texto('pie') } : {}),
    };
  }
  if (bloque.tipo === 'video' || bloque.tipo === 'enlace') {
    return { clave, tipo: bloque.tipo, url: texto('url'), ...(texto('titulo') ? { titulo: texto('titulo') } : {}) };
  }
  /* El podcast no tiene contenedor propio: se conserva como texto. */
  if (bloque.tipo === 'podcast') {
    const titulo = texto('titulo');
    const url = texto('url');
    return { clave, tipo: 'texto', texto: titulo && titulo !== url ? `${titulo}: ${url}` : url };
  }
  /* HTML solo si lo escribió el editor con formato; lo de antes es texto plano. */
  return bloque.contenido.formato === 'html'
    ? { clave, tipo: 'texto', texto: texto('texto'), html: true }
    : { clave, tipo: 'texto', texto: texto('texto') };
}

/** El camino de vuelta: lo que espera el servidor. */
function aEnvio(bloque: BloqueEditable): { tipo: TipoBloque; contenido: Record<string, unknown> } {
  if (bloque.tipo === 'texto') {
    return { tipo: 'texto', contenido: { texto: bloque.texto, ...(bloque.html ? { formato: 'html' } : {}) } };
  }
  if ('url' in bloque) {
    return { tipo: bloque.tipo, contenido: { url: bloque.url, ...(bloque.titulo ? { titulo: bloque.titulo } : {}) } };
  }
  return {
    tipo: bloque.tipo,
    contenido: {
      archivoId: bloque.archivoId,
      /* El nombre hace de texto alternativo mientras no se escriba uno. */
      ...(bloque.tipo === 'imagen' ? { alt: bloque.nombre } : {}),
      ...(bloque.pie ? { pie: bloque.pie } : {}),
    },
  };
}

function armar(unidades: TemarioUnidad[], actividades: ActividadApi[], tablero: ActividadDeTablero[]): UnidadMaterial[] {
  const conteos = new Map(tablero.map((a) => [a.actividadId, a]));
  return unidades.map((unidad) => ({
    id: unidad.id,
    numero: unidad.numero,
    titulo: unidad.titulo,
    publicado: unidad.lecciones.some((l) => l.publicada),
    /* Todo es una lección; lo que la hace un PDF o un vídeo son sus bloques. */
    contenidos: unidad.lecciones.map((l) => ({ id: l.id, titulo: l.titulo, tipo: 'clase' as const, publicado: l.publicada })),
    actividades: actividades.filter((a) => a.unidadId === unidad.id).map((a) => aActividad(a, conteos.get(a.id))),
  }));
}

function aActividad(a: ActividadApi, conteo: ActividadDeTablero | undefined): ActividadMaterial {
  const fecha = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }) : '—';
  const configuracion = configuracionDeActividad(a.consigna);
  return {
    id: a.id,
    unidadId: a.unidadId,
    titulo: a.titulo,
    resumen: textoDeConsigna(a.consigna),
    tipo: a.tipo === 'evaluacion' ? 'evaluacion' : a.tipo === 'tarea_calificada' ? 'calificada' : 'no-calificada',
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

const esRegistro = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

function configuracionDeActividad(consigna: unknown[]) {
  let configuracion: Record<string, unknown> = {};
  for (const parte of consigna) {
    if (esRegistro(parte) && esRegistro(parte.configuracion)) {
      configuracion = parte.configuracion;
      break;
    }
  }
  const entregables = (Array.isArray(configuracion.entregables) ? configuracion.entregables : []).filter(
    (valor): valor is string => typeof valor === 'string',
  );
  const archivos = (Array.isArray(configuracion.archivos) ? configuracion.archivos : []).flatMap((valor) =>
    esRegistro(valor) &&
    typeof valor.archivoId === 'string' &&
    typeof valor.nombre === 'string' &&
    typeof valor.peso === 'string'
      ? [{ archivoId: valor.archivoId, nombre: valor.nombre, peso: valor.peso }]
      : [],
  );
  const intentos = Number(configuracion.intentos);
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
    intentos: Number.isInteger(intentos) && intentos >= 1 ? Math.min(intentos, 10) : 1,
  };
}

function consignaDeActividad(
  resumen: string | undefined,
  configuracion: {
    grupal?: boolean;
    grupos?: import('@contrato').GrupoTarea[];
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
  const cuerpo = a.cuerpo.flatMap(aBloqueAnuncio);
  return {
    id: a.id,
    unidadId: a.unidadId,
    titulo: a.titulo,
    fecha: new Date(a.publicadoEn ?? a.creadoEn).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' }),
    cuerpo,
    mensaje: cuerpo
      .filter((bloque): bloque is BloqueTexto => bloque.tipo === 'texto')
      .map((bloque) => bloque.texto)
      .join('\n'),
    archivos: cuerpo.flatMap((bloque) =>
      bloque.tipo === 'archivo' || bloque.tipo === 'imagen'
        ? [{ id: bloque.clave, archivoId: bloque.archivoId, nombre: bloque.nombre, peso: bloque.peso }]
        : [],
    ),
    leido: a.leido,
    visible: a.publicadoEn !== null,
  };
}

/** El aviso antiguo solo tenía `{ texto }`; los nuevos suman adjuntos. */
function aBloqueAnuncio(parte: unknown): BloqueEditable[] {
  if (typeof parte === 'string') return [{ clave: claveDeBloque(), tipo: 'texto', texto: parte }];
  if (!esRegistro(parte)) return [];
  const texto = typeof parte.texto === 'string' ? parte.texto : null;
  if (parte.tipo === 'texto' || texto !== null) {
    return texto === null ? [] : [{ clave: claveDeBloque(), tipo: 'texto', texto }];
  }
  if ((parte.tipo === 'archivo' || parte.tipo === 'imagen') && typeof parte.archivoId === 'string') {
    return [
      {
        clave: claveDeBloque(),
        tipo: parte.tipo,
        archivoId: parte.archivoId,
        nombre: typeof parte.nombre === 'string' ? parte.nombre : 'Archivo adjunto',
        peso: typeof parte.peso === 'string' ? parte.peso : '',
      },
    ];
  }
  return [];
}

function aBloqueDeAnuncio(bloque: BloqueEditable): Record<string, unknown> {
  if (bloque.tipo === 'texto') return { tipo: 'texto', texto: bloque.texto.trim() };
  if (bloque.tipo === 'archivo' || bloque.tipo === 'imagen') {
    return { tipo: bloque.tipo, archivoId: bloque.archivoId, nombre: bloque.nombre, peso: bloque.peso };
  }
  return { tipo: 'texto', texto: 'url' in bloque ? bloque.url.trim() : '' };
}
