/*
 * El temario editable vive en `@kooaly/api`: lo comparten este portal y el
 * panel del colegio, que edita exactamente lo mismo.
 *
 * Este módulo queda como puerta de entrada para que las pantallas que ya lo
 * importaban no tengan que cambiar de sitio.
 */
export {
  claveDeBloque,
  useContenidoDe,
  useCuestionarioDe,
  useMaterialCurso,
  type ActividadMaterial,
  type AnuncioMaterial,
  type BloqueEditable,
  type ContenidoMaterial,
  type TipoContenido,
  type UnidadMaterial,
} from '@kooaly/api'
