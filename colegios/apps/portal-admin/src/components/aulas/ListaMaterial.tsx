import {
  ClipboardCheck,
  ListChecks,
  Megaphone,
  Plus,
  Presentation,
  SquarePen,
  type LucideIcon,
} from 'lucide-react'
import { TARJETA_ELEGIDA, TARJETA_PULSABLE, type UnidadMaterial, useRotuloPeriodo } from '@kooaly/api'
import type { AnuncioMaterial } from '@kooaly/api'

/* ────────────────────────────────────────────────────────────
   Lo que el docente publicó en un curso, agrupado por lo que
   es y no por el bimestre en el que cayó.

   El docente trabaja por bimestre porque está armando el año;
   administración llega buscando otra cosa —«las evaluaciones
   de este curso», «qué material hay subido»— y por eso acá la
   entrada es el tipo. El bimestre sigue estando: va como
   rótulo de cada fila.
   ──────────────────────────────────────────────────────────── */

/** Lo que se puede tener abierto a la derecha. */
export type PiezaSeleccionada =
  | { clase: 'actividad'; id: string; unidadId: string }
  | { clase: 'contenido'; id: string; unidadId: string }
  | { clase: 'anuncio'; id: string; unidadId: string }

type Fila = {
  id: string
  titulo: string
  detalle: string
  publicado: boolean
  unidadId: string
  clase: PiezaSeleccionada['clase']
}

type Grupo = { clave: string; titulo: string; Icono: LucideIcon; filas: Fila[] }

/** Las cinco familias, en el orden en que se leen. */
/** `periodo` es el rótulo de cada unidad: «Bimestre», «Trimestre»… */
function agrupar(
  plan: UnidadMaterial[],
  anuncios: AnuncioMaterial[],
  periodo: string
): Grupo[] {
  const deTipo = (tipo: 'calificada' | 'no-calificada' | 'evaluacion'): Fila[] =>
    plan.flatMap(unidad =>
      unidad.actividades
        .filter(a => a.tipo === tipo)
        .map(a => ({
          id: a.id,
          titulo: a.titulo,
          /* Qué hace falta saber sin abrirla: cuándo cierra y cómo va la
             entrega. Las dos cosas son por las que administración entra. */
          detalle: `${periodo} ${unidad.numero} · ${a.hasta} · ${a.entregados}/${a.total} entregadas`,
          publicado: a.publicado,
          unidadId: unidad.id,
          clase: 'actividad' as const,
        }))
    )

  return [
    { clave: 'calificada', titulo: 'Tareas calificadas', Icono: ClipboardCheck, filas: deTipo('calificada') },
    { clave: 'no-calificada', titulo: 'Tareas no calificadas', Icono: SquarePen, filas: deTipo('no-calificada') },
    { clave: 'evaluacion', titulo: 'Evaluaciones', Icono: ListChecks, filas: deTipo('evaluacion') },
    {
      clave: 'material',
      titulo: 'Material',
      Icono: Presentation,
      filas: plan.flatMap(unidad =>
        unidad.contenidos.map(c => ({
          id: c.id,
          titulo: c.titulo,
          detalle: `${periodo} ${unidad.numero} · ${ROTULO_CONTENIDO[c.tipo]}`,
          publicado: c.publicado,
          unidadId: unidad.id,
          clase: 'contenido' as const,
        }))
      ),
    },
    {
      clave: 'anuncio',
      titulo: 'Avisos',
      Icono: Megaphone,
      filas: anuncios.map(a => ({
        id: a.id,
        titulo: a.titulo,
        detalle: a.fecha,
        publicado: a.visible,
        unidadId: a.unidadId ?? plan[0]?.id ?? '',
        clase: 'anuncio' as const,
      })),
    },
  ]
}

const ROTULO_CONTENIDO: Record<string, string> = {
  clase: 'Clase',
  pdf: 'PDF',
  video: 'Video',
  enlace: 'Enlace',
}

export default function ListaMaterial({
  plan,
  anuncios,
  abierta,
  busqueda,
  onElegir,
  onCrear,
}: {
  plan: UnidadMaterial[]
  anuncios: AnuncioMaterial[]
  abierta: PiezaSeleccionada | null
  busqueda: string
  onElegir: (pieza: PiezaSeleccionada) => void
  /** Abre el alta a la derecha, con el tipo del grupo desde el que se pidió. */
  onCrear: (grupo: string) => void
}) {
  const texto = busqueda.trim().toLowerCase()
  const rotuloPeriodo = useRotuloPeriodo().singular
  const grupos = agrupar(plan, anuncios, rotuloPeriodo).map(g => ({
    ...g,
    filas: texto ? g.filas.filter(f => f.titulo.toLowerCase().includes(texto)) : g.filas,
  }))

  const vacio = grupos.every(g => g.filas.length === 0)

  return (
    /* Con aire en los cuatro lados: la caja con scroll recorta lo que sale de
       ella, y el borde y la sombra de la tarjeta elegida quedaban cortados a
       la izquierda y arriba. */
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-1.5 pb-3 pt-1">
      {vacio && (
        <p className="rounded-[14px] border border-dashed border-outline-variant px-4 py-10 text-center text-xs font-medium text-on-surface-variant">
          {texto
            ? 'Nada de este curso coincide con la búsqueda.'
            : 'Este curso todavía no tiene material publicado.'}
        </p>
      )}

      {grupos.map(({ clave, titulo, Icono, filas }) =>
        filas.length === 0 && texto ? null : (
          <section key={clave} className="flex flex-col gap-2">
            <header className="flex items-center gap-2 pl-1">
              <Icono size={14} strokeWidth={2} className="shrink-0 text-on-surface-variant" />
              <h3 className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase leading-4 tracking-wide text-on-surface-variant">
                {titulo}
              </h3>
              <span className="shrink-0 text-[11px] font-semibold tabular-nums text-on-surface-variant">
                {filas.length}
              </span>
              <button
                type="button"
                onClick={() => onCrear(clave)}
                title={`Añadir a ${titulo.toLowerCase()}`}
                aria-label={`Añadir a ${titulo.toLowerCase()}`}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] text-on-surface-variant outline-none transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Plus size={14} strokeWidth={2} />
              </button>
            </header>

            {filas.length === 0 ? (
              <p className="pl-1 text-[11px] font-medium text-on-surface-variant/70">
                Nada por ahora.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {filas.map(fila => {
                  const elegida = abierta?.clase === fila.clase && abierta.id === fila.id
                  return (
                    <li key={fila.id}>
                      <button
                        type="button"
                        onClick={() =>
                          onElegir({ clase: fila.clase, id: fila.id, unidadId: fila.unidadId })
                        }
                        aria-current={elegida ? 'true' : undefined}
                        className={`flex w-full flex-col gap-1 rounded-[7px] px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          elegida ? TARJETA_ELEGIDA : TARJETA_PULSABLE
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-5 text-on-surface">
                            {fila.titulo}
                          </span>
                          {/* En borrador el alumno no lo ve: es lo primero que
                              hay que poder distinguir de un vistazo. */}
                          {!fila.publicado && (
                            <span className="shrink-0 rounded-[5px] bg-surface-container px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant">
                              Borrador
                            </span>
                          )}
                        </span>
                        <span className="truncate text-[11px] font-medium leading-4 text-on-surface-variant">
                          {fila.detalle}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      )}
    </div>
  )
}
