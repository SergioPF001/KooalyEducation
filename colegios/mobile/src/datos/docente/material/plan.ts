import type { CuestionarioDocente } from '@contrato';
import { formatoPeso } from '@/api/archivos';
import type { AnuncioMaterial, UnidadMaterial } from './datos';
import type { Bimestre, Pregunta } from './tipos';

/**
 * Del temario que devuelve la API al plan que pinta la pantalla, como
 * `packages/api/src/material/plan.ts`.
 */
export function aPlanDeBimestres(unidades: UnidadMaterial[], anuncios: AnuncioMaterial[]): Bimestre[] {
  return unidades.map((u) => ({
    id: u.id,
    numero: u.numero,
    titulo: u.titulo,
    publicado: u.publicado,
    /* El cuerpo no viaja con el temario: lo trae `useContenidoDe` al abrirla. */
    contenidos: u.contenidos.map((c) => ({ id: c.id, titulo: c.titulo, tipo: c.tipo, publicado: c.publicado, bloques: [] })),
    actividades: u.actividades.map((a) => ({
      id: a.id,
      titulo: a.titulo,
      resumen: a.resumen,
      tipo: a.tipo,
      publicado: a.publicado,
      desde: a.desde,
      hasta: a.hasta,
      desdeValor: a.desdeValor,
      hastaValor: a.hastaValor,
      entregados: a.entregados,
      total: a.total,
      puntajeMaximo: a.puntajeMaximo,
      grupal: a.grupal,
      grupos: a.grupos,
      intentos: a.intentos,
      criterioNota: '',
      indicaciones: a.resumen,
      entregables: a.entregables,
      archivos: a.archivos.map((archivo) => ({
        id: archivo.archivoId,
        archivoId: archivo.archivoId,
        nombre: archivo.nombre,
        peso: archivo.peso,
      })),
    })),
    /* Un aviso sin unidad es del curso entero: va con el primer bimestre. */
    anuncios: anuncios
      .filter((a) => a.unidadId === u.id || (!a.unidadId && u.numero === unidades[0]?.numero))
      .map((a) => ({
        id: a.id,
        titulo: a.titulo,
        fecha: a.fecha,
        cuerpo: a.cuerpo,
        mensaje: a.mensaje,
        archivos: a.archivos,
        leido: a.leido,
        visible: a.visible,
      })),
  }));
}

/**
 * Del cuestionario de la API a los campos del formulario: la API habla de
 * `opcion`/`texto`/`archivo` y cuenta en segundos; el formulario, de
 * marcar/escribir/adjuntar y en minutos.
 */
export function aCamposDeEvaluacion(cuestionario: CuestionarioDocente | null): {
  intentos: number | null;
  limiteMinutos: number | null;
  preguntas: Pregunta[];
} {
  if (!cuestionario) return { intentos: null, limiteMinutos: null, preguntas: [] };
  return {
    intentos: cuestionario.intentosMax,
    limiteMinutos: cuestionario.limiteSegundos ? Math.round(cuestionario.limiteSegundos / 60) : null,
    preguntas: cuestionario.preguntas.map((p) => ({
      id: p.id,
      enunciado: p.enunciado,
      tipo: p.tipo === 'opcion' ? ('marcar' as const) : p.tipo === 'texto' ? ('escribir' as const) : ('adjuntar' as const),
      puntos: p.puntaje ?? null,
      ...(p.tipo === 'opcion'
        ? {
            opciones: p.opciones.map((o) => ({ id: o.id, texto: o.texto })),
            correctaId: p.opciones.find((o) => o.esCorrecta)?.id,
          }
        : {
            detalle: p.ayuda ?? '',
            adjuntos: (p.archivos ?? []).map((a) => ({ id: a.id, archivoId: a.id, nombre: a.nombre, peso: formatoPeso(a.bytes) })),
          }),
    })),
  };
}
