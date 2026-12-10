import { useLayoutEffect, useRef, useState } from 'react'
import { Download, FileText, LoaderCircle } from 'lucide-react'
import { Esqueleto, EstadoCarga, useRefrescoVisible } from '@kooaly/api'
import { BOTON_PRIMARIO } from '../ui/boton'
import { useInstitucion } from '../../institucion/contexto'
import { descargarBoleta } from './descargar'
import { descargarBoletasDeAula } from './descargarAula'
import { MEDIDA, romanosDe } from './modelo'
import { plantillaDe } from './plantillas'
import { useDatosBoleta } from './useDatosBoleta'

/* ────────────────────────────────────────────────────────────
   El panel derecho de «Notas y Libretas»: la boleta del alumno
   elegido, tal como va a salir impresa, y el botón para bajarla.

   La vista previa es HTML y se arma con los mismos datos que el
   PDF: lo que se ve acá es lo que se descarga.
   ──────────────────────────────────────────────────────────── */

/** El ancho de la hoja A4 en píxeles de CSS (1 pt = 4/3 px). */
const ANCHO_HOJA_PX = (MEDIDA.pagina.ancho * 4) / 3

/** Aire entre la hoja y el borde del panel, a cada lado. */
const AIRE_PX = 24

export default function PanelBoleta({
  alumnoId,
  nombre,
  salon,
}: {
  alumnoId: string
  nombre: string
  salon: string
}) {
  const [elegido, setElegido] = useState<number | null>(null)
  const {
    datos,
    bimestre,
    disponibles,
    total,
    rotulo,
    cargando,
    refrescando,
    error,
    recargar,
    alumnosDelAula,
    cargarDatosDeAlumno,
    listoParaLote,
  } = useDatosBoleta(alumnoId, salon, elegido)

  /* El diseño lo elige el colegio en Configuración → Plantillas. */
  const plantilla = plantillaDe(useInstitucion().datos?.plantillaBoleta)
  const Vista = plantilla.Vista

  const [generando, setGenerando] = useState(false)
  const [progresoLote, setProgresoLote] = useState<{ terminadas: number; total: number } | null>(
    null
  )
  const [fallo, setFallo] = useState<string | null>(null)

  /* La hoja se dibuja a tamaño real y se encoge para entrar en el panel:
     así las medidas en puntos siguen siendo las del papel. */
  const lienzo = useRef<HTMLDivElement>(null)
  const [escala, setEscala] = useState(1)
  useLayoutEffect(() => {
    const el = lienzo.current
    if (!el) return
    const medir = () =>
      setEscala(Math.min(1, Math.max(0.3, (el.clientWidth - AIRE_PX * 2) / ANCHO_HOJA_PX)))
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  /* Una nota o una asistencia cargada desde otro portal relee la boleta. El
     gris cubre la hoja y nada más: el selector y el botón no se mueven. */
  const releyendo = useRefrescoVisible(refrescando && !generando)

  const descargar = async () => {
    if (!datos) return
    setGenerando(true)
    setFallo(null)
    try {
      await descargarBoleta(datos, plantilla)
    } catch {
      setFallo('No se pudo generar el PDF. Probá de nuevo.')
    } finally {
      setGenerando(false)
    }
  }

  const descargarAula = async () => {
    if (!datos || progresoLote) return
    if (alumnosDelAula.length === 0) {
      setFallo('Este salón no tiene alumnos matriculados para generar boletas.')
      return
    }
    if (!listoParaLote) return
    setProgresoLote({ terminadas: 0, total: alumnosDelAula.length })
    setFallo(null)
    try {
      await descargarBoletasDeAula({
        alumnos: alumnosDelAula,
        cargarDatos: cargarDatosDeAlumno,
        plantilla,
        alAvanzar: ({ terminadas, total }) => setProgresoLote({ terminadas, total }),
      })
    } catch (causa) {
      /* La emisión corre en un worker; mostrar su causa concreta permite
         corregir una boleta o una respuesta de datos en vez de ocultarla
         detrás del mismo aviso para cualquier fallo. */
      setFallo(
        causa instanceof Error && causa.message
          ? causa.message
          : 'No se pudieron generar las boletas del salón. Probá de nuevo.'
      )
    } finally {
      setProgresoLote(null)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* ── Encabezado: qué boleta es y qué se puede hacer con ella ─── */}
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-outline-variant px-[18px] py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-on-surface">Boleta de notas</p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-on-surface-variant">
            {nombre} · {salon}
          </p>
        </div>

        {/* Qué bimestre se emite. Los que todavía no empezaron no se ofrecen:
            su boleta saldría vacía. */}
        <div
          role="radiogroup"
          aria-label={`${rotulo.singular} de la boleta`}
          className="flex shrink-0 items-center gap-1"
        >
          {romanosDe(total).map((romano, i) => {
            const numero = i + 1
            const posible = disponibles.includes(numero)
            const activo = numero === bimestre
            return (
              <button
                key={romano}
                type="button"
                role="radio"
                aria-checked={activo}
                aria-label={`${rotulo.singular} ${romano}`}
                disabled={!posible}
                onClick={() => setElegido(numero)}
                className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-35 ${
                  activo
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant enabled:hover:bg-surface-container enabled:hover:text-on-surface'
                }`}
              >
                {romano}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => void descargar()}
          disabled={!datos || generando}
          className={BOTON_PRIMARIO}
        >
          {generando ? (
            <LoaderCircle size={16} strokeWidth={2} className="animate-spin" />
          ) : (
            <Download size={16} strokeWidth={2} />
          )}
          {generando ? 'Generando…' : 'Descargar'}
        </button>

        {/* Un ZIP conserva una boleta PDF independiente por estudiante y evita
            que el navegador abra decenas de descargas separadas. */}
        <button
          type="button"
          onClick={() => void descargarAula()}
          disabled={!datos || !listoParaLote || generando || progresoLote !== null}
          title={
            alumnosDelAula.length === 0
              ? 'Este salón no tiene alumnos matriculados.'
              : 'Generar un ZIP con una boleta PDF por alumno del salón'
          }
          className="inline-flex h-9 items-center gap-2 rounded-[7px] border border-outline-variant bg-surface px-3.5 text-xs font-semibold text-on-surface shadow-xs outline-none transition-colors hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          {progresoLote ? (
            <LoaderCircle size={16} strokeWidth={2} className="animate-spin" />
          ) : (
            <FileText size={16} strokeWidth={2} />
          )}
          {progresoLote
            ? `${progresoLote.terminadas}/${progresoLote.total}`
            : `Todo el salón (${alumnosDelAula.length})`}
        </button>
      </header>

      {progresoLote && (
        <div aria-live="polite" className="shrink-0 border-b border-outline-variant bg-surface-container-low px-[18px] py-2">
          <p className="text-[11px] font-medium text-on-surface-variant">
            Generando {progresoLote.terminadas} de {progresoLote.total} boletas. Podés seguir usando el
            portal mientras termina.
          </p>
        </div>
      )}

      {(error || fallo) && (
        <div className="shrink-0 px-[18px] pt-3">
          {error ? (
            <EstadoCarga cargando={false} error={error} recargar={recargar} que="la boleta" />
          ) : (
            <p role="alert" className="text-xs font-medium text-error">
              {fallo}
            </p>
          )}
        </div>
      )}

      {/* ── La hoja, sobre un lienzo un paso más oscuro que el panel ─── */}
      <div
        ref={lienzo}
        className="min-h-0 flex-1 overflow-auto overscroll-contain bg-surface-container-low dark:bg-surface-container-lowest"
      >
        <div className="flex justify-center py-6" style={{ paddingInline: AIRE_PX }}>
          {(cargando && !datos) || releyendo ? (
            <HojaEsqueleto escala={escala} />
          ) : datos ? (
            /* `zoom` y no `transform: scale`: encoge también el espacio que
               ocupa, así el scroll del lienzo mide la hoja escalada y no la
               de tamaño real. */
            <div style={{ zoom: escala }}>
              <Vista datos={datos} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

/** Mientras no se elige a nadie: qué va a aparecer acá. */
export function PanelBoletaVacio() {
  return (
    <div className="m-auto flex max-w-[320px] flex-col items-center gap-2 px-6 py-16 text-center">
      <FileText size={22} strokeWidth={1.75} className="text-on-surface-variant" />
      <p className="text-[13px] font-semibold text-on-surface">Elegí un alumno</p>
      <p className="text-[11px] font-medium leading-4 text-on-surface-variant">
        Vas a ver su boleta de notas tal como sale impresa, y la vas a poder descargar en PDF.
      </p>
    </div>
  )
}

/**
 * La hoja en gris: el mismo tamaño y los mismos bloques que la boleta.
 *
 * Es blanca como la de verdad y no del color del panel, para que al llegar
 * los datos no cambie de tono: solo se llenan los bloques.
 */
function HojaEsqueleto({ escala }: { escala: number }) {
  return (
    <div
      role="status"
      aria-busy
      className="flex flex-col gap-4 rounded-[2px] bg-white p-8 shadow-sm"
      style={{ width: ANCHO_HOJA_PX * escala, minHeight: ((MEDIDA.pagina.alto * 4) / 3) * escala }}
    >
      <span className="sr-only">Cargando la boleta…</span>
      <div className="flex items-center gap-4">
        <Esqueleto className="h-16 w-16 rounded-full" />
        <div className="flex flex-1 flex-col items-center gap-2">
          <Esqueleto className="h-3 w-1/3" />
          <Esqueleto className="h-5 w-1/2" />
          <Esqueleto className="h-4 w-2/3" />
        </div>
      </div>
      <Esqueleto className="h-6 w-full rounded-full" />
      {Array.from({ length: 9 }, (_, i) => (
        <Esqueleto key={i} className={`w-full ${i % 3 === 0 ? 'h-10' : 'h-6'}`} />
      ))}
      <Esqueleto className="h-20 w-1/2" />
    </div>
  )
}
