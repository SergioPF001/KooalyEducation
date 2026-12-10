import { useCallback, useMemo } from 'react';
import type { Actividad, ActividadResumen, AnuncioResumen, BloqueLeccion, TemarioUnidad } from '@contrato';
import { api } from '@/api/endpoints';
import { formatoPeso } from '@/api/archivos';
import { useConsulta } from '@/consultas/useConsulta';
import { useRotuloPeriodo } from '@/datos/periodos';
import { useSalaAsignacion, type CambioMaterial } from '@/tiempo-real/ProveedorTiempoReal';
import { useHorario } from './index';
import type { TipoItem } from './rutas';

/**
 * La página de un curso, por capas, como `datos/curso.ts` de la web: primero
 * el esquema (temario, índice de actividades y de avisos, y el avance propio);
 * el cuerpo de cada pieza, solo al abrirla.
 */

/* ── Formas ─────────────────────────────────────────────────────── */

export type LeccionEstado = 'completada' | 'actual' | 'pendiente';

export type BloqueContenido =
  | { tipo: 'parrafo'; texto: string; html?: boolean }
  | { tipo: 'subtitulo'; texto: string }
  | { tipo: 'lista'; items: string[] }
  | { tipo: 'imagen'; archivoId?: string; alt: string; pie?: string }
  | { tipo: 'archivo'; id: string; archivoId: string; nombre: string; peso: string }
  | { tipo: 'enlace'; url: string; titulo: string }
  | { tipo: 'video'; url: string; titulo: string };

export interface Leccion {
  id: string;
  titulo: string;
  estado: LeccionEstado;
  /** «Bimestre 2 · …». */
  unidad: string;
}

export interface Modulo {
  id: string;
  numero: number;
  titulo: string;
  lecciones: Leccion[];
}

export type EntregaEstado = 'No habilitada' | 'Pendiente' | 'Sin entregar' | 'Entregada' | 'Corregida';
export type EntregaTipo = 'Tarea calificada' | 'Tarea no calificada';

export interface CriterioEvaluacion {
  titulo: string;
  descripcion: string;
  peso: number;
  cumplido?: boolean;
}

export interface Entrega {
  id: string;
  tipo: EntregaTipo;
  titulo: string;
  estado: EntregaEstado;
  disponibilidad: string;
  consigna: BloqueContenido[];
  criterios: CriterioEvaluacion[];
  minimoAprobacion: number;
  cierraEn: string | null;
  intentosMax: number;
  intentosUsados: number;
}

export type EvaluacionEstado = 'No habilitada' | 'Pendiente' | 'Rendida' | 'Aprobada';

export interface Evaluacion {
  id: string;
  titulo: string;
  estado: EvaluacionEstado;
  detalle: string;
  nota: number | null;
  intentosMax: number;
  intentosUsados: number;
  disponible: boolean;
}

export interface Anuncio {
  id: string;
  titulo: string;
  fecha: string;
  leido: boolean;
}

export type ItemPlan =
  | { tipo: 'modulo'; modulo: Modulo }
  | { tipo: 'evaluacion'; evaluacion: Evaluacion; unidadId: string | null }
  | { tipo: 'entrega'; entrega: Entrega; unidadId: string | null }
  | { tipo: 'anuncio'; anuncio: Anuncio; unidadId: string | null };

export interface CursoDetalle {
  id: string;
  titulo: string;
  progreso: number;
  plan: ItemPlan[];
}

/* ── Esquema ────────────────────────────────────────────────────── */

export interface EstadoPropio {
  entregada: boolean;
  calificada: boolean;
  nota: number | null;
  intentosMax: number | null;
  intentosUsados: number;
}

export function useCursoDetalle(asignacionId: string) {
  const { asignaciones, cargando: cargandoAsignaciones, error: errorAsignaciones } = useHorario();
  const suyo = asignaciones.find((c) => c.id === asignacionId);
  /* Solo se pide el esquema de un curso que es suyo. */
  const propio = suyo ? suyo.id : null;

  const temario = useConsulta(
    (senal) => (propio ? api.temario(propio, senal) : Promise.resolve([] as TemarioUnidad[])),
    [propio],
    { temas: ['contenido'] },
  );
  const actividades = useConsulta(
    (senal) => (propio ? api.resumenDeActividades(propio, senal) : Promise.resolve([] as ActividadResumen[])),
    [propio],
    { temas: ['actividades', 'entregas', 'calificacion'] },
  );
  const anuncios = useConsulta(
    (senal) => (propio ? api.resumenDeAnuncios(propio, senal) : Promise.resolve([] as AnuncioResumen[])),
    [propio],
    { temas: ['contenido'] },
  );
  /* En qué punto está cada cosa para este alumno: la actividad es de toda la
     sección y la entrega es suya. */
  const mias = useConsulta((senal) => api.misPendientes(senal), [], {
    temas: ['actividades', 'entregas', 'calificacion'],
  });

  const avance = useMemo(() => {
    const mapa = new Map<string, EstadoPropio>();
    for (const a of mias.datos ?? []) {
      mapa.set(a.actividadId, {
        entregada: a.entregada,
        calificada: a.estadoEntrega === 'corregida' || a.nota !== null,
        nota: a.nota,
        intentosMax: a.intentosMax,
        intentosUsados: a.intentosUsados,
      });
    }
    return mapa;
  }, [mias.datos]);

  const periodo = useRotuloPeriodo().singular;
  const curso = useMemo(
    () => armarCurso(propio ?? '', suyo?.curso ?? '', temario.datos ?? [], actividades.datos ?? [], anuncios.datos ?? [], avance, periodo),
    [propio, suyo?.curso, temario.datos, actividades.datos, anuncios.datos, avance, periodo],
  );

  const recargar = useCallback(() => {
    temario.recargar();
    actividades.recargar();
    anuncios.recargar();
    mias.recargar();
  }, [temario, actividades, anuncios, mias]);

  /* El docente publica o mueve algo de este curso: se refresca solo. */
  useSalaAsignacion(propio, recargar);

  return {
    curso,
    docente: suyo?.docente ?? '',
    noExiste: !cargandoAsignaciones && !errorAsignaciones && !suyo,
    cargando: cargandoAsignaciones || temario.cargando || actividades.cargando || anuncios.cargando,
    refrescando: temario.refrescando || mias.refrescando || actividades.refrescando,
    error: errorAsignaciones ?? temario.error ?? actividades.error ?? anuncios.error,
    recargar,
    recargarTemario: temario.recargar,
    recargarAnuncios: anuncios.recargar,
  };
}

/* ── Detalle de cada pieza ──────────────────────────────────────── */

export function useLeccion(leccionId: string | null, asignacionId: string | null) {
  const consulta = useConsulta(
    (senal) => (leccionId ? api.bloquesDeLeccion(leccionId, senal) : Promise.resolve([] as BloqueLeccion[])),
    [leccionId],
    { temas: ['contenido'] },
  );
  useSalaAsignacion(asignacionId, (cambio) => {
    if (cambio.leccionId === leccionId) consulta.recargar();
  });
  return { ...consulta, contenido: (consulta.datos ?? []).map(aBloque) };
}

function useRecargarSi(asignacionId: string | null, campo: 'actividadId' | 'anuncioId', id: string | null, recargar: () => void) {
  useSalaAsignacion(asignacionId, (cambio: CambioMaterial) => {
    if (id && cambio[campo] === id) recargar();
  });
}

export function useActividadDetalle(actividadId: string | null, asignacionId: string | null) {
  const consulta = useConsulta(
    (senal) => (actividadId ? api.actividad(actividadId, senal) : Promise.resolve(null)),
    [actividadId],
    { temas: ['actividades', 'entregas', 'calificacion'] },
  );
  useRecargarSi(asignacionId, 'actividadId', actividadId, consulta.recargar);
  return consulta;
}

export function useAnuncio(anuncioId: string | null, asignacionId: string | null) {
  const consulta = useConsulta(
    (senal) => (anuncioId ? api.anuncio(anuncioId, senal) : Promise.resolve(null)),
    [anuncioId],
    { temas: ['contenido'] },
  );
  useRecargarSi(asignacionId, 'anuncioId', anuncioId, consulta.recargar);
  return consulta;
}

/** Un bloque del backend, en la forma que pinta el lector. */
function aBloque(bloque: BloqueLeccion): BloqueContenido {
  const dato = (campo: string): string => {
    const valor = bloque.contenido[campo];
    return typeof valor === 'string' ? valor : '';
  };
  switch (bloque.tipo) {
    case 'texto':
      return { tipo: 'parrafo', texto: dato('texto'), ...(bloque.contenido.formato === 'html' ? { html: true } : {}) };
    case 'imagen':
      return {
        tipo: 'imagen',
        ...(bloque.archivo ? { archivoId: bloque.archivo.id } : {}),
        alt: dato('alt') || bloque.archivo?.nombre || 'Imagen de la lección',
        ...(dato('pie') ? { pie: dato('pie') } : {}),
      };
    case 'archivo':
      return bloque.archivo
        ? {
            tipo: 'archivo',
            id: bloque.id,
            archivoId: bloque.archivo.id,
            nombre: bloque.archivo.nombre,
            peso: formatoPeso(bloque.archivo.bytes),
          }
        : { tipo: 'parrafo', texto: '**Material no disponible**' };
    case 'enlace':
      return { tipo: 'enlace', url: dato('url'), titulo: dato('titulo') || dato('url') };
    case 'video':
      return { tipo: 'video', url: dato('url'), titulo: dato('titulo') || 'Video de la lección' };
    default:
      return { tipo: 'enlace', url: dato('url'), titulo: dato('titulo') || 'Material audiovisual' };
  }
}

/* ── Armado del plan ────────────────────────────────────────────── */

const ESTADO_ENTREGA: Record<string, EntregaEstado> = {
  pendiente: 'Pendiente',
  entregada: 'Entregada',
  tarde: 'Entregada',
  corregida: 'Corregida',
};
export { ESTADO_ENTREGA };

const fechaLarga = (fecha: Date) => fecha.toLocaleDateString('es-PE', { day: 'numeric', month: 'long' });
const hora = (fecha: Date) => fecha.toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' });
const fechaYHora = (fecha: Date) => `${fechaLarga(fecha)} a las ${hora(fecha)}`;
const seHabilita = (abre: Date) => `Se habilita el ${fechaYHora(abre)}`;

/** El plan del curso a partir del esquema; `avance` es lo que el alumno ya hizo. */
export function armarCurso(
  id: string,
  titulo: string,
  unidades: TemarioUnidad[],
  actividades: ActividadResumen[],
  anuncios: AnuncioResumen[],
  avance: Map<string, EstadoPropio>,
  periodo: string,
): CursoDetalle {
  const plan: ItemPlan[] = [];
  for (const unidad of unidades) {
    plan.push({
      tipo: 'modulo',
      modulo: {
        id: unidad.id,
        numero: unidad.numero,
        titulo: unidad.titulo,
        lecciones: unidad.lecciones.map((l) => ({
          id: l.id,
          titulo: l.titulo,
          estado: l.estado,
          unidad: `${periodo} ${unidad.numero} · ${unidad.titulo}`,
        })),
      },
    });
    /* Se estudia el módulo y después se entrega: las actividades van detrás. */
    for (const a of actividades.filter((x) => x.unidadId === unidad.id)) plan.push(aItem(a, avance.get(a.id)));
    for (const a of anuncios.filter((x) => x.unidadId === unidad.id)) {
      plan.push({ tipo: 'anuncio', anuncio: aAnuncio(a), unidadId: a.unidadId });
    }
  }
  const conUnidad = new Set(unidades.map((u) => u.id));
  for (const a of actividades) {
    if (!a.unidadId || !conUnidad.has(a.unidadId)) plan.push(aItem(a, avance.get(a.id)));
  }
  for (const a of anuncios) {
    if (!a.unidadId || !conUnidad.has(a.unidadId)) plan.push({ tipo: 'anuncio', anuncio: aAnuncio(a), unidadId: a.unidadId });
  }

  const lecciones = unidades.flatMap((u) => u.lecciones);
  const completadas = lecciones.filter((l) => l.estado === 'completada').length;
  return { id, titulo, progreso: lecciones.length ? Math.round((completadas / lecciones.length) * 100) : 0, plan };
}

function aAnuncio(a: AnuncioResumen): Anuncio {
  return { id: a.id, titulo: a.titulo, fecha: fechaLarga(new Date(a.publicadoEn ?? a.creadoEn)), leido: a.leido };
}

function aItem(a: ActividadResumen, mio: EstadoPropio | undefined): ItemPlan {
  if (a.tipo === 'evaluacion') return { tipo: 'evaluacion', evaluacion: aEvaluacion(a, mio), unidadId: a.unidadId };
  return { tipo: 'entrega', entrega: aEntrega(a, mio), unidadId: a.unidadId };
}

function aEntrega(a: ActividadResumen, mio: EstadoPropio | undefined): Entrega {
  const cierra = a.cierraEn ? new Date(a.cierraEn) : null;
  const abre = a.abreEn ? new Date(a.abreEn) : null;
  const ahora = new Date();
  const abierta = !abre || abre <= ahora;
  const vencido = Boolean(cierra && cierra < ahora);
  return {
    id: a.id,
    tipo: a.tipo === 'tarea_calificada' ? 'Tarea calificada' : 'Tarea no calificada',
    titulo: a.titulo,
    estado: mio?.calificada
      ? 'Corregida'
      : mio?.entregada
        ? 'Entregada'
        : !abierta
          ? 'No habilitada'
          : vencido
            ? 'Sin entregar'
            : 'Pendiente',
    disponibilidad: !abierta && abre
      ? seHabilita(abre)
      : vencido && cierra
        ? `El plazo cerró el ${fechaYHora(cierra)}`
        : cierra
          ? `Cierra el ${fechaYHora(cierra)}`
          : 'Sin fecha de cierre',
    consigna: [],
    criterios: [],
    minimoAprobacion: 11,
    cierraEn: a.cierraEn,
    intentosMax: 1,
    intentosUsados: 0,
  };
}

function aEvaluacion(a: ActividadResumen, mio: EstadoPropio | undefined): Evaluacion {
  const cierra = a.cierraEn ? new Date(a.cierraEn) : null;
  const abre = a.abreEn ? new Date(a.abreEn) : null;
  const ahora = new Date();
  const abierta = !abre || abre <= ahora;
  const disponible = abierta && (!cierra || cierra >= ahora);
  return {
    id: a.id,
    titulo: a.titulo,
    estado: mio?.calificada ? 'Aprobada' : mio?.entregada ? 'Rendida' : disponible ? 'Pendiente' : 'No habilitada',
    detalle: !abierta && abre ? seHabilita(abre) : cierra ? `Disponible hasta el ${fechaLarga(cierra)}` : 'Disponible',
    nota: mio?.nota ?? null,
    intentosMax: mio?.intentosMax ?? 1,
    intentosUsados: mio?.intentosUsados ?? 0,
    disponible,
  };
}

/** Los párrafos de una consigna, en el orden en que se escribieron. */
export function parrafosDeConsigna(consigna: unknown): string[] {
  const lista = Array.isArray(consigna) ? consigna : [consigna];
  return lista.flatMap((parte) => {
    if (typeof parte === 'string') return [parte];
    if (parte && typeof parte === 'object' && 'texto' in parte) {
      const texto = (parte as { texto: unknown }).texto;
      if (typeof texto === 'string') return [texto];
    }
    return [];
  });
}

/** La entrega del temario completada con la consigna que llegó al abrirla. */
export function conDetalle(entrega: Entrega, actividad: Actividad): Entrega {
  const configuracion = configuracionDeTarea(actividad.consigna);
  return {
    ...entrega,
    consigna: [
      ...parrafosDeConsigna(actividad.consigna).map((texto) => ({ tipo: 'parrafo' as const, texto })),
      ...configuracion.archivos.map((archivo) => ({
        tipo: 'archivo' as const,
        id: archivo.archivoId,
        archivoId: archivo.archivoId,
        nombre: archivo.nombre,
        peso: archivo.peso,
      })),
    ],
    criterios: criteriosConPeso(configuracion.criterios),
    intentosMax: configuracion.intentos,
  };
}

function criteriosConPeso(criterios: string[]): CriterioEvaluacion[] {
  if (criterios.length === 0) return [];
  const base = Math.floor(100 / criterios.length);
  return criterios.map((titulo, i) => ({
    titulo,
    descripcion: titulo,
    peso: i === criterios.length - 1 ? 100 - base * (criterios.length - 1) : base,
  }));
}

function configuracionDeTarea(consigna: unknown[]): {
  criterios: string[];
  intentos: number;
  archivos: { archivoId: string; nombre: string; peso: string }[];
} {
  for (const parte of consigna) {
    if (!parte || typeof parte !== 'object' || Array.isArray(parte)) continue;
    const configuracion = (parte as Record<string, unknown>).configuracion;
    if (!configuracion || typeof configuracion !== 'object' || Array.isArray(configuracion)) continue;
    const datos = configuracion as Record<string, unknown>;
    const criterios = Array.isArray(datos.entregables)
      ? datos.entregables.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
      : [];
    const archivos = Array.isArray(datos.archivos)
      ? datos.archivos.flatMap((valor) => {
          if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return [];
          const { archivoId, nombre, peso } = valor as Record<string, unknown>;
          return typeof archivoId === 'string' && typeof nombre === 'string' && typeof peso === 'string'
            ? [{ archivoId, nombre, peso }]
            : [];
        })
      : [];
    const intentos = Number(datos.intentos);
    return { criterios, archivos, intentos: Number.isInteger(intentos) && intentos >= 1 ? Math.min(intentos, 10) : 1 };
  }
  return { criterios: [], intentos: 1, archivos: [] };
}

/** El cuerpo de un aviso: textos sueltos y, en los nuevos, adjuntos. */
export type BloqueAnuncio =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'archivo' | 'imagen'; archivoId: string; nombre: string; peso: string };

export function bloquesDeAnuncio(cuerpo: unknown[]): BloqueAnuncio[] {
  return cuerpo.flatMap<BloqueAnuncio>((parte) => {
    if (typeof parte === 'string') return [{ tipo: 'texto', texto: parte }];
    if (!parte || typeof parte !== 'object' || Array.isArray(parte)) return [];
    const datos = parte as Record<string, unknown>;
    if ((datos.tipo === 'texto' || datos.tipo === undefined) && typeof datos.texto === 'string') {
      return [{ tipo: 'texto', texto: datos.texto }];
    }
    if ((datos.tipo === 'archivo' || datos.tipo === 'imagen') && typeof datos.archivoId === 'string') {
      return [
        {
          tipo: datos.tipo,
          archivoId: datos.archivoId,
          nombre: typeof datos.nombre === 'string' ? datos.nombre : 'Archivo adjunto',
          peso: typeof datos.peso === 'string' ? datos.peso : '',
        },
      ];
    }
    return [];
  });
}

/* ── Recorrido ──────────────────────────────────────────────────── */

export interface Pieza {
  tipo: TipoItem;
  id: string;
}

export type PiezaPlan = Exclude<ItemPlan, { tipo: 'modulo' }>;

/** Lecciones y piezas en fila, en el orden en que se cursan. */
export function recorridoDe(plan: ItemPlan[]): Pieza[] {
  return plan.flatMap<Pieza>((item) => {
    switch (item.tipo) {
      case 'modulo':
        return item.modulo.lecciones.map((l) => ({ tipo: 'leccion' as const, id: l.id }));
      case 'evaluacion':
        return [{ tipo: 'evaluacion', id: item.evaluacion.id }];
      case 'entrega':
        return [{ tipo: 'tarea', id: item.entrega.id }];
      case 'anuncio':
        return [{ tipo: 'anuncio', id: item.anuncio.id }];
    }
  });
}

export const leccionesDe = (plan: ItemPlan[]) => plan.flatMap((i) => (i.tipo === 'modulo' ? i.modulo.lecciones : []));

/** El contenido agrupado por bimestre: lo único que separan los separadores. */
export function agruparPorBimestre(plan: ItemPlan[], periodo = 'Bimestre') {
  const modulos = plan.flatMap((i) => (i.tipo === 'modulo' ? [i.modulo] : []));
  const piezas = plan.filter((i): i is PiezaPlan => i.tipo !== 'modulo');
  const conocidos = new Set(modulos.map((m) => m.id));
  const grupos: { clave: string; rotulo: string; modulo: Modulo | null; piezas: PiezaPlan[] }[] = modulos.map((m) => ({
    clave: m.id,
    rotulo: `${periodo} ${m.numero}`,
    modulo: m,
    piezas: piezas.filter((p) => p.unidadId === m.id),
  }));
  const sueltas = piezas.filter((p) => !p.unidadId || !conocidos.has(p.unidadId));
  if (sueltas.length > 0) grupos.push({ clave: 'sueltas', rotulo: 'Otros', modulo: null, piezas: sueltas });
  return grupos;
}
