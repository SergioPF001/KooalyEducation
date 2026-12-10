import { useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react'
import { gradoDeAula } from '../../data/aulas'
import { useCursosPanel, type AulaPanel as Aula } from '../../datos'
import { BOTON_ICONO_FANTASMA } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Cursos del aula en una sola línea. Se recorre a mano —rueda,
   arrastre o flechas— y es infinito: la lista se pinta tres
   veces y, al salir de la banda central, el scroll salta una
   banda entera. Como las tres son idénticas, el salto no se ve.

   El ancho de la tarjeta sale del ancho de la pista, para que
   siempre entre un número entero: ninguna queda cortada en los
   bordes.
   ──────────────────────────────────────────────────────────── */

/** Ancho mínimo de la tarjeta y separación entre tarjetas, en píxeles. */
const ANCHO_MIN = 186
const HUECO = 14

export default function CarruselCursos({ aula }: { aula: Aula }) {
  const navigate = useNavigate()
  const cursos = aula.cursos

  /* El catálogo del colegio: de él salen el código con el que se abre la
     ficha y las horas semanales de cada curso. Antes eran dos tablas escritas
     en el portal, así que un curso nuevo no tenía ni horas ni enlace. */
  const { cursos: catalogo } = useCursosPanel()
  const grado = gradoDeAula(aula.nombre)

  const delCatalogo = (curso: string) =>
    catalogo.find(c => c.nombre === curso && c.grado === grado && c.nivel === aula.nivel) ??
    catalogo.find(c => c.nombre === curso)

  const pista = useRef<HTMLDivElement>(null)
  /** Punto de partida del arrastre; null mientras no se arrastra. */
  const arrastre = useRef<{ x: number; scroll: number } | null>(null)
  /** Queda en alto tras un arrastre para que no dispare el click de la tarjeta. */
  const arrastro = useRef(false)

  const [ancho, setAncho] = useState(ANCHO_MIN)
  const [caben, setCaben] = useState(1)

  /**
   * Abre el curso de *esta* aula: se resuelve por nombre, grado y nivel, así
   * que Matemática de 6.º de primaria y la de 3.º de secundaria llevan a
   * fichas distintas. Si no se resuelve, queda el catálogo.
   */
  const abrir = (curso: string) => {
    const codigo = delCatalogo(curso)?.codigo
    navigate(codigo ? `/cursos/${codigo}` : '/cursos')
  }

  // Reparte el ancho sobrante entre las tarjetas que caben enteras.
  useLayoutEffect(() => {
    const el = pista.current
    if (!el) return

    const medir = () => {
      const libre = el.clientWidth
      const entran = Math.max(1, Math.floor((libre + HUECO) / (ANCHO_MIN + HUECO)))
      setCaben(entran)
      setAncho(Math.floor((libre - HUECO * (entran - 1)) / entran))
    }

    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  // Sin cursos de sobra no hay vuelta que dar: la pista no se repite.
  const bucle = cursos.length > caben
  const items = bucle ? [...cursos, ...cursos, ...cursos] : cursos
  /** Largo exacto de una repetición de la lista; el paso del salto. */
  const banda = (ancho + HUECO) * cursos.length

  // Arranca en la banda central, que deja recorrido hacia los dos lados. Al
  // cambiar de aula la lista es otra, así que vuelve a colocarse.
  useLayoutEffect(() => {
    const el = pista.current
    if (!el) return
    el.scrollLeft = bucle ? banda : 0
  }, [aula.id, banda, bucle])

  const alDesplazar = () => {
    const el = pista.current
    if (!el || !bucle) return

    // El margen de media banda evita que el salto se encadene con el siguiente.
    if (el.scrollLeft < banda * 0.5) el.scrollLeft += banda
    else if (el.scrollLeft > banda * 1.5) el.scrollLeft -= banda
  }

  /** Las flechas avanzan de a una vista entera de tarjetas. */
  const pasar = (sentido: 1 | -1) => {
    pista.current?.scrollBy({
      left: sentido * (ancho + HUECO) * caben,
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
    if (pista.current) pista.current.style.scrollSnapType = ''
    // Se libera después del click que dispara el mouseup.
    setTimeout(() => {
      arrastro.current = false
    }, 0)
  }

  if (cursos.length === 0) return null

  return (
    <section aria-label="Cursos del aula">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-[11px] font-medium text-on-surface-variant">
          {cursos.length} cursos · abrí uno para verlo en Cursos
        </p>

        {bucle && (
          <div className="flex items-center gap-0.5">
            <Flecha etiqueta="Cursos anteriores" onClick={() => pasar(-1)}>
              <ChevronLeft size={16} strokeWidth={2} />
            </Flecha>
            <Flecha etiqueta="Cursos siguientes" onClick={() => pasar(1)}>
              <ChevronRight size={16} strokeWidth={2} />
            </Flecha>
          </div>
        )}
      </div>

      {/* El padding vertical deja aire para el realce al pasar el mouse; el
          horizontal se omite a propósito, porque el paso del salto se mide en
          tarjetas y no admite márgenes sueltos. */}
      <div
        ref={pista}
        onScroll={alDesplazar}
        onPointerDown={iniciarArrastre}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerLeave={soltar}
        className="flex snap-x snap-mandatory cursor-grab select-none gap-3.5 overflow-x-auto overflow-y-hidden py-1.5 active:cursor-grabbing [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((curso, i) => (
          <button
            key={`${curso}-${i}`}
            type="button"
            style={{ width: ancho }}
            onClick={() => {
              if (arrastro.current) return
              abrir(curso)
            }}
            className="flex h-[74px] shrink-0 snap-start flex-col justify-center rounded-xl p-[14px] bg-surface shadow-sm text-left transition-[transform,box-shadow] duration-[180ms] ease-out hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(15,23,42,0.05)]"
          >
            <div className="flex items-center gap-2">
              <BookOpen size={15} strokeWidth={1.75} className="shrink-0 text-on-surface-variant" />
              <p className="truncate text-[11px] font-semibold text-on-surface">{curso}</p>
              {delCatalogo(curso) && (
                <span className="ml-auto flex h-[18px] shrink-0 items-center rounded-full bg-surface-container px-[7px] text-[9px] font-semibold tabular-nums text-on-surface-variant">
                  {delCatalogo(curso)?.horasSemanales} h
                </span>
              )}
            </div>
            <p className="mt-2 truncate text-[11px] text-on-surface-variant">
              {aula.docentes.find(d => d.curso === curso)?.docente ?? 'Por asignar'}
            </p>
          </button>
        ))}
      </div>
    </section>
  )
}

/** Flecha del carrusel: glifo suelto con su propia área de pulsación. */
function Flecha({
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
