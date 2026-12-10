import { useState } from 'react'
import { ArrowLeft, Save } from 'lucide-react'
import {
  api,
  Esqueleto,
  EstadoCarga,
  useAccion,
  useConsulta,
  useRefrescoVisible,
} from '@kooaly/api'
import { BOTON_PRIMARIO } from '../ui/boton'

/** Puntos para leer: sin los restos de sumar decimales, como 0.30000000000000004. */
const pts = (n: number) => String(Number(n.toFixed(2)))

/**
 * Corrección administrativa de una actividad. Administración puede registrar
 * una nota para toda la nómina, incluso cuando un alumno no presentó trabajo;
 * el servidor valida la matrícula y conserva la misma cadena de calificación.
 *
 * En una evaluación, la nota vacía muestra difuminado lo que el alumno ya
 * tiene seguro con las preguntas de marcar —las únicas que se califican
 * solas—, como piso para decidir la nota.
 */
export default function CalificacionesActividad({
  actividad,
  curso,
  onCerrar,
  onActualizada,
}: {
  /* Solo lo que hace falta para pedir las entregas y rotular la tabla: así
     la puede abrir tanto el tablero como la ficha de material, que traen la
     actividad en formas distintas. */
  actividad: { id: string; titulo: string }
  curso: string
  onCerrar: () => void
  onActualizada: () => void
}) {
  const entregas = useConsulta(
    senal => api.entregasDe(actividad.id, senal),
    [actividad.id],
    { temas: ['entregas', 'calificacion'] }
  )
  /* Solo una evaluación trae lo que sacó cada intento; con eso se sabe que
     hace falta su cuestionario, para saber sobre cuántos puntos se rindió. */
  const esEvaluacion = (entregas.datos ?? []).some(e => e.puntajeIntento !== null)
  const cuestionario = useConsulta(
    senal => (esEvaluacion ? api.cuestionarioDocente(actividad.id, senal) : Promise.resolve(null)),
    [actividad.id, esEvaluacion]
  )
  const puntajeTotal = (cuestionario.datos?.preguntas ?? []).reduce((t, p) => t + p.puntaje, 0)
  /** Lo asegurado con las de marcar, llevado a la nota sobre veinte y truncado: es un piso. */
  const notaMinima = (puntos: number) =>
    puntajeTotal > 0 ? Math.floor((puntos / puntajeTotal) * 20 * 100 + 1e-6) / 100 : null

  const [borradores, setBorradores] = useState<Record<string, string>>({})
  const calificar = useAccion(async (entregaId: string | null, alumnoId: string, nota: number) => {
    await api.calificar({ entregaId: entregaId ?? undefined, actividadId: actividad.id, alumnoId, nota })
    onActualizada()
    entregas.recargar()
  })

  /* Que el alumno entregue o el docente corrija mientras esto está abierto
     relee el libro. El gris se queda en la tabla y no sale mientras hay una
     nota tecleada sin mandar ni una calificación en vuelo. */
  const editando = Object.keys(borradores).length > 0 || calificar.enCurso
  const releyendo = useRefrescoVisible(entregas.refrescando && !editando)

  if ((entregas.cargando && !entregas.datos) || releyendo) return <LibroEsqueleto />

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 flex-wrap items-center gap-3 pb-3 pt-[18px]">
        <button type="button" onClick={onCerrar} aria-label="Volver a actividades" className="text-on-surface-variant hover:text-on-surface">
          <ArrowLeft size={16} strokeWidth={1.75} />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[13px] font-semibold text-on-surface">Calificaciones · {actividad.titulo}</h2>
          <p className="mt-0.5 text-[11px] font-medium text-on-surface-variant">{curso} · cada cambio queda atribuido a administración</p>
          {esEvaluacion && (
            <p className="mt-0.5 text-[11px] font-medium text-on-surface-variant">
              El número difuminado es lo que cada alumno ya tiene seguro con las preguntas de marcar; las de escribir y adjuntar se suman a mano.
            </p>
          )}
        </div>
      </header>

      {/* Solo el fallo: la espera la cuenta el gris de la tabla. */}
      {entregas.error && (
        <EstadoCarga cargando={false} error={entregas.error} recargar={entregas.recargar} que="las entregas" />
      )}
      <div className="min-h-0 flex-1 overflow-auto rounded-[14px] border border-outline-variant">
        <table className="w-full border-separate border-spacing-0">
          <thead className="sticky top-0 z-10 bg-surface">
            <tr className="text-left text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant">
              <th className="border-b border-outline-variant px-4 py-3">Alumno</th>
              <th className="border-b border-outline-variant px-4 py-3">Entrega</th>
              <th className="border-b border-outline-variant px-4 py-3 text-center">Nota / 20</th>
              <th className="border-b border-outline-variant px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {(entregas.datos ?? []).map(entrega => {
              const nombre = `${entrega.nombres} ${entrega.apellidos}`.trim()
              const valor = borradores[entrega.alumnoId] ?? (entrega.nota?.toString() ?? '')
              const puedeGuardar = valor !== '' && Number(valor) >= 0 && Number(valor) <= 20
              const piso =
                entrega.puntajeIntento !== null && entrega.puntajeIntento > 0
                  ? notaMinima(entrega.puntajeIntento)
                  : null
              return (
                <tr key={entrega.alumnoId} className="hover:bg-surface-container-low">
                  <td className="border-b border-outline-variant/60 px-4 py-3 text-xs font-semibold text-on-surface">
                    {nombre}<span className="ml-2 text-[10px] font-medium text-on-surface-variant">{entrega.codigo}</span>
                  </td>
                  <td className="border-b border-outline-variant/60 px-4 py-3 text-[11px] font-medium text-on-surface-variant">
                    {entrega.entregaId
                      ? (entrega.estado === 'tarde' ? 'Entregó tarde' : 'Entregó')
                      : 'Sin entrega · se registrará como nota administrativa'}
                  </td>
                  <td className="border-b border-outline-variant/60 px-4 py-2 text-center">
                    <input type="number" min={0} max={20} step="0.01"
                      value={valor} onChange={e => setBorradores(prev => ({ ...prev, [entrega.alumnoId]: e.target.value }))}
                      placeholder={piso !== null ? String(piso) : undefined}
                      title={piso !== null && entrega.puntajeIntento !== null
                        ? `Con las de marcar ya tiene ${pts(entrega.puntajeIntento)} de ${pts(puntajeTotal)} pts: al menos ${piso} de 20`
                        : undefined}
                      aria-label={`Nota de ${nombre}`}
                      className="h-8 w-20 rounded-[7px] border border-outline-variant bg-surface-container-low px-2 text-center text-xs font-semibold tabular-nums text-on-surface outline-none placeholder:text-on-surface-variant/45 focus:border-primary" />
                  </td>
                  <td className="border-b border-outline-variant/60 px-4 py-2 text-right">
                    <button type="button" disabled={!puedeGuardar || calificar.enCurso} onClick={() => void calificar.ejecutar(entrega.entregaId, entrega.alumnoId, Number(valor))} className={BOTON_PRIMARIO}>
                      <Save size={13} strokeWidth={2} /> Guardar
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function LibroEsqueleto() {
  return <div className="mt-[18px] space-y-3 rounded-[14px] border border-outline-variant p-4">{Array.from({ length: 6 }, (_, i) => <Esqueleto key={i} className="h-12 w-full" />)}</div>
}
