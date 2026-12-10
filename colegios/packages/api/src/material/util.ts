/**
 * Las cuentas del editor de material: convertir, medir y decidir.
 *
 * Separadas de las piezas de pantalla porque no pintan nada y porque las usan
 * los dos portales que editan material —el del docente y el del colegio—.
 */
import type { LucideIcon } from 'lucide-react'
import type { DefinicionCuestionario } from '../tipos'
import type { Actividad, ArchivoAdjunto, BloqueEditable, ContenidoTipo } from './tipos'
import { claveDeBloque, ESTILO_CONTENIDO } from './tipos'

/**
 * El navegador da el tamaño en bytes; se muestra en KB o en MB.
 *
 * La ficha se completa con el identificador que devuelve el almacén en cuanto
 * la subida termina: hasta entonces el archivo se pinta con `url` local, que
 * es lo que permite previsualizarlo sin esperar.
 */
export function describirArchivo(archivo: File): ArchivoAdjunto {
  const kb = archivo.size / 1024
  return {
    id: `${Date.now()}-${archivo.name}`,
    nombre: archivo.name,
    peso: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`,
    url: URL.createObjectURL(archivo),
  }
}

export const OPCIONES_CONTENIDO: {
  id: ContenidoTipo
  rotulo: string
  Icono: LucideIcon
}[] = (['clase', 'pdf', 'video', 'enlace'] as ContenidoTipo[]).map(id => ({
  id,
  rotulo: ESTILO_CONTENIDO[id].label,
  Icono: ESTILO_CONTENIDO[id].Icono,
}))

/**
 * El cuestionario de una evaluación, en la forma que espera el servidor.
 *
 * Las de marcar llevan sus alternativas con la correcta señalada; las de
 * escribir y adjuntar no tienen clave y las corrige el docente a mano, así que
 * viajan solo con los puntos que valen.
 */
export function aCuestionario(actividad: Actividad): DefinicionCuestionario {
  return {
    /* El formulario pide minutos; el servidor cuenta en segundos. */
    limiteSegundos: actividad.tiempoLimite ? actividad.tiempoLimite * 60 : null,
    intentosMax: actividad.intentos || 1,
    preguntas: (actividad.preguntas ?? []).map(p => ({
      tipo: p.tipo === 'marcar' ? 'opcion' : p.tipo === 'escribir' ? 'texto' : 'archivo',
      enunciado: p.enunciado,
      ayuda: p.tipo === 'marcar' ? null : p.detalle?.trim() || null,
      /* Solo lo que ya terminó de subir tiene identificador que enlazar. */
      archivoIds:
        p.tipo === 'marcar'
          ? []
          : (p.adjuntos ?? []).flatMap(a => (a.archivoId ? [a.archivoId] : [])),
      puntaje: p.puntos ?? 1,
      ...(p.tipo === 'marcar'
        ? {
            opciones: (p.opciones ?? []).map(o => ({
              texto: o.texto,
              esCorrecta: o.id === p.correctaId,
            })),
          }
        : {}),
    })),
  }
}

/** Las extensiones que el navegador pinta como imagen dentro del cuerpo. */
const EXTENSIONES_IMAGEN = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg']

export const esImagen = (nombre: string) =>
  EXTENSIONES_IMAGEN.includes(nombre.split('.').pop()?.toLowerCase() ?? '')

export const aIsoFecha = (valor: string): string | null =>
  valor ? new Date(valor).toISOString() : null

export const etiquetaFecha = (valor: string, vacio: string): string =>
  valor
    ? new Date(valor).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })
    : vacio

/**
 * ¿Se puede guardar este bloque?
 *
 * Un texto en blanco no aporta nada y un archivo sin identificador es una
 * subida que no terminó: enlazarlo dejaría en la lección un hueco que el
 * alumno no puede abrir.
 */
export function esGuardable(bloque: BloqueEditable): boolean {
  if (bloque.tipo === 'texto') return bloque.texto.trim().length > 0
  if ('url' in bloque) return bloque.url.trim().length > 0
  return bloque.archivoId.length > 0
}

/**
 * Con qué pestaña abrir un material ya guardado.
 *
 * El servidor no guarda un «tipo» de lección —solo sus bloques—, así que se
 * deduce de lo que tiene: un único adjunto en PDF, un único video, un único
 * enlace, o —en cualquier otro caso, incluida una lección vacía o mixta— la
 * pestaña de Clase, que es la que admite de todo.
 */
export function inferirTipoDeContenido(bloques: BloqueEditable[]): ContenidoTipo {
  const [unico] = bloques
  if (bloques.length !== 1 || !unico) return 'clase'
  if (unico.tipo === 'video') return 'video'
  if (unico.tipo === 'enlace') return 'enlace'
  if (unico.tipo === 'archivo' && unico.nombre.toLowerCase().endsWith('.pdf')) return 'pdf'
  return 'clase'
}


/**
 * Deja el contenido con un renglón de texto al principio y entre cada par de
 * adjuntos.
 *
 * Es lo que permite que el docente escriba antes, entre y después de lo que
 * adjunta sin tener que pedir «un texto más». Los renglones vacíos que queden
 * no se guardan: `esGuardable` los descarta.
 */
export function conHuecosDeTexto(bloques: BloqueEditable[]): BloqueEditable[] {
  const vacio = (): BloqueEditable => ({
    clave: claveDeBloque(),
    tipo: 'texto',
    texto: '',
  })

  const salida: BloqueEditable[] = []
  for (const bloque of bloques) {
    if (bloque.tipo !== 'texto' && salida[salida.length - 1]?.tipo !== 'texto') {
      salida.push(vacio())
    }
    salida.push(bloque)
  }
  if (salida[salida.length - 1]?.tipo !== 'texto') salida.push(vacio())

  return salida
}
