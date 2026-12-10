import { useState } from 'react'
import { Lock, Plus, Trash2 } from 'lucide-react'
import {
  api,
  Esqueleto,
  EstadoCarga,
  mensajeAmable,
  romano,
  ROTULO_PERIODO,
  TIPOS_PERIODO,
  useConsulta,
  type CalendarioConfigurable,
  type TipoPeriodo,
  SelectorFecha
} from '@kooaly/api'
import { Seccion, type SeccionForm } from '../ui/formulario'
import { BOTON_FANTASMA, BOTON_ICONO_FANTASMA, BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/boton'

/* ────────────────────────────────────────────────────────────
   Cómo divide el colegio su año: bimestres, trimestres o
   semestres, cuántos y con qué fechas.

   Se edita un borrador y se guarda entero: mover el fin de un
   periodo casi siempre obliga a mover el inicio del siguiente,
   y guardarlos de a uno pasaría por dos periodos solapados. Al
   guardar, el servidor avisa a todos los portales: el selector
   de notas del docente, la libreta del alumno y las libretas del
   panel pasan a tener los periodos nuevos sin recargar.

   Los periodos conservan su identidad —y sus notas—: al cambiar
   de bimestres a trimestres, el I Bimestre pasa a ser el I
   Trimestre. Un periodo con notas o actividades no se quita, y
   uno cerrado no se toca: su acta ya se emitió.
   ──────────────────────────────────────────────────────────── */

type Fila = {
  /** Para React: el id si ya existe, o una clave local si es nuevo. */
  clave: string
  id?: string
  iniciaEn: string
  terminaEn: string
  cerrado: boolean
  registros: number
}

type Borrador = { tipo: TipoPeriodo; filas: Fila[] }

/** Las fechas de siempre del año escolar peruano, por tipo de periodo. */
const PLANTILLA: Record<TipoPeriodo, [string, string][]> = {
  bimestre: [
    ['03-01', '05-10'],
    ['05-13', '07-19'],
    ['08-05', '10-11'],
    ['10-14', '12-20'],
  ],
  trimestre: [
    ['03-01', '05-29'],
    ['06-01', '09-04'],
    ['09-07', '12-18'],
  ],
  semestre: [
    ['03-01', '07-17'],
    ['08-03', '12-18'],
  ],
}

/** Lo mismo que acepta el servidor: más no caben en la libreta. */
const MAXIMO = 8

const DIA_MS = 24 * 60 * 60 * 1000
const aFecha = (texto: string) => new Date(`${texto}T00:00:00Z`)
const aTexto = (fecha: Date) => fecha.toISOString().slice(0, 10)
const sumarDias = (texto: string, dias: number) => aTexto(new Date(aFecha(texto).getTime() + dias * DIA_MS))
const diasEntre = (desde: string, hasta: string) =>
  Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / DIA_MS)

const semanas = (desde: string, hasta: string) => {
  const n = Math.round((diasEntre(desde, hasta) + 1) / 7)
  return n === 1 ? '1 semana' : `${n} semanas`
}

let siguienteClave = 0
const claveNueva = () => `nuevo-${++siguienteClave}`

function desdeServidor(c: CalendarioConfigurable): Borrador {
  return {
    tipo: c.tipo,
    filas: c.periodos.map(p => ({
      clave: p.id,
      id: p.id,
      iniciaEn: p.iniciaEn,
      terminaEn: p.terminaEn,
      cerrado: p.cerradoEn !== null,
      registros: p.registros,
    })),
  }
}

/** Qué está mal en el borrador, fila por fila; vacío si se puede guardar. */
function problemasDe(filas: Fila[], anio: number): Record<string, string> {
  const problemas: Record<string, string> = {}
  const ordenadas = [...filas].sort((a, b) => a.iniciaEn.localeCompare(b.iniciaEn))
  ordenadas.forEach((f, i) => {
    if (!f.iniciaEn || !f.terminaEn) problemas[f.clave] = 'Faltan las fechas'
    else if (f.terminaEn <= f.iniciaEn) problemas[f.clave] = 'El fin tiene que ser después del inicio'
    else if (!f.iniciaEn.startsWith(`${anio}-`) || !f.terminaEn.startsWith(`${anio}-`))
      problemas[f.clave] = `Las fechas tienen que caer dentro de ${anio}`
    else {
      const siguiente = ordenadas[i + 1]
      if (siguiente?.iniciaEn && siguiente.iniciaEn <= f.terminaEn)
        problemas[siguiente.clave] = 'Empieza antes de que termine el anterior'
    }
  })
  return problemas
}

const iguales = (a: Borrador, b: Borrador) =>
  a.tipo === b.tipo &&
  a.filas.length === b.filas.length &&
  a.filas.every(
    (f, i) =>
      f.id === b.filas[i].id &&
      f.iniciaEn === b.filas[i].iniciaEn &&
      f.terminaEn === b.filas[i].terminaEn
  )

export default function PeriodosAcademicos({ seccion }: { seccion: SeccionForm }) {
  const consulta = useConsulta(senal => api.periodosConfigurables(senal), [], {
    temas: ['institucion', 'calificacion', 'actividades'],
  })
  const servidor = consulta.datos

  const [borrador, setBorrador] = useState<Borrador | null>(null)
  const [servidorVisto, setServidorVisto] = useState(servidor)
  const [guardando, setGuardando] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)

  /* Llega otra versión del servidor —la guardó esta pestaña u otra—: si no
     hay nada a medio editar, se muestra la nueva. Con cambios sin guardar se
     conservan: pisarlos sería perder lo que se estaba escribiendo. */
  if (servidorVisto !== servidor) {
    setServidorVisto(servidor)
    if (servidor && (!borrador || (servidorVisto && iguales(borrador, desdeServidor(servidorVisto)))))
      setBorrador(desdeServidor(servidor))
  }

  if (consulta.cargando || !servidor || !borrador) {
    return (
      <Seccion id={seccion.id} titulo={seccion.titulo} descripcion={seccion.descripcion}>
        <EstadoCarga
          cargando={false}
          error={consulta.error}
          recargar={consulta.recargar}
          que="los periodos"
        />
        {!consulta.error && (
          <div aria-busy className="flex flex-col gap-3">
            <Esqueleto className="h-9 w-72 rounded-full" />
            <Esqueleto className="h-8 w-full rounded-lg" />
            {Array.from({ length: 4 }, (_, i) => (
              <Esqueleto key={i} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        )}
      </Seccion>
    )
  }

  const anio = servidor.anio
  const rotulo = ROTULO_PERIODO[borrador.tipo]
  const original = desdeServidor(servidor)
  const cambiado = !iguales(borrador, original)
  const problemas = problemasDe(borrador.filas, anio)
  const hayCerrados = original.filas.some(f => f.cerrado)

  /* Lo que se perdería al guardar: periodos que se quitan con notas. */
  const quitadosConDatos = original.filas.filter(
    f => f.registros > 0 && !borrador.filas.some(b => b.id === f.id)
  )

  const cambiar = (filas: Fila[]) => {
    setGuardado(false)
    setFallo(null)
    setBorrador({ ...borrador, filas })
  }

  const elegirTipo = (tipo: TipoPeriodo) => {
    if (tipo === borrador.tipo) return
    setGuardado(false)
    setFallo(null)
    if (tipo === original.tipo) {
      setBorrador(original)
      return
    }
    /* Las fechas de siempre del tipo nuevo, reusando los periodos de antes
       por su lugar: el I Bimestre pasa a ser el I Trimestre con sus notas. */
    const ordenadas = [...original.filas].sort((a, b) => a.iniciaEn.localeCompare(b.iniciaEn))
    setBorrador({
      tipo,
      filas: PLANTILLA[tipo].map(([inicia, termina], i) => {
        const previa = ordenadas[i]
        return {
          clave: previa?.clave ?? claveNueva(),
          id: previa?.id,
          iniciaEn: `${anio}-${inicia}`,
          terminaEn: `${anio}-${termina}`,
          cerrado: false,
          registros: previa?.registros ?? 0,
        }
      }),
    })
  }

  const ultimoFin = borrador.filas.reduce((max, f) => (f.terminaEn > max ? f.terminaEn : max), '')
  const finDeAnio = `${anio}-12-31`
  const hayLugar = !ultimoFin || ultimoFin < finDeAnio

  const anadir = () => {
    const inicia = ultimoFin ? sumarDias(ultimoFin, 1) : `${anio}-03-01`
    const propuesto = sumarDias(inicia, 55)
    cambiar([
      ...borrador.filas,
      {
        clave: claveNueva(),
        iniciaEn: inicia,
        terminaEn: propuesto > finDeAnio ? finDeAnio : propuesto,
        cerrado: false,
        registros: 0,
      },
    ])
  }

  const guardar = async () => {
    setGuardando(true)
    setFallo(null)
    try {
      const nuevo = await api.guardarPeriodos({
        tipo: borrador.tipo,
        periodos: borrador.filas.map(f => ({
          ...(f.id ? { id: f.id } : {}),
          iniciaEn: f.iniciaEn,
          terminaEn: f.terminaEn,
        })),
      })
      setBorrador(desdeServidor(nuevo))
      setGuardado(true)
      consulta.recargar()
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  /* En pantalla, siempre en orden de fechas: el número sale de ahí. */
  const ordenadas = [...borrador.filas].sort((a, b) =>
    (a.iniciaEn || '9').localeCompare(b.iniciaEn || '9')
  )

  return (
    <Seccion id={seccion.id} titulo={seccion.titulo} descripcion={seccion.descripcion}>
      {/* ── Tipo de periodo ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="radiogroup"
          aria-label="Tipo de periodo"
          className="flex items-center gap-0.5 rounded-full bg-surface-container p-[3px]"
        >
          {TIPOS_PERIODO.map(tipo => {
            const activo = tipo === borrador.tipo
            const bloqueado = hayCerrados && tipo !== original.tipo
            return (
              <button
                key={tipo}
                type="button"
                role="radio"
                aria-checked={activo}
                disabled={bloqueado}
                title={bloqueado ? 'Con un periodo cerrado no se puede cambiar el tipo' : undefined}
                onClick={() => elegirTipo(tipo)}
                className={`h-8 rounded-full px-4 text-[12px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40 ${
                  activo
                    ? 'bg-surface text-on-surface shadow-xs'
                    : 'text-on-surface-variant enabled:hover:text-on-surface'
                }`}
              >
                {ROTULO_PERIODO[tipo].plural}
              </button>
            )
          })}
        </div>
        <p className="text-[11px] font-medium text-on-surface-variant">
          Año lectivo {anio} · {borrador.filas.length}{' '}
          {borrador.filas.length === 1 ? rotulo.singular.toLowerCase() : rotulo.plural.toLowerCase()}
        </p>
      </div>

      {/* ── El año de un vistazo ── */}
      <LineaDelAnio anio={anio} filas={ordenadas} />

      {/* ── Cada periodo ── */}
      <ul className="flex flex-col">
        {ordenadas.map((f, i) => {
          const problema = problemas[f.clave]
          const quitable = !f.cerrado && f.registros === 0 && borrador.filas.length > 1
          return (
            <li
              key={f.clave}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-outline-variant py-3 last:border-b-0"
            >
              <div className="w-[128px] shrink-0">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-on-surface">
                  {romano(i + 1)} {rotulo.singular}
                  {f.cerrado && (
                    <Lock
                      size={12}
                      strokeWidth={2.25}
                      className="text-on-surface-variant"
                      aria-label="Cerrado"
                    />
                  )}
                </p>
                <p className="text-[10px] font-medium text-on-surface-variant">
                  {f.cerrado
                    ? 'Cerrado'
                    : f.registros > 0
                      ? `${f.registros} ${f.registros === 1 ? 'registro' : 'registros'}`
                      : f.id
                        ? 'Sin registros'
                        : 'Nuevo'}
                </p>
              </div>

              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <CampoFecha
                  rotulo={`Inicio del ${romano(i + 1)} ${rotulo.singular}`}
                  valor={f.iniciaEn}
                  anio={anio}
                  deshabilitado={f.cerrado}
                  error={!!problema}
                  onCambio={v =>
                    cambiar(borrador.filas.map(x => (x.clave === f.clave ? { ...x, iniciaEn: v } : x)))
                  }
                />
                <span className="text-[11px] text-on-surface-variant">→</span>
                <CampoFecha
                  rotulo={`Fin del ${romano(i + 1)} ${rotulo.singular}`}
                  valor={f.terminaEn}
                  anio={anio}
                  deshabilitado={f.cerrado}
                  error={!!problema}
                  onCambio={v =>
                    cambiar(borrador.filas.map(x => (x.clave === f.clave ? { ...x, terminaEn: v } : x)))
                  }
                />
                <span className="text-[11px] font-medium text-on-surface-variant">
                  {problema ? (
                    <span className="text-error">{problema}</span>
                  ) : (
                    f.iniciaEn && f.terminaEn && semanas(f.iniciaEn, f.terminaEn)
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={() => cambiar(borrador.filas.filter(x => x.clave !== f.clave))}
                disabled={!quitable}
                aria-label={`Quitar el ${romano(i + 1)} ${rotulo.singular}`}
                title={
                  f.cerrado
                    ? 'Está cerrado: su acta ya se emitió'
                    : f.registros > 0
                      ? 'Tiene notas o actividades: no se puede quitar'
                      : borrador.filas.length === 1
                        ? 'El año necesita al menos un periodo'
                        : 'Quitar'
                }
                className={`${BOTON_ICONO_FANTASMA} hover:text-error`}
              >
                <Trash2 size={15} strokeWidth={2} />
              </button>
            </li>
          )
        })}
      </ul>

      {quitadosConDatos.length > 0 && (
        <p role="alert" className="text-[11px] font-medium text-error">
          {quitadosConDatos.length === 1 ? 'Un periodo' : `${quitadosConDatos.length} periodos`} con
          notas o actividades quedaría fuera con {rotulo.plural.toLowerCase()}. Agregá{' '}
          {rotulo.plural.toLowerCase()} hasta cubrirlos o elegí otro tipo.
        </p>
      )}
      {fallo && (
        <p role="alert" className="text-[11px] font-medium text-error">
          {fallo}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">
        <button
          type="button"
          onClick={anadir}
          disabled={borrador.filas.length >= MAXIMO || !hayLugar}
          title={
            borrador.filas.length >= MAXIMO
              ? `Hasta ${MAXIMO} periodos: más no caben en la libreta`
              : !hayLugar
                ? 'El último periodo llega a fin de año: acortalo para hacer lugar'
                : undefined
          }
          className={BOTON_SECUNDARIO}
        >
          <Plus size={16} strokeWidth={2} />
          Añadir {rotulo.singular.toLowerCase()}
        </button>

        <div className="flex items-center gap-2">
          {guardado && !cambiado && (
            <span className="text-[11px] font-medium text-on-surface-variant">
              Guardado: ya se ve en todos los portales
            </span>
          )}
          {cambiado && (
            <>
              <button
                type="button"
                onClick={() => {
                  setBorrador(original)
                  setFallo(null)
                }}
                className={BOTON_FANTASMA}
              >
                Descartar
              </button>
              <button
                type="button"
                onClick={() => void guardar()}
                disabled={
                  guardando || Object.keys(problemas).length > 0 || quitadosConDatos.length > 0
                }
                className={BOTON_PRIMARIO}
              >
                {guardando ? 'Guardando…' : 'Guardar periodos'}
              </button>
            </>
          )}
        </div>
      </div>
    </Seccion>
  )
}

/** Una fecha del año lectivo, del alto de los controles de la ficha. */
function CampoFecha({
  rotulo,
  valor,
  anio,
  deshabilitado,
  error,
  onCambio,
}: {
  rotulo: string
  valor: string
  anio: number
  deshabilitado: boolean
  error: boolean
  onCambio: (valor: string) => void
}) {
  return (
    <div className="w-[150px]">
      <SelectorFecha
        modo="fecha"
        etiqueta={rotulo}
        valor={valor}
        min={`${anio}-01-01`}
        max={`${anio}-12-31`}
        disabled={deshabilitado}
        placeholder="Elegir"
        onCambio={v => v && onCambio(v)}
        className={`flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-[7px] border bg-surface px-3 text-left text-[12px] font-medium tabular-nums outline-none transition-colors hover:bg-surface-container-low focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-60 ${
          error ? 'border-error' : 'border-outline-variant'
        }`}
      />
    </div>
  )
}

/**
 * El año de enero a diciembre con cada periodo en su lugar. Los huecos entre
 * uno y otro son las vacaciones: se ven sin tener que comparar fechas.
 */
function LineaDelAnio({ anio, filas }: { anio: number; filas: Fila[] }) {
  const inicio = `${anio}-01-01`
  const total = diasEntre(inicio, `${anio}-12-31`) + 1
  const meses = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

  return (
    <div aria-hidden className="flex flex-col gap-1">
      <div className="relative h-8 overflow-hidden rounded-lg bg-surface-container-low">
        {filas.map((f, i) => {
          if (!f.iniciaEn || !f.terminaEn || f.terminaEn <= f.iniciaEn) return null
          const desde = Math.max(0, diasEntre(inicio, f.iniciaEn))
          const hasta = Math.min(total, diasEntre(inicio, f.terminaEn) + 1)
          if (hasta <= desde) return null
          return (
            <div
              key={f.clave}
              className="absolute inset-y-1 flex items-center justify-center rounded-md bg-primary-container text-[11px] font-bold text-on-primary-container"
              style={{
                left: `${(desde / total) * 100}%`,
                width: `${((hasta - desde) / total) * 100}%`,
              }}
            >
              {romano(i + 1)}
            </div>
          )
        })}
      </div>
      <div className="grid grid-cols-12 text-center text-[9px] font-semibold text-on-surface-variant">
        {meses.map((m, i) => (
          <span key={i}>{m}</span>
        ))}
      </div>
    </div>
  )
}
