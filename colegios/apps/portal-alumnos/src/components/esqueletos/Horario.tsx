import { Esqueleto, ZonaEsqueleto } from '@kooaly/api'
import { diasHorario, horasHorario } from '../../data/horario'

/**
 * Esqueleto del calendario semanal.
 *
 * La rejilla de `CalendarioSemanal` se pinta aunque no haya un solo bloque
 * —son las columnas del colegio, no los datos—, así que lo que falta mientras
 * carga no es el marco sino las clases. Este esqueleto reconstruye el marco
 * con las mismas medidas y reparte bloques grises por la semana, para que el
 * hueco se lea como un horario que está llegando y no como una tabla vacía.
 *
 * Las dos medidas están copiadas de `CalendarioSemanal` porque allá son
 * constantes privadas del módulo. Si cambian, hay que cambiarlas acá: es el
 * precio de no exportar constantes desde un archivo de componente, que le
 * rompería el refresco en caliente a Vite.
 */
const ALTO_CABECERA = 44
const ALTO_HORA = 96

const COLUMNAS = {
  gridTemplateColumns: `56px repeat(${diasHorario.length}, 1fr)`,
}

/**
 * Dónde cae cada bloque de mentira: columna (0 = lunes), hora de arranque
 * contada desde el inicio de la jornada, y cuánto dura.
 *
 * Está escrito a mano y no sorteado porque un horario de verdad no reparte
 * las clases al azar: se agrupan por la mañana, dejan huecos y alguna cae
 * suelta a última hora. Fijo, además, no cambia de forma en cada render.
 */
const FANTASMAS: { dia: number; desde: number; alto: number }[] = [
  { dia: 0, desde: 0, alto: 1.5 },
  { dia: 0, desde: 2, alto: 1 },
  { dia: 1, desde: 0.5, alto: 1 },
  { dia: 1, desde: 2, alto: 2 },
  { dia: 2, desde: 0, alto: 1 },
  { dia: 2, desde: 1.5, alto: 1.5 },
  { dia: 3, desde: 1, alto: 2 },
  { dia: 4, desde: 0, alto: 1.5 },
  { dia: 4, desde: 3, alto: 1 },
  { dia: 5, desde: 1, alto: 1 },
]

export function CalendarioEsqueleto() {
  return (
    <ZonaEsqueleto
      que="tu horario"
      className="overflow-hidden rounded-[14px] bg-surface"
    >
      <div className="overflow-x-auto">
        <div
          className="flex min-w-[880px] flex-col"
          style={{ height: ALTO_CABECERA + horasHorario.length * ALTO_HORA }}
        >
          {/* Cabecera de días: los nombres son fijos, así que van de verdad;
              lo que se tapa es el número del día, que sí depende de la fecha. */}
          <div
            className="grid shrink-0 border-b border-outline-variant"
            style={{ ...COLUMNAS, height: ALTO_CABECERA }}
          >
            <div className="border-r border-outline-variant" />
            {diasHorario.map((dia, i) => (
              <div
                key={dia}
                className={`flex items-center justify-center gap-1.5 text-xs font-semibold text-on-surface ${
                  i < diasHorario.length - 1 ? 'border-r border-outline-variant' : ''
                }`}
              >
                <span className="truncate">{dia}</span>
                <Esqueleto className="h-[22px] w-[22px] rounded-full" />
              </div>
            ))}
          </div>

          {/* Cuerpo: la columna de horas, la rejilla y los bloques encima */}
          <div className="relative min-h-0 flex-1">
            <div className="absolute inset-0 grid" style={COLUMNAS}>
              <div className="flex flex-col border-r border-outline-variant">
                {horasHorario.map((_, i) => (
                  <div
                    key={i}
                    className="flex shrink-0 justify-center pt-1.5"
                    style={{ height: ALTO_HORA }}
                  >
                    <Esqueleto className="h-3 w-9" />
                  </div>
                ))}
              </div>

              {diasHorario.map((dia, i) => (
                <div
                  key={dia}
                  className={`relative ${
                    i < diasHorario.length - 1 ? 'border-r border-outline-variant' : ''
                  }`}
                >
                  {/* Las líneas de cada hora */}
                  {horasHorario.slice(1).map((_, h) => (
                    <div
                      key={h}
                      className="absolute inset-x-0 border-t border-outline-variant/60"
                      style={{ top: (h + 1) * ALTO_HORA }}
                    />
                  ))}

                  {FANTASMAS.filter(f => f.dia === i).map((f, n) => (
                    <Esqueleto
                      key={n}
                      className="absolute inset-x-1.5 rounded-lg"
                      /* `- 6` deja el mismo aire entre bloques contiguos que
                         tienen las tarjetas de clase de verdad. */
                      style={{ top: f.desde * ALTO_HORA + 3, height: f.alto * ALTO_HORA - 6 }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </ZonaEsqueleto>
  )
}

/**
 * Filas del panel «Mañana».
 *
 * Gemelas de `FilaClase`: el filete del color del curso a la izquierda, el
 * nombre con el docente debajo y la hora a la derecha. Va aparte de las filas
 * de «Mis notas» porque aquella lleva la nota en una píldora y esta el filete
 * de color: son dos formas distintas y un solo esqueleto no puede parecerse a
 * las dos.
 *
 * Solo el interior: el marco y el título los pone `PanelLateral`, que son
 * rótulos de la interfaz y no esperan a la red.
 */
export function FilasClaseEsqueleto({ filas = 4 }: { filas?: number }) {
  return (
    <ZonaEsqueleto que="las clases de mañana" className="flex flex-col">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="-mx-2 flex items-center gap-3 px-2 py-2.5">
          <Esqueleto className="h-8 w-1 rounded-full" />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Esqueleto className="h-3 w-[70%]" />
            <Esqueleto className="h-2.5 w-[50%]" />
          </span>
          <Esqueleto className="h-3 w-10" />
        </div>
      ))}
    </ZonaEsqueleto>
  )
}

/**
 * El cuerpo del panel de asistencia.
 *
 * Va aparte de las filas de clase porque es otra forma: una cifra grande, la
 * barra del reparto del mes y tres renglones con su punto de color. Y hace
 * falta justamente por la cifra: el resumen se calcula sobre una lista vacía
 * y da «—% de 0 clases · Presentes 0 · Faltas 0», que se lee como un mes sin
 * asistir en vez de como un dato que todavía no llegó.
 *
 * El título del panel no se toca: lo pone `PanelLateral` y no espera a nadie.
 */
export function ResumenAsistenciaEsqueleto() {
  return (
    <ZonaEsqueleto que="tu asistencia">
      <div className="mt-3 flex items-end gap-2">
        <Esqueleto className="h-9 w-20" />
        <Esqueleto className="mb-1 h-3.5 w-24" />
      </div>

      {/* La barra del reparto del mes */}
      <Esqueleto className="mt-3 h-2 w-full rounded-full" />

      <div className="mt-3 flex flex-col gap-1.5">
        {['w-20', 'w-28', 'w-14'].map((ancho, i) => (
          <span key={i} className="flex items-center gap-2">
            <Esqueleto className="h-2 w-2 rounded-full" />
            <Esqueleto className={`h-3 ${ancho} flex-none`} />
            <Esqueleto className="ml-auto h-3 w-5" />
          </span>
        ))}
      </div>
    </ZonaEsqueleto>
  )
}
