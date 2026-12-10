/**
 * Del temario que devuelve la API al plan que edita el formulario.
 *
 * Son dos formas distintas a propósito: `UnidadMaterial` es lo que el
 * servidor sabe de una unidad, y `Bimestre` es lo que el editor necesita para
 * pintarla —con los avisos ya repartidos y los adjuntos en la forma que usa
 * el selector de archivos—.
 *
 * La traducción vive acá y no en cada pantalla porque el portal del docente y
 * el panel del colegio editan el mismo plan: con dos copias, el día que la
 * API sume un campo hay que acordarse de mapearlo dos veces.
 */
import { formatoPeso } from '../archivos'
import type { CuestionarioDocente } from '../tipos'
import type { AnuncioMaterial, UnidadMaterial } from './datos'
import type { Bimestre, BloqueEditable, Pregunta } from './tipos'

export function aPlanDeBimestres(
  unidades: UnidadMaterial[],
  anuncios: AnuncioMaterial[]
): Bimestre[] {
  return unidades.map(u => ({
    id: u.id,
    numero: u.numero,
    titulo: u.titulo,
    publicado: u.publicado,
    contenidos: u.contenidos.map(c => ({
      id: c.id,
      titulo: c.titulo,
      tipo: c.tipo,
      publicado: c.publicado,
      /* El cuerpo no viaja con el temario —serían tantas peticiones como
         lecciones tenga el curso—: lo trae `useContenidoDe` al abrirla. */
      bloques: [],
    })),
    actividades: u.actividades.map(a => ({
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
      archivos: a.archivos.map(archivo => ({
        id: archivo.archivoId,
        archivoId: archivo.archivoId,
        nombre: archivo.nombre,
        peso: archivo.peso,
      })),
    })),
    /* Un aviso sin unidad es del curso entero; se cuelga del primer bimestre,
       que es donde el docente lo encuentra al buscarlo. */
    anuncios: anuncios
      .filter(a => a.unidadId === u.id || (!a.unidadId && u.numero === unidades[0]?.numero))
      .map(a => ({
        id: a.id,
        titulo: a.titulo,
        fecha: a.fecha,
        cuerpo: a.cuerpo as BloqueEditable[],
        mensaje: a.mensaje,
        archivos: a.archivos,
        leido: a.leido,
        visible: a.visible,
      })),
  }))
}

/**
 * Del cuestionario que devuelve la API a los campos que edita el formulario.
 *
 * La API habla de `opcion`/`texto`/`archivo` y cuenta el límite en segundos;
 * el formulario habla de `marcar`/`escribir`/`adjuntar` y pide minutos, que es
 * como lo piensa quien arma la evaluación. La traducción va en los dos
 * sentidos: esta es la de entrada, y `aCuestionario` la de salida.
 *
 * Sin cuestionario devuelve los campos vacíos, no `undefined`: la evaluación
 * que todavía no tiene preguntas se edita igual.
 */
export function aCamposDeEvaluacion(cuestionario: CuestionarioDocente | null): {
  intentos: number | null
  limiteMinutos: number | null
  preguntas: Pregunta[]
} {
  if (!cuestionario) return { intentos: null, limiteMinutos: null, preguntas: [] }

  return {
    intentos: cuestionario.intentosMax,
    limiteMinutos: cuestionario.limiteSegundos
      ? Math.round(cuestionario.limiteSegundos / 60)
      : null,
    preguntas: cuestionario.preguntas.map(p => ({
      id: p.id,
      enunciado: p.enunciado,
      tipo:
        p.tipo === 'opcion'
          ? ('marcar' as const)
          : p.tipo === 'texto'
            ? ('escribir' as const)
            : ('adjuntar' as const),
      puntos: p.puntaje ?? null,
      ...(p.tipo === 'opcion'
        ? {
            opciones: p.opciones.map(o => ({ id: o.id, texto: o.texto })),
            correctaId: p.opciones.find(o => o.esCorrecta)?.id,
          }
        : {
            detalle: p.ayuda ?? '',
            adjuntos: (p.archivos ?? []).map(a => ({
              id: a.id,
              archivoId: a.id,
              nombre: a.nombre,
              peso: formatoPeso(a.bytes),
            })),
          }),
    })),
  }
}
