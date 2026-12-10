import { useEffect, useMemo, useState } from 'react'
import { TablaNotasEsqueleto } from '../esqueletos/Tablas'
import { EstadoCarga, useRefrescoVisible } from '@kooaly/api'
import type { AulaPanel } from '../../datos'
import {
  useAlumnosDeAula,
  useAsignacionesDeAula,
  useMatrizNotas,
  useNotasBorrador,
  usePeriodos,
} from '../../datos'
import TablaNotas from '../academico/TablaNotas'
import SelectorBimestre from '../academico/SelectorBimestre'
import PestanasCurso from './PestanasCurso'

/* ────────────────────────────────────────────────────────────
   Notas del aula: un curso por pestaña y, dentro del curso, una
   columna por criterio agrupada bajo su competencia.
   ──────────────────────────────────────────────────────────── */

/** Lo que necesita `AulaConfigPage` para pintar «Guardar» en su encabezado. */
export interface EstadoGuardadoNotas {
  totalPendientes: number
  guardando: boolean
  guardar: () => void
  errorGuardado: string | null
}

export default function NotasAula({
  aula,
  busqueda,
  onEstadoGuardado,
}: {
  aula: AulaPanel
  busqueda: string
  /** El botón vive en el encabezado de la página, no acá: se reporta hacia arriba. */
  onEstadoGuardado?: (estado: EstadoGuardadoNotas) => void
}) {
  const { asignaciones } = useAsignacionesDeAula(aula.id)
  /* El bimestre en el que se registran las notas: se elige, y sin elegir es
     el que está en curso. Cada nota va a su bimestre y las de los demás no se
     tocan; el alumno las ve después en ese mismo bimestre de su libreta. */
  const { periodos, actual } = usePeriodos()
  const [bimestreElegido, setBimestre] = useState<string | null>(null)
  const periodo = periodos.find(p => p.id === bimestreElegido) ?? actual
  const { alumnos } = useAlumnosDeAula(aula.id)

  /* La pestaña guarda la elección del usuario; si aún no eligió —o el curso
     que eligió ya no está— manda la primera asignación que llegó. */
  const [elegida, setElegida] = useState<string | null>(null)
  const activa = asignaciones.find(a => a.id === elegida) ?? asignaciones[0] ?? null

  const {
    grupos,
    notas: notasDelServidor,
    oficiales,
    cargando,
    refrescando,
    error,
    recargar,
  } = useMatrizNotas(activa?.id, periodo?.id)
  const { notas, escribir, totalPendientes, guardar, guardando, errorGuardado } = useNotasBorrador(
    activa,
    periodo,
    notasDelServidor,
    recargar
  )

  useEffect(() => {
    onEstadoGuardado?.({ totalPendientes, guardando, guardar, errorGuardado })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalPendientes, guardando, guardar, errorGuardado])

  const criterios = grupos.filter(g => !g.soloLectura).reduce((s, g) => s + g.columnas.length, 0)

  /* El promedio oficial de cada alumno —el del servidor, que ven también el
     docente y el alumno—, salvo en las filas con notas tecleadas sin guardar:
     ahí se muestra el cálculo en vivo de lo que va a quedar. */
  const promediosOficiales = useMemo(() => {
    const resultado: Record<string, number | null> = {}
    for (const [alumnoId, oficial] of Object.entries(oficiales)) {
      const propias = notas[alumnoId] ?? {}
      const servidor = notasDelServidor[alumnoId] ?? {}
      const editada = Object.keys(propias).some(k => propias[k] !== (servidor[k] ?? null))
      if (!editada) resultado[alumnoId] = oficial
    }
    return resultado
  }, [oficiales, notas, notasDelServidor])

  /* La matriz llega entera o no llega: sin grupos no hay columnas que pintar,
     y la tabla de verdad se quedaría en sus dos cabeceras vacías. */
  const primeraCarga = cargando && grupos.length === 0

  /* Que el docente ponga una nota desde su portal hace releer esta matriz.
     El gris se queda en la tabla —las pestañas de curso y el buscador siguen
     donde estaban— y no llega a verse si la respuesta es rápida.

     Mientras hay algo tecleado sin guardar no se pinta nada: taparle la tabla
     al administrativo le quitaría el foco de la celda y escondería su
     borrador. */
  const releyendo = useRefrescoVisible(refrescando && !totalPendientes && !guardando)

  if (primeraCarga || releyendo) return <TablaNotasEsqueleto />

  return (
    <>
      {/* Solo el fallo: la espera la cuenta el gris de la tabla, y una franja
          que aparecía encima empujaba la tabla entera hacia abajo. */}
      {error && <EstadoCarga cargando={false} error={error} recargar={recargar} que="las notas" />}
      <TablaNotas
        notas={notas}
        grupos={grupos}
        promediosOficiales={promediosOficiales}
        resumen={`${grupos.filter(g => !g.soloLectura).length} competencias · ${criterios} criterios${
          periodo ? ` · ${periodo.nombre}` : ''
        }`}
        alumnos={alumnos}
        busqueda={busqueda}
        onGuardarNota={(alumnoId, criterioId, nota) => escribir(alumnoId, criterioId, nota)}
        onBorrarNota={(alumnoId, criterioId) => escribir(alumnoId, criterioId, null)}
        pestanas={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PestanasCurso
              cursos={asignaciones.map(a => a.curso)}
              activo={activa?.curso ?? ''}
              onElegir={curso => setElegida(asignaciones.find(a => a.curso === curso)?.id ?? null)}
            />
            <SelectorBimestre
              periodos={periodos}
              valor={periodo?.id}
              enCurso={actual?.id}
              onCambio={setBimestre}
            />
          </div>
        }
      />
    </>
  )
}
