import { useMemo, useState, type KeyboardEvent } from 'react'
import { Check, Sparkles } from 'lucide-react'
import { api, mensajeAmable, useRotuloPeriodo } from '@kooaly/api'
import { Seccion, type SeccionForm } from '../ui/formulario'
import { useInstitucion } from '../../institucion/contexto'
import { useAreas, usePeriodos } from '../../datos'
import {
  LISTA_PLANTILLAS,
  muestraBoleta,
  plantillaDe,
  type PlantillaLibreta,
} from '../boleta/plantillas'
import type { DatosBoleta } from '../boleta/modelo'

/* ────────────────────────────────────────────────────────────
   El selector de diseños de libreta.

   Recorre `LISTA_PLANTILLAS`: hoy trae solo el Modelo Base, y
   cada diseño que se sume ahí aparece como una tarjeta más, con
   su miniatura dibujada por la propia plantilla. La miniatura
   lleva el nombre, el logo y las áreas reales del colegio, así
   se ve cómo va a quedar y no un dibujo genérico.
   ──────────────────────────────────────────────────────────── */

/** Una A4 mide 794 px de ancho; así entra entera en la tarjeta. */
const ESCALA_MINIATURA = 0.34

/** Se ve la cabecera y el comienzo de la tabla: lo que distingue a un diseño. */
const ALTO_MINIATURA = 230

export default function PlantillasLibreta({ seccion }: { seccion: SeccionForm }) {
  const { datos, logo, bajandoLogo, aplicar } = useInstitucion()
  const { areas } = useAreas()
  const { periodos } = usePeriodos()
  const rotulo = useRotuloPeriodo()
  const cantidad = periodos.length || 4
  const elegida = plantillaDe(datos?.plantillaBoleta).clave

  const [fallo, setFallo] = useState<string | null>(null)
  const [guardando, setGuardando] = useState<string | null>(null)

  const muestra = useMemo(
    () =>
      muestraBoleta({
        nombre: datos?.nombre ?? null,
        escudo: bajandoLogo ? null : logo,
        areas: areas.map(a => a.nombre),
        periodos: { cantidad, ...rotulo },
      }),
    [datos?.nombre, logo, bajandoLogo, areas, cantidad, rotulo]
  )

  const elegir = async (clave: string) => {
    if (clave === elegida || guardando) return
    setGuardando(clave)
    setFallo(null)
    try {
      aplicar(await api.editarInstitucion({ plantillaBoleta: clave }))
    } catch (problema) {
      setFallo(mensajeAmable(problema))
    } finally {
      setGuardando(null)
    }
  }

  return (
    <Seccion id={seccion.id} titulo={seccion.titulo} descripcion={seccion.descripcion}>
      {fallo && (
        <p role="alert" className="text-[11px] font-medium text-error">
          {fallo}
        </p>
      )}

      <div
        role="radiogroup"
        aria-label="Plantilla de libreta"
        className="grid gap-4 sm:grid-cols-2"
      >
        {LISTA_PLANTILLAS.map(plantilla => (
          <TarjetaPlantilla
            key={plantilla.clave}
            plantilla={plantilla}
            activa={plantilla.clave === elegida}
            guardando={guardando === plantilla.clave}
            muestra={muestra}
            onElegir={() => void elegir(plantilla.clave)}
          />
        ))}

        {/* Lo que viene: ocupa el lugar de la próxima tarjeta, sin ser elegible. */}
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-2 rounded-2xl bg-surface-container-low p-6 text-center">
          <Sparkles size={20} strokeWidth={2} className="text-on-surface-variant" />
          <p className="text-[12px] font-semibold text-on-surface">Más diseños</p>
          <p className="max-w-[220px] text-[11px] leading-4 text-on-surface-variant">
            Próximamente vas a poder elegir otros modelos de libreta. Por ahora, todas salen con
            el Modelo Base.
          </p>
        </div>
      </div>
    </Seccion>
  )
}

function TarjetaPlantilla({
  plantilla,
  activa,
  guardando,
  muestra,
  onElegir,
}: {
  plantilla: PlantillaLibreta
  activa: boolean
  guardando: boolean
  muestra: DatosBoleta
  onElegir: () => void
}) {
  const Vista = plantilla.Vista

  /* Un `div` con papel de radio y no un `<button>`: la miniatura es la hoja
     entera, con encabezados y tablas que un botón no puede contener. */
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onElegir()
    }
  }

  return (
    <div
      role="radio"
      aria-checked={activa}
      aria-label={plantilla.nombre}
      tabIndex={0}
      onClick={onElegir}
      onKeyDown={teclas}
      className={`flex cursor-pointer flex-col overflow-hidden rounded-2xl bg-surface-container-low outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-primary ${
        activa ? 'ring-2 ring-primary' : 'hover:shadow-md'
      } ${guardando ? 'opacity-60' : ''}`}
    >
      <div
        aria-hidden
        className="pointer-events-none relative flex shrink-0 justify-center overflow-hidden pt-4 dark:bg-surface-container-lowest"
        style={{ height: ALTO_MINIATURA, contain: 'size' }}
      >
        <div style={{ zoom: ESCALA_MINIATURA }}>
          <Vista datos={muestra} />
        </div>
        {/* La hoja se corta abajo: un velo la funde con la tarjeta. */}
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-surface-container-low to-transparent dark:from-surface-container-lowest" />
      </div>

      <div className="flex items-start gap-3 bg-surface px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-on-surface">{plantilla.nombre}</p>
          <p className="mt-1 text-[11px] leading-4 text-on-surface-variant">
            {plantilla.descripcion}
          </p>
        </div>
        {activa && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary-container px-2 py-0.5 text-[10px] font-semibold text-on-primary-container">
            <Check size={12} strokeWidth={2.5} />
            En uso
          </span>
        )}
      </div>
    </div>
  )
}
