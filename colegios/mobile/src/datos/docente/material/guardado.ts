import type { AccionesMaterial } from './datos';
import type { Actividad, Contenido, CursoAnuncio } from './tipos';
import { aCuestionario, aIsoFecha, esGuardable } from './util';

/**
 * Cómo se guarda lo que devuelve el formulario, como
 * `packages/api/src/material/guardado.ts`: si se crea o se actualiza, las
 * fechas a ISO, los adjuntos que ya subieron, el cuestionario aparte y
 * publicar al final si corresponde.
 */

/** Lo que produce el formulario: un material, una actividad o un aviso. */
export type MaterialNuevo =
  | { clase: 'contenido'; contenido: Contenido }
  | { clase: 'actividad'; actividad: Actividad }
  | { clase: 'anuncio'; anuncio: CursoAnuncio };

/** Una pieza que todavía no existe en la base: el formulario le pone clave local. */
const esNueva = (id: string) => id.startsWith('nuevo-');

/** Los adjuntos que ya llegaron al almacén; los demás todavía no se enlazan. */
function adjuntosListos(archivos: Actividad['archivos']) {
  return (archivos ?? []).flatMap((archivo) =>
    archivo.archivoId ? [{ archivoId: archivo.archivoId, nombre: archivo.nombre, peso: archivo.peso }] : [],
  );
}

export async function guardarContenidoEn(material: AccionesMaterial, bimestreId: string, editado: Contenido) {
  const leccionId = await material.guardarContenido(bimestreId, {
    ...(esNueva(editado.id) ? {} : { id: editado.id }),
    titulo: editado.titulo,
    bloques: editado.bloques.filter(esGuardable),
  });
  return leccionId;
}

export async function guardarAnuncioEn(material: AccionesMaterial, bimestreId: string, editado: CursoAnuncio) {
  const anuncioId = await material.guardarAnuncio({
    ...(esNueva(editado.id) ? {} : { id: editado.id }),
    unidadId: bimestreId,
    titulo: editado.titulo,
    cuerpo: editado.cuerpo,
    mensaje: editado.mensaje,
    archivos: editado.archivos,
  });
  if (anuncioId) await material.publicarAnuncio(anuncioId, editado.visible);
  return anuncioId;
}

/**
 * Crea la actividad si es nueva y la actualiza si ya existía. `publicadaAntes`
 * es lo guardado al abrir el editor: publicar lo ya publicado lo rechaza el
 * servidor como conflicto.
 */
export async function guardarActividadEn(
  material: AccionesMaterial,
  bimestreId: string,
  editada: Actividad,
  publicadaAntes?: boolean,
): Promise<string | undefined> {
  const esEvaluacion = editada.tipo === 'evaluacion';
  const resumen = editada.indicaciones || editada.resumen;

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
    });
    if (creadaId && editada.publicado) await material.publicarActividad(creadaId, true);
    return creadaId;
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
  });
  /* El cuestionario se reemplaza entero; lo ya rendido se conserva. */
  if (esEvaluacion) await material.guardarCuestionario(editada.id, aCuestionario(editada));
  if (publicadaAntes !== undefined && editada.publicado !== publicadaAntes) {
    await material.publicarActividad(editada.id, editada.publicado);
  }
  return editada.id;
}

/** Cuelga del bimestre la pieza nueva y devuelve dónde quedó, para abrirla. */
export async function agregarMaterialEn(
  material: AccionesMaterial,
  bimestreId: string,
  nuevo: MaterialNuevo,
): Promise<{ tipo: 'contenido' | 'actividad' | 'anuncio'; id: string } | null> {
  if (nuevo.clase === 'contenido') {
    const id = await material.guardarContenido(bimestreId, {
      titulo: nuevo.contenido.titulo,
      bloques: nuevo.contenido.bloques.filter(esGuardable),
    });
    if (nuevo.contenido.publicado) await material.publicarContenido(id, true);
    return { tipo: 'contenido', id };
  }
  if (nuevo.clase === 'anuncio') {
    const id = await guardarAnuncioEn(material, bimestreId, nuevo.anuncio);
    return id ? { tipo: 'anuncio', id } : null;
  }
  const id = await guardarActividadEn(material, bimestreId, nuevo.actividad);
  return id ? { tipo: 'actividad', id } : null;
}
