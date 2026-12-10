import type { ComponentType } from 'react'
import BoletaHtml from './BoletaHtml'
import { conductaVacia, INSTITUCION, RUTA_ESCUDO, type DatosBoleta } from './modelo'

/* ────────────────────────────────────────────────────────────
   Los diseños de libreta.

   Cada plantilla es un par de dibujos sobre el mismo
   `DatosBoleta`: la vista en HTML —la del panel de notas y la
   miniatura de Configuración— y el documento en PDF, que se pide
   recién al descargar porque react-pdf pesa. Sumar un diseño es
   sumar una entrada a `PLANTILLAS` (y su clave en
   `PLANTILLAS_BOLETA` del backend): el selector, la vista previa
   y la descarga la toman solas.
   ──────────────────────────────────────────────────────────── */

export interface PlantillaLibreta {
  clave: string
  nombre: string
  descripcion: string
  /** La hoja en HTML, a tamaño real. */
  Vista: ComponentType<{ datos: DatosBoleta }>
  /** El documento PDF, en su propio trozo. */
  cargarPdf: () => Promise<{ default: ComponentType<{ datos: DatosBoleta }> }>
}

export const PLANTILLAS = {
  base: {
    clave: 'base',
    nombre: 'Modelo Base',
    descripcion:
      'El informe de progreso del colegio: áreas con sus asignaturas y competencias, conducta, asistencia y firmas.',
    Vista: BoletaHtml,
    cargarPdf: () => import('./BoletaPdf'),
  },
} satisfies Record<string, PlantillaLibreta>

export type ClavePlantilla = keyof typeof PLANTILLAS

/** En el orden del selector. */
export const LISTA_PLANTILLAS: PlantillaLibreta[] = Object.values(PLANTILLAS)

/** La plantilla guardada, o la base si la clave no se conoce en este portal. */
export function plantillaDe(clave: string | null | undefined): PlantillaLibreta {
  return (clave && clave in PLANTILLAS ? PLANTILLAS[clave as ClavePlantilla] : PLANTILLAS.base)
}

/**
 * Una libreta de muestra para las miniaturas del selector.
 *
 * Lleva el nombre y el logo reales del colegio y sus áreas de verdad —así
 * la miniatura cambia al cambiarlos—; lo del alumno es de mentira.
 */
export function muestraBoleta(institucion: {
  nombre: string | null
  escudo: string | null
  areas: string[]
  /** Cuántos periodos tiene el año y cómo se llaman. */
  periodos: { cantidad: number; singular: string; plural: string }
}): DatosBoleta {
  const n = institucion.periodos.cantidad
  const logros = ['AD', 'A', 'A', 'B']
  const areas = (institucion.areas.length > 0 ? institucion.areas : ['Matemática', 'Comunicación'])
    .slice(0, 4)
    .map((nombre, i) => ({
      nombre: nombre.toLocaleUpperCase('es-PE'),
      situacionFinal: null,
      asignaturas: [
        {
          nombre: nombre.toLocaleUpperCase('es-PE'),
          competencias: [
            {
              descripcion: 'Resuelve problemas y comunica su comprensión.',
              notas: Array.from({ length: n }, (_, b) => (b < 2 ? logros[(i + b) % 4] : null)),
            },
          ],
        },
      ],
    }))

  return {
    institucion: {
      tipo: INSTITUCION.tipo,
      nombre: (institucion.nombre || INSTITUCION.nombre).toLocaleUpperCase('es-PE'),
      director: null,
      escudo: institucion.escudo ?? RUTA_ESCUDO,
    },
    anio: new Date().getFullYear(),
    nivel: 'Secundaria',
    bimestre: Math.min(2, n),
    periodos: institucion.periodos,
    alumno: {
      codigo: 'A-0001',
      apellidos: 'Apellido Apellido',
      nombres: 'Nombre del alumno',
      salon: '5.º B',
      orden: 1,
    },
    areas,
    conducta: conductaVacia(n),
    asistencia: [],
    comentarios: Array.from({ length: n }, () => ''),
    firmas: { tutora: null, director: null },
  }
}
