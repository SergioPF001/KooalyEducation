import { useEffect, useState } from 'react'
import { ArrowLeft, Calendar, Eye, EyeOff, Pencil, Save, NotebookPen } from 'lucide-react'
import {
  diasHasta,
  estadosActividad,
  etiquetaFechaLarga,
  type Actividad,
} from '../../data/actividades'
import { degradados, iniciales } from '../ui/explorador-utils'
import { SelectorFecha } from '@kooaly/api'
import { Campo, Seccion, control } from './ficha'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/boton'

/* ────────────────────────────────────────────────────────────
   Ficha de la actividad: se abre desde el tablero y permite
   cambiarle el nombre, las fechas y la consigna, o devolverla a
   borrador. Todo se trabaja sobre un borrador propio y recién se
   aplica al guardar.

   Lo que no se puede tocar desde acá va de solo lectura: el
   estado se deduce de las fechas y de la corrección, y el tipo y
   el docente los fija quien crea la actividad en su curso.
   ──────────────────────────────────────────────────────────── */

export default function ActividadDetalle({
  actividad,
  curso,
  guardando,
  onGuardar,
  onPublicar,
  onCalificar,
  onCerrar,
}: {
  actividad: Actividad
  curso: string
  guardando: boolean
  onGuardar: (cambios: Partial<Actividad>) => void
  /** Devuelve la actividad a borrador, o vuelve a publicarla. */
  onPublicar: (publicada: boolean) => void
  onCalificar?: () => void
  onCerrar: () => void
}) {
  const [borrador, setBorrador] = useState(actividad)
  const [editandoTitulo, setEditandoTitulo] = useState(false)

  // Escape cierra la ficha. El desplegable corta el evento cuando está
  // abierto, así que primero se cierra él y después la ficha.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar()
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [onCerrar])

  const cambiar = (cambios: Partial<Actividad>) => setBorrador(prev => ({ ...prev, ...cambios }))

  const editables: (keyof Actividad)[] = ['titulo', 'publicado', 'entrega', 'descripcion']
  const cambiado = editables.some(campo => borrador[campo] !== actividad[campo])

  const guardar = () =>
    onGuardar({
      titulo: borrador.titulo.trim() || actividad.titulo,
      publicado: borrador.publicado,
      entrega: borrador.entrega,
      descripcion: borrador.descripcion,
    })

  const estado = estadosActividad.find(e => e.estado === borrador.estado)
  const dias = diasHasta(borrador.entrega)
  const avance = borrador.total > 0 ? Math.round((borrador.entregas / borrador.total) * 100) : 0

  return (
    <>
      {/* Encabezado: identidad de la actividad y sus acciones */}
      <div className="flex shrink-0 flex-wrap items-center gap-3 pb-3 pt-[18px]">
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Volver al tablero"
          className="shrink-0 text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <ArrowLeft size={16} strokeWidth={1.75} />
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            aria-hidden
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: estado?.color }}
          />

          {editandoTitulo ? (
            <input
              autoFocus
              value={borrador.titulo}
              onChange={e => cambiar({ titulo: e.target.value })}
              onBlur={() => setEditandoTitulo(false)}
              onKeyDown={e => {
                if (e.key === 'Enter') setEditandoTitulo(false)
              }}
              aria-label="Nombre de la actividad"
              className="h-[30px] min-w-0 flex-1 rounded-[7px] border border-primary bg-surface px-2.5 text-[13px] font-semibold text-on-surface outline-none"
            />
          ) : (
            <>
              <h2 className="min-w-0 truncate text-[13px] font-semibold text-on-surface">
                {borrador.titulo}
              </h2>
              <button
                type="button"
                onClick={() => setEditandoTitulo(true)}
                aria-label="Cambiar el nombre"
                className="shrink-0 text-on-surface-variant transition-colors hover:text-on-surface"
              >
                <Pencil size={13} strokeWidth={1.75} />
              </button>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onCalificar && (
            <button type="button" onClick={onCalificar} className={BOTON_SECUNDARIO}>
              <NotebookPen size={13} strokeWidth={1.75} />
              Calificaciones
            </button>
          )}
          {/* Devolverla a borrador la esconde a los alumnos sin borrar nada de
              lo que ya entregaron: reaparece tal cual al publicarla de nuevo. */}
          <button
            type="button"
            onClick={() => onPublicar(!borrador.publicada)}
            className={BOTON_SECUNDARIO}
          >
            {borrador.publicada ? (
              <>
                <EyeOff size={13} strokeWidth={1.75} />
                Devolver a borrador
              </>
            ) : (
              <>
                <Eye size={13} strokeWidth={1.75} />
                Publicar
              </>
            )}
          </button>

          <button
            type="button"
            onClick={guardar}
            disabled={!cambiado || guardando}
            className={BOTON_PRIMARIO}
          >
            <Save size={13} strokeWidth={2} />
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>

      {/* Cuerpo: ajustes a la izquierda y consigna al costado */}
      <div className="min-h-0 flex-1 overflow-y-auto rounded-[14px] border border-outline-variant">
        <div className="grid gap-5 p-[18px] lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-0">
          {/* Ajustes */}
          <div className="lg:pr-5">
            <Seccion titulo="Estado">
              {/* De solo lectura: sale de las fechas y de cuánto lleva
                  corregido, así que no hay nada que elegir acá. */}
              <span className="flex h-[30px] w-fit items-center gap-2 rounded-full border border-outline-variant px-3">
                <span
                  aria-hidden
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: estado?.color }}
                />
                <span className="text-[11px] font-medium text-on-surface">{estado?.label}</span>
              </span>
              {!borrador.publicada && (
                <p className="mt-1.5 text-[10px] font-medium text-on-surface-variant">
                  En borrador: los alumnos todavía no la ven.
                </p>
              )}
            </Seccion>

            <Seccion titulo="Fechas y horas">
              <div className="space-y-2">
                {/* `datetime-local`: la apertura y el cierre llevan hora,
                    porque de eso depende si una entrega llega a tiempo. */}
                <Campo rotulo="Se abre">
                  <SelectorFecha
                    modo="fechaHora"
                    valor={borrador.publicado}
                    onCambio={valor => cambiar({ publicado: valor })}
                    etiqueta="Fecha y hora de apertura"
                    className={`${control} flex items-center justify-between gap-2 text-left`}
                  />
                </Campo>

                <Campo rotulo="Cierra">
                  <SelectorFecha
                    modo="fechaHora"
                    valor={borrador.entrega}
                    min={borrador.publicado}
                    onCambio={valor => cambiar({ entrega: valor })}
                    etiqueta="Fecha y hora de cierre de entregas"
                    className={`${control} flex items-center justify-between gap-2 text-left`}
                  />
                </Campo>

                <p className="flex items-start gap-1.5 pl-1 text-[10px] font-medium leading-[15px] text-on-surface-variant">
                  <Calendar size={12} strokeWidth={1.75} className="mt-px shrink-0" />
                  <span>
                    {borrador.entrega ? (
                      <>
                        Cierra el {etiquetaFechaLarga(borrador.entrega)} ·{' '}
                        {dias < 0
                          ? `hace ${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'día' : 'días'}`
                          : dias === 0
                            ? 'hoy'
                            : `en ${dias} ${dias === 1 ? 'día' : 'días'}`}
                      </>
                    ) : (
                      'Sin fecha de cierre: no vence.'
                    )}
                  </span>
                </p>
              </div>
            </Seccion>

            <Seccion titulo="Tipo y curso">
              <span className="flex h-[30px] w-fit items-center rounded-full border border-outline-variant px-3 text-[11px] font-medium text-on-surface">
                {borrador.tipo}
              </span>
              <span className="mt-2 flex h-[24px] w-fit items-center rounded-full bg-surface-container px-2.5 text-[10px] font-medium text-on-surface-variant">
                {curso}
              </span>
            </Seccion>

            <Seccion titulo="Docente" ultima>
              <span className="flex h-[30px] w-fit max-w-full items-center gap-2 rounded-full border border-outline-variant px-2 pr-3">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[8px] font-bold text-white ${
                    degradados[borrador.docente.length % degradados.length]
                  }`}
                >
                  {iniciales(borrador.docente)}
                </span>
                <span className="min-w-0 truncate text-[11px] font-medium text-on-surface">
                  {borrador.docente}
                </span>
              </span>
            </Seccion>
          </div>

          {/* Consigna y avance */}
          <div className="lg:border-l lg:border-outline-variant lg:pl-5">
            <Seccion titulo="Consigna">
              <textarea
                value={borrador.descripcion}
                onChange={e => cambiar({ descripcion: e.target.value })}
                aria-label="Consigna de la actividad"
                rows={6}
                placeholder="Qué se les pide a los alumnos…"
                className="w-full resize-y rounded-[7px] border border-outline-variant bg-surface px-3 py-2.5 text-[11px] font-medium leading-[17px] text-on-surface outline-none transition-colors placeholder:text-on-surface-variant focus:border-primary"
              />
            </Seccion>

            <Seccion titulo="Entregas" ultima>
              <div className="flex items-center gap-2.5">
                <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-container">
                  <span
                    className="block h-full rounded-full bg-action transition-[width] duration-300"
                    style={{ width: `${avance}%` }}
                  />
                </span>
                <span className="shrink-0 text-[11px] font-semibold tabular-nums text-on-surface">
                  {borrador.entregas}/{borrador.total}
                </span>
              </div>
              <p className="mt-1.5 text-[10px] font-medium text-on-surface-variant">
                {borrador.calificadas} de {borrador.entregas}{' '}
                {borrador.entregas === 1 ? 'entrega calificada' : 'entregas calificadas'}
              </p>
            </Seccion>
          </div>
        </div>
      </div>
    </>
  )
}
