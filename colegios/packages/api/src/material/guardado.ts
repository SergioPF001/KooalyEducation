/**
 * Cómo se guarda lo que devuelve el editor.
 *
 * Entre el formulario y las acciones de `useMaterialCurso` hay un tramo que no
 * es trivial: decidir si una pieza se crea o se actualiza, traducir las fechas
 * del formulario a ISO, descartar los adjuntos cuya subida no terminó, guardar
 * el cuestionario aparte y publicar al final si corresponde.
 *
 * Ese tramo vive acá porque el portal del docente y el panel del colegio
 * guardan exactamente lo mismo. Con una copia en cada uno, un campo nuevo se
 * añade en el formulario y se olvida en una de las dos rutas de guardado —que
 * es el tipo de fallo que no se nota hasta que alguien se queja de que «no se
 * guardó el intento».
 *
 * Son funciones y no un hook a propósito: no tienen estado. Quien llama decide
 * cómo envolverlas —marcar «guardando», atrapar el fallo, cerrar el editor—,
 * que es lo único que cambia de una pantalla a otra.
 */
import type { useMaterialCurso } from './datos'
import type { Actividad, Contenido, CursoAnuncio } from './tipos'
import type { MaterialNuevo } from './FormularioMaterial'
import { aCuestionario, aIsoFecha, esGuardable } from './util'

/** Las acciones del temario; es lo que devuelve `useMaterialCurso`. */
export type AccionesMaterial = ReturnType<typeof useMaterialCurso>

/**
 * Un identificador que todavía no existe en la base.
 *
 * El formulario arma la pieza nueva con una clave local para poder pintarla
 * antes de guardarla; es lo que distingue crear de actualizar.
 */
const esNueva = (id: string) => id.startsWith('nuevo-')

/** Los adjuntos que ya llegaron al almacén; los demás todavía no se enlazan. */
function adjuntosListos(archivos: Actividad['archivos']) {
  return (archivos ?? []).flatMap(archivo =>
    archivo.archivoId
      ? [{ archivoId: archivo.archivoId, nombre: archivo.nombre, peso: archivo.peso }]
      : []
  )
}

/**
 * Guarda una lección con su cuerpo en el orden compuesto.
 *
 * Los bloques de archivo sin identificador del almacén se descartan: es un
 * adjunto cuya subida no terminó, y enlazarlo dejaría en la lección un hueco
 * que el alumno no puede abrir.
 */
export function guardarContenidoEn(
  material: AccionesMaterial,
  bimestreId: string,
  editado: Contenido
) {
  return material.guardarContenido(bimestreId, {
    ...(esNueva(editado.id) ? {} : { id: editado.id }),
    titulo: editado.titulo,
    bloques: editado.bloques.filter(esGuardable),
  })
}

export function guardarAnuncioEn(
  material: AccionesMaterial,
  bimestreId: string,
  editado: CursoAnuncio
) {
  return material.guardarAnuncio({
    ...(esNueva(editado.id) ? {} : { id: editado.id }),
    unidadId: bimestreId,
    titulo: editado.titulo,
    cuerpo: editado.cuerpo,
    mensaje: editado.mensaje,
    archivos: editado.archivos,
  }).then(async anuncioId => {
    if (anuncioId) await material.publicarAnuncio(anuncioId, editado.visible)
  })
}

/**
 * Guarda una actividad: la crea si es nueva y la actualiza si ya existía.
 *
 * `publicadaAntes` es lo que estaba guardado antes de abrir el editor. Sin
 * ese dato no se puede saber si el interruptor de visibilidad se tocó, y
 * llamar a publicar en cada guardado devolvería un conflicto del servidor por
 * publicar algo que ya estaba publicado.
 */
export async function guardarActividadEn(
  material: AccionesMaterial,
  bimestreId: string,
  editada: Actividad,
  publicadaAntes?: boolean
): Promise<void> {
  const esEvaluacion = editada.tipo === 'evaluacion'
  const resumen = editada.indicaciones || editada.resumen

  if (esNueva(editada.id)) {
    const creadaId = await material.crearActividad(bimestreId, {
      titulo: editada.titulo,
      tipo: editada.tipo,
      resumen,
      desde: aIsoFecha(editada.desdeValor) ?? undefined,
      hasta: aIsoFecha(editada.hastaValor) ?? undefined,
      puntajeMaximo: editada.puntajeMaximo,
      grupal: editada.grupal,
      grupos: editada.grupos,
      intentos: editada.intentos,
      entregables: editada.entregables,
      archivos: adjuntosListos(editada.archivos),
      ...(esEvaluacion ? { cuestionario: aCuestionario(editada) } : {}),
    })
    if (creadaId && editada.publicado) await material.publicarActividad(creadaId, true)
    return
  }

  await material.editarActividad(editada.id, {
    titulo: editada.titulo,
    resumen,
    desde: aIsoFecha(editada.desdeValor),
    hasta: aIsoFecha(editada.hastaValor),
    puntajeMaximo: editada.puntajeMaximo,
    grupal: editada.grupal,
    grupos: editada.grupos,
    intentos: editada.intentos,
    entregables: editada.entregables,
    archivos: adjuntosListos(editada.archivos),
  })

  /* El cuestionario se reemplaza entero; lo ya rendido se conserva. */
  if (esEvaluacion) await material.guardarCuestionario(editada.id, aCuestionario(editada))

  if (publicadaAntes !== undefined && editada.publicado !== publicadaAntes) {
    await material.publicarActividad(editada.id, editada.publicado)
  }
}

/** Cuelga del bimestre la pieza nueva que devolvió el formulario. */
export async function agregarMaterialEn(
  material: AccionesMaterial,
  bimestreId: string,
  nuevo: MaterialNuevo
): Promise<void> {
  if (nuevo.clase === 'contenido') {
    await material.guardarContenido(bimestreId, {
      titulo: nuevo.contenido.titulo,
      bloques: nuevo.contenido.bloques.filter(esGuardable),
    })
    return
  }

  if (nuevo.clase === 'anuncio') {
    const anuncioId = await material.guardarAnuncio({
      unidadId: bimestreId,
      titulo: nuevo.anuncio.titulo,
      cuerpo: nuevo.anuncio.cuerpo,
      mensaje: nuevo.anuncio.mensaje,
      archivos: nuevo.anuncio.archivos,
    })
    if (anuncioId) await material.publicarAnuncio(anuncioId, nuevo.anuncio.visible)
    return
  }

  const creadaId = await material.crearActividad(bimestreId, {
    titulo: nuevo.actividad.titulo,
    tipo: nuevo.actividad.tipo,
    resumen: nuevo.actividad.indicaciones || nuevo.actividad.resumen,
    desde: aIsoFecha(nuevo.actividad.desdeValor) ?? undefined,
    hasta: aIsoFecha(nuevo.actividad.hastaValor) ?? undefined,
    puntajeMaximo: nuevo.actividad.puntajeMaximo,
    grupal: nuevo.actividad.grupal,
    grupos: nuevo.actividad.grupos,
    intentos: nuevo.actividad.intentos,
    entregables: nuevo.actividad.entregables,
    archivos: adjuntosListos(nuevo.actividad.archivos),
    ...(nuevo.actividad.tipo === 'evaluacion'
      ? { cuestionario: aCuestionario(nuevo.actividad) }
      : {}),
  })
  if (creadaId && nuevo.actividad.publicado) await material.publicarActividad(creadaId, true)
}
