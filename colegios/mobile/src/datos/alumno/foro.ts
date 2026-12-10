import { useCallback } from 'react';
import {
  Atom,
  Backpack,
  BookMarked,
  BookOpen,
  Brain,
  Braces,
  Briefcase,
  CalendarDays,
  ChartColumn,
  CircleHelp,
  ClipboardList,
  Coffee,
  Compass,
  Dumbbell,
  Feather,
  FlaskConical,
  Gem,
  Globe,
  Hammer,
  Landmark,
  Languages,
  Leaf,
  Lightbulb,
  Megaphone,
  MessageSquare,
  Music,
  NotebookPen,
  Package,
  Palette,
  PenTool,
  Puzzle,
  Rocket,
  Shapes,
  Sigma,
  Sparkles,
  Target,
  type LucideIcon,
} from 'lucide-react-native';
import { api } from '@/api/endpoints';
import { useConsulta } from '@/consultas/useConsulta';
import type { Tema } from '@/tema/tema';
import { hace, useAhora } from './index';

/**
 * El foro del aula, con las reglas de `data/foro.ts` y de los ganchos del
 * foro de la web. Las categorías, los hilos y los votos son del backend; acá
 * vive cómo se pinta cada categoría.
 */

export type GrupoCategoria = 'materia' | 'tipo';

/** Cómo se pinta una categoría: el glifo y, si es materia, su pastel. */
export interface EstiloCategoria {
  Icono: LucideIcon;
  /** Índice del pastel; `null` = tipo de hilo, gris y sin fondo. */
  pastel: number | null;
}

export interface CategoriaForo extends EstiloCategoria {
  id: string;
  nombre: string;
  grupo: GrupoCategoria;
}

const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const ICONOS_MATERIA: [RegExp, LucideIcon][] = [
  [/fisica|mecanica/, Atom],
  [/matemat|algebra|aritmet|geometr|calculo|trigonom/, Sigma],
  [/quimic/, FlaskConical],
  [/biolog|ciencia|natural|ambient/, Leaf],
  [/histor|social|civic|ciudadan/, Landmark],
  [/geograf/, Globe],
  [/comunic|lengua|literat|lectura|redacc/, BookOpen],
  [/ingles|idioma|frances|portugues/, Languages],
  [/arte|dibujo|visual|pintura/, Palette],
  [/music/, Music],
  [/deport|educacion fisica/, Dumbbell],
  [/comput|program|tecnolog|informat|robot/, Braces],
  [/data|dato|estadist/, ChartColumn],
  [/ux|diseno/, PenTool],
  [/\bia\b|inteligencia/, Sparkles],
  [/marketing/, Megaphone],
  [/producto/, Package],
  [/filosof|psicolog/, Brain],
];

const ICONOS_TIPO: [RegExp, LucideIcon][] = [
  [/duda|pregunta|consulta/, CircleHelp],
  [/aviso|anuncio|comunicado/, Megaphone],
  [/proyecto/, Hammer],
  [/carrera|empleo|trabajo/, Briefcase],
  [/off|charla|general|social/, Coffee],
  [/tarea|entrega/, ClipboardList],
  [/examen|evaluac|prueba/, NotebookPen],
  [/recurso|apunte|material/, BookMarked],
  [/evento|fecha/, CalendarDays],
  [/vida|escolar/, Backpack],
];

const REPUESTO: LucideIcon[] = [Shapes, Compass, Lightbulb, Puzzle, Rocket, Target, Gem, Feather];

export function estiloDeCategoria(nombre: string, grupo: GrupoCategoria, indice = 0): EstiloCategoria {
  const clave = normalizar(nombre);
  const tabla = grupo === 'materia' ? ICONOS_MATERIA : ICONOS_TIPO;
  const Icono = tabla.find(([patron]) => patron.test(clave))?.[1] ?? REPUESTO[indice % REPUESTO.length] ?? Shapes;
  return { Icono, pastel: grupo === 'materia' ? indice : null };
}

export const ESTILO_GENERICO: EstiloCategoria = { Icono: MessageSquare, pastel: null };

/** Los pasteles de las materias, en el orden en que se reparten. */
export function coloresCategoria(c: Tema['c'], estilo: EstiloCategoria): { fondo: string; texto: string } {
  if (estilo.pastel === null) return { fondo: 'transparent', texto: c.onSurfaceVariant };
  const pasteles: [string, string][] = [
    [c.infoContainer, c.onInfoContainer],
    [c.areaMatematicasContainer, c.areaMatematicas],
    [c.areaCienciasContainer, c.areaCiencias],
    [c.areaComunicacionContainer, c.areaComunicacion],
    [c.areaSocialesContainer, c.areaSociales],
    [c.areaArtesContainer, c.areaArtes],
    [c.areaComputacionContainer, c.areaComputacion],
  ];
  const [fondo, texto] = pasteles[estilo.pastel % pasteles.length] ?? pasteles[0]!;
  return { fondo, texto };
}

export function useCategoriasForo() {
  const consulta = useConsulta((senal) => api.categoriasForo(senal), [], { temas: ['comunidad'] });
  const porGrupo = { materia: 0, tipo: 0 };
  const categorias: CategoriaForo[] = (consulta.datos ?? []).map((c) => ({
    id: c.id,
    nombre: c.nombre,
    grupo: c.grupo,
    ...estiloDeCategoria(c.nombre, c.grupo, porGrupo[c.grupo]++),
  }));
  return {
    categorias,
    materias: categorias.filter((c) => c.grupo === 'materia'),
    tipos: categorias.filter((c) => c.grupo === 'tipo'),
    idsDe: (nombres: string[]) => categorias.filter((c) => nombres.includes(c.nombre)).map((c) => c.id),
    estiloDe: (nombre: string): EstiloCategoria => categorias.find((c) => c.nombre === nombre) ?? ESTILO_GENERICO,
  };
}

/** El aula desde la que se ve el foro; sin matrícula, ninguna. */
export function useMiAulaForo() {
  const consulta = useConsulta((senal) => api.miAulaForo(senal), [], { temas: ['comunidad', 'matricula'] });
  return { ...consulta, aulas: consulta.datos ?? [] };
}

export interface RespuestaForo {
  id: string;
  autor: string;
  docente?: boolean;
  hace: string;
  cuerpo: string;
  votos: number;
  votado?: boolean;
  respondeAId?: string | null;
}

export interface PostForo {
  id: string;
  autor: string;
  docente?: boolean;
  hace: string;
  titulo: string;
  categorias: string[];
  cuerpo: string;
  votos: number;
  respuestas: number;
  publicado: number;
  votado?: boolean;
  fijado?: boolean;
  puedoModerar?: boolean;
}

export function useForo(aulaId?: string) {
  const ahora = useAhora();
  const consulta = useConsulta((senal) => api.posts({ orden: 'reciente', aulaId }, senal), [aulaId], { temas: ['comunidad'] });
  const total = consulta.datos?.length ?? 0;
  const posts: PostForo[] = (consulta.datos ?? []).map((p, i) => ({
    id: p.id,
    autor: p.autorNombre,
    docente: p.autorEsDocente,
    hace: hace(p.creadoEn, ahora),
    titulo: p.titulo,
    categorias: p.categorias,
    cuerpo: p.cuerpo,
    votos: p.votos,
    respuestas: p.respuestas,
    publicado: total - i,
    votado: p.votado,
    fijado: p.fijado,
    puedoModerar: p.puedoModerar,
  }));
  return { ...consulta, posts };
}

export function usePost(postId: string) {
  const ahora = useAhora();
  const consulta = useConsulta((senal) => (postId ? api.post(postId, senal) : Promise.resolve(null)), [postId], {
    temas: ['comunidad'],
  });
  const d = consulta.datos;
  const post = d
    ? {
        id: d.id,
        autor: d.autorNombre,
        docente: d.autorEsDocente,
        hace: hace(d.creadoEn, ahora),
        titulo: d.titulo,
        categorias: d.categorias,
        cuerpo: d.cuerpo,
        votos: d.votos,
        votado: d.votado,
        fijado: d.fijado,
        puedoModerar: d.puedoModerar,
        respuestas: d.hilo.map(
          (r): RespuestaForo => ({
            id: r.id,
            autor: r.autorNombre,
            docente: r.autorEsDocente,
            hace: hace(r.creadoEn, ahora),
            cuerpo: r.cuerpo,
            votos: r.votos,
            votado: r.votado,
            respondeAId: r.respondeAId,
          }),
        ),
      }
    : null;
  return { ...consulta, post };
}

export function useAccionesForo() {
  return {
    votar: useCallback((tipo: 'post' | 'respuesta', id: string) => api.votar(tipo, id, 1), []),
    publicar: useCallback(
      (datos: { titulo: string; cuerpo: string; categoriaIds?: string[]; aulaId?: string }) => api.publicarPost(datos),
      [],
    ),
    responder: useCallback((postId: string, cuerpo: string, respondeAId?: string) => api.responderPost(postId, cuerpo, respondeAId), []),
    fijar: useCallback((postId: string, fijado: boolean) => api.fijarPost(postId, fijado), []),
    eliminarPost: useCallback((postId: string) => api.eliminarPost(postId), []),
    eliminarRespuesta: useCallback((id: string) => api.eliminarRespuesta(id), []),
  };
}

/**
 * Lo que se escribe en el teléfono se guarda tal cual: sus `*`, `_` o
 * corchetes no deben volverse formato. Es el mismo escape que pone el editor
 * de la web a lo que el alumno teclea.
 */
export function escaparMarkdown(texto: string): string {
  return texto
    .split('\n')
    .map((r) => r.replace(/[\\`*_[\]]/g, '\\$&').replace(/^(\s*)-(\s)/, '$1\\-$2').replace(/^(\s*)(\d+)([.)])(\s)/, '$1$2\\$3$4'))
    .join('\n');
}

/** El cuerpo en texto llano, para el adelanto de dos renglones del listado. */
export function textoPlano(texto: string): string {
  const escapados: string[] = [];
  const apartado = texto.replace(/\\([\\`*_[\]()!#.-])/g, (_, c: string) => {
    escapados.push(c);
    return `\u{F0000}${escapados.length - 1}\u{F0001}`;
  });
  return apartado
    .replace(/^\s*```.*$/gm, '')
    .replace(/!\[[^\]\n]*\]\((?:[^()\n]|\([^()\n]*\))*\)/g, '')
    .replace(/\[([^\]\n]+)\]\((?:[^()\n]|\([^()\n]*\))*\)/g, '$1')
    .replace(/\*\*|`/g, '')
    .replace(/(^|[^\w*])\*([^*\n]+)\*/g, '$1$2')
    .replace(/(^|\W)_([^_\n]+)_(?!\w)/g, '$1$2')
    .replace(/\n{2,}/g, '\n')
    .replace(/\u{F0000}(\d+)\u{F0001}/gu, (_, i: string) => escapados[Number(i)] ?? '')
    .trim();
}

export const normasComunidad: { titulo: string; detalle: string }[] = [
  {
    titulo: 'Respeto y buena onda',
    detalle: 'Se discute la idea, nunca a la persona. Nada de agresiones, burlas ni comentarios discriminatorios.',
  },
  {
    titulo: 'Contenido relevante',
    detalle: 'Publicá cosas que le sirvan a la comunidad: dudas de cursada, recursos, proyectos y experiencias.',
  },
  {
    titulo: 'Títulos claros',
    detalle: 'Un buen título dice de qué se trata el post. Ayuda a que te respondan antes y a que otros lo encuentren.',
  },
  {
    titulo: 'No compartir soluciones de exámenes',
    detalle: 'Podés explicar cómo pensar un ejercicio, pero no publicar la resolución de una evaluación en curso.',
  },
  {
    titulo: 'Un tema por post',
    detalle: 'Si tenés varias consultas, abrí un post para cada una. Así cada hilo se mantiene ordenado.',
  },
];
