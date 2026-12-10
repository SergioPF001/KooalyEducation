import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Cuenta } from '../../data/cuentas'
import { ControlesTarjeta } from '../ui/explorador'
import AvatarPersona from '../ui/AvatarPersona'
import { BOTON_ICONO_FANTASMA } from '../../components/ui/boton'

/** Ancho mínimo de la tarjeta y separación entre tarjetas, en píxeles. */
const ANCHO_MIN = 168
const HUECO = 14
/** Con menos tarjetas que esto no se repite la lista: no hay nada que dar la vuelta. */
const MINIMO_BUCLE = 8

type Props = {
  cuentas: Cuenta[]
  /** Cambia solo cuando cambia el conjunto —rol o búsqueda—; devuelve el carrusel al inicio. */
  clave: string
  seleccion: Set<string>
  favoritos: Set<string>
  onElegir: (id: string) => void
  onFavorito: (id: string) => void
  /** Ubica la cuenta en la tabla; va en el menú de la tarjeta. */
  onVer: (cuenta: Cuenta) => void
  /** Abre la cuenta para editarla; lo dispara el cuerpo de la tarjeta. */
  onAbrir: (cuenta: Cuenta) => void
  onEliminar: (id: string) => void
}

/**
 * Carrusel de cuentas. Se desplaza a mano —rueda, arrastre o flechas, nunca
 * solo— y es infinito: la lista se pinta tres veces y, al salir de la banda
 * central, el scroll salta una banda entera. Como las tres son idénticas, el
 * salto es invisible y el recorrido no tiene principio ni fin.
 *
 * El ancho de la tarjeta se calcula a partir del de la pista para que siempre
 * entre un número entero de tarjetas: así ninguna queda cortada en los bordes.
 */
export default function CarruselCuentas({
  cuentas,
  clave,
  seleccion,
  favoritos,
  onElegir,
  onFavorito,
  onVer,
  onAbrir,
  onEliminar,
}: Props) {
  const pista = useRef<HTMLDivElement>(null)
  /** Punto de partida del arrastre; null mientras no se arrastra. */
  const arrastre = useRef<{ x: number; scroll: number } | null>(null)
  /** Queda en alto tras un arrastre para que no se dispare el click de la tarjeta. */
  const arrastro = useRef(false)
  const [ancho, setAncho] = useState(ANCHO_MIN)

  const bucle = cuentas.length >= MINIMO_BUCLE
  const items = bucle ? [...cuentas, ...cuentas, ...cuentas] : cuentas
  /** Largo exacto de una repetición de la lista; el paso del salto. */
  const banda = (ancho + HUECO) * cuentas.length

  // Reparte el ancho sobrante entre las tarjetas que caben enteras.
  useLayoutEffect(() => {
    const el = pista.current
    if (!el) return

    const medir = () => {
      const libre = el.clientWidth
      const caben = Math.max(1, Math.floor((libre + HUECO) / (ANCHO_MIN + HUECO)))
      setAncho(Math.floor((libre - HUECO * (caben - 1)) / caben))
    }

    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  // Arranca en la banda central, que es la que deja recorrido hacia los dos
  // lados. Solo se recoloca al cambiar de conjunto: dar de baja una cuenta o
  // cambiarle el estado no debe mover el resto del carrusel.
  useLayoutEffect(() => {
    const el = pista.current
    if (!el || !bucle) return
    el.scrollLeft = banda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, ancho, bucle])

  const alDesplazar = () => {
    const el = pista.current
    if (!el || !bucle) return

    // El margen de media banda evita que el salto se encadene con el siguiente.
    if (el.scrollLeft < banda * 0.5) el.scrollLeft += banda
    else if (el.scrollLeft > banda * 1.5) el.scrollLeft -= banda
  }

  const pasar = (sentido: 1 | -1) => {
    pista.current?.scrollBy({
      left: sentido * (ancho + HUECO) * 2,
      behavior: 'smooth',
    })
  }

  const iniciarArrastre = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    const el = pista.current
    if (!el) return

    // El imán pelearía con el scroll que se fija a mano en cada movimiento.
    el.style.scrollSnapType = 'none'
    arrastre.current = { x: e.clientX, scroll: el.scrollLeft }
    arrastro.current = false
  }

  const mover = (e: React.PointerEvent<HTMLDivElement>) => {
    const inicio = arrastre.current
    const el = pista.current
    if (!inicio || !el) return

    const avance = e.clientX - inicio.x
    // Por debajo de 4px se considera un click, no un arrastre.
    if (!arrastro.current && Math.abs(avance) < 4) return
    arrastro.current = true
    el.scrollLeft = inicio.scroll - avance
  }

  const soltar = () => {
    if (!arrastre.current) return
    arrastre.current = null
    // Al devolver el imán, la pista se acomoda sola a la tarjeta más cercana.
    if (pista.current) pista.current.style.scrollSnapType = ''
    // Se libera después del click que dispara el mouseup.
    setTimeout(() => {
      arrastro.current = false
    }, 0)
  }

  if (cuentas.length === 0) return null

  return (
    <section aria-label="Cuentas destacadas">
      <div className="mb-2.5 flex items-center justify-between">
        <p className="text-[11px] font-medium text-on-surface-variant">
          Desliza para recorrer las {cuentas.length} cuentas
        </p>

        <div className="flex items-center gap-0.5">
          <FlechaCarrusel etiqueta="Anterior" onClick={() => pasar(-1)}>
            <ChevronLeft size={16} strokeWidth={2} />
          </FlechaCarrusel>
          <FlechaCarrusel etiqueta="Siguiente" onClick={() => pasar(1)}>
            <ChevronRight size={16} strokeWidth={2} />
          </FlechaCarrusel>
        </div>
      </div>

      {/* El padding vertical deja aire para el realce de la tarjeta al pasar
          el mouse; el horizontal se omite a propósito, porque el paso del
          salto se mide en tarjetas y no admite márgenes sueltos. */}
      <div
        ref={pista}
        onScroll={alDesplazar}
        onPointerDown={iniciarArrastre}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerLeave={soltar}
        className="flex snap-x snap-mandatory cursor-grab select-none gap-3.5 overflow-x-auto overflow-y-hidden py-2 active:cursor-grabbing [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((cuenta, i) => (
          <TarjetaCuenta
            key={`${cuenta.id}-${i}`}
            cuenta={cuenta}
            ancho={ancho}
            elegida={seleccion.has(cuenta.id)}
            favorita={favoritos.has(cuenta.id)}
            onElegir={() => onElegir(cuenta.id)}
            onFavorito={() => onFavorito(cuenta.id)}
            onEliminar={() => onEliminar(cuenta.id)}
            onVer={() => {
              if (arrastro.current) return
              onVer(cuenta)
            }}
            onAbrir={() => {
              if (arrastro.current) return
              onAbrir(cuenta)
            }}
          />
        ))}
      </div>
    </section>
  )
}

/** Flecha del carrusel: glifo suelto con su propia área de pulsación. */
function FlechaCarrusel({
  children,
  etiqueta,
  onClick,
}: {
  children: React.ReactNode
  etiqueta: string
  onClick: () => void
}) {
  return (
    <button type="button" onClick={onClick} aria-label={etiqueta} className={BOTON_ICONO_FANTASMA}>
      {children}
    </button>
  )
}

/** Tarjeta del carrusel: controles arriba, avatar al centro y nombre debajo. */
function TarjetaCuenta({
  cuenta,
  ancho,
  elegida,
  favorita,
  onElegir,
  onFavorito,
  onVer,
  onAbrir,
  onEliminar,
}: {
  cuenta: Cuenta
  ancho: number
  elegida: boolean
  favorita: boolean
  onElegir: () => void
  onFavorito: () => void
  onVer: () => void
  onAbrir: () => void
  onEliminar: () => void
}) {
  return (
    <article
      style={{ width: ancho, scrollSnapAlign: 'start' }}
      className={`tarjeta-realce group flex shrink-0 flex-col rounded-xl p-3 bg-surface shadow-sm ${
        // Contorno hacia dentro: la pista recorta en horizontal y no tiene
        // padding lateral, así que uno exterior se cortaría en los bordes.
        elegida ? 'outline-2 outline-offset-[-2px] outline-primary' : ''
      }`}
    >
      <ControlesTarjeta
        etiqueta={cuenta.nombre}
        elegido={elegida}
        favorito={favorita}
        onElegir={onElegir}
        onFavorito={onFavorito}
        onVer={onVer}
        onEliminar={onEliminar}
        verTexto="Ver en la tabla"
      />

      <button
        type="button"
        onClick={onAbrir}
        aria-label={`Editar la cuenta de ${cuenta.nombre}`}
        className="flex flex-col items-center pb-1 pt-2 outline-none"
      >
        <span className="relative">
          <AvatarPersona nombre={cuenta.nombre} avatarUrl={cuenta.avatarUrl} tam={56} />
          {cuenta.enLinea && (
            <span
              title="En línea"
              className="absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-surface bg-success"
            />
          )}
        </span>

        <span
          className="mt-3 line-clamp-1 w-full text-center text-[13px] font-bold text-on-surface"
          title={cuenta.nombre}
        >
          {cuenta.nombre}
        </span>
        <span
          className="mt-1 line-clamp-1 w-full text-center text-[11px] font-medium text-on-surface-variant"
          title={cuenta.vinculo}
        >
          {cuenta.vinculo}
        </span>
      </button>
    </article>
  )
}
