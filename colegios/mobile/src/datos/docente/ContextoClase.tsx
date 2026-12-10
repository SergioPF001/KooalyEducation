import { createContext, use, useMemo, type ReactNode } from 'react';
import { useCursos } from '@/datos/docente';
import { useMaterialCurso, type AccionesMaterial } from './material/datos';
import { aPlanDeBimestres } from './material/plan';
import type { Bimestre } from './material/tipos';

/**
 * Lo que la portada de la clase reparte a la pieza que se abre encima: el
 * temario se pide una vez, en la ruta padre, y cada lector y el formulario lo
 * leen de aquí —como el panel derecho de `CursoMaterialPage`, que trabaja
 * sobre el mismo plan que la columna del temario—.
 */
export interface EstadoClase {
  asignacionId: string;
  /** El nombre del curso; vacío mientras llega la lista de clases. */
  titulo: string;
  /** La lista de clases ya llegó y esta no está: el enlace no vale. */
  noExiste: boolean;
  material: AccionesMaterial;
  plan: Bimestre[];
}

const Contexto = createContext<EstadoClase | null>(null);

export function ProveedorClase({ asignacionId, children }: { asignacionId: string; children: ReactNode }) {
  const { cursos, cargando } = useCursos();
  const material = useMaterialCurso(asignacionId);
  const plan = useMemo(() => aPlanDeBimestres(material.plan, material.anuncios), [material.plan, material.anuncios]);
  const curso = cursos.find((c) => c.id === asignacionId);

  return (
    <Contexto
      value={{
        asignacionId,
        titulo: curso?.titulo ?? '',
        noExiste: !cargando && !curso,
        material,
        plan,
      }}
    >
      {children}
    </Contexto>
  );
}

export function useClase(): EstadoClase {
  const estado = use(Contexto);
  if (!estado) throw new Error('useClase necesita <ProveedorClase> por encima');
  return estado;
}

/* Cada pieza del plan, junto al bimestre del que cuelga. */

export function contenidoEnPlan(plan: Bimestre[], id: string) {
  for (const bimestre of plan) {
    const contenido = bimestre.contenidos.find((c) => c.id === id);
    if (contenido) return { bimestre, contenido };
  }
  return null;
}

export function actividadEnPlan(plan: Bimestre[], id: string) {
  for (const bimestre of plan) {
    const actividad = bimestre.actividades.find((a) => a.id === id);
    if (actividad) return { bimestre, actividad };
  }
  return null;
}

export function anuncioEnPlan(plan: Bimestre[], id: string) {
  for (const bimestre of plan) {
    const anuncio = bimestre.anuncios.find((a) => a.id === id);
    if (anuncio) return { bimestre, anuncio };
  }
  return null;
}
