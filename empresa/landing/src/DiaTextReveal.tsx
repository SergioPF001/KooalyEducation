import { Fragment, useEffect, useRef } from 'react'
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from 'motion/react'

/*
 * Adaptado de «Dia Text Reveal» de Magic UI
 * (magicui.design/docs/components/dia-text-reveal). Conserva su franja de
 * colores, con estos cambios: el texto nunca se oculta (fuera de la franja
 * queda en su color), la franja recorre las líneas una tras otra y, al
 * terminar la última, vuelve a empezar por la primera mientras el texto está
 * a la vista.
 */

const COLORES = ['#c679c4', '#fa3d1d', '#ffb005', '#e1e1fe', '#0358f7']
const MEDIA_FRANJA = 17
const INICIO = -MEDIA_FRANJA
const FIN = 100 + MEDIA_FRANJA

/* Entrada y salida suaves, sin el acelerón del centro para que se lea pausado. */
const curva = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2

/* Dónde está la franja de una línea según el avance de toda la animación. */
function posicionEn(avance: number, linea: number) {
  const t = Math.min(1, Math.max(0, avance - linea))
  return INICIO + (FIN - INICIO) * curva(t)
}

/* La franja entra y sale fundiéndose con el color del texto, sin cortes. */
function degradado(posicion: number, colores: readonly string[], texto: string) {
  const desde = posicion - MEDIA_FRANJA
  const hasta = posicion + MEDIA_FRANJA
  if (desde >= 100 || hasta <= 0) return `linear-gradient(90deg, ${texto}, ${texto})`
  const paso = (hasta - desde) / (colores.length + 1)
  const paradas = [
    `${texto} ${desde.toFixed(2)}%`,
    ...colores.map((color, i) => `${color} ${(desde + paso * (i + 1)).toFixed(2)}%`),
    `${texto} ${hasta.toFixed(2)}%`,
  ]
  return `linear-gradient(90deg, ${paradas.join(', ')})`
}

function LineaDia({
  texto,
  linea,
  avance,
  colores,
  colorTexto,
}: {
  texto: string
  linea: number
  avance: MotionValue<number>
  colores: readonly string[]
  colorTexto: string
}) {
  const fondo = useTransform(avance, valor => degradado(posicionEn(valor, linea), colores, colorTexto))
  return (
    <motion.span
      style={{ color: 'transparent', backgroundClip: 'text', WebkitBackgroundClip: 'text', backgroundImage: fondo }}
    >
      {texto}
    </motion.span>
  )
}

export function DiaTextReveal({
  lineas,
  colorTexto,
  colores = COLORES,
  duracion = 4,
  pausa = 0.8,
  className,
}: {
  /** Cada línea se recorre completa antes de pasar a la siguiente. */
  lineas: readonly string[]
  /** Color del texto fuera de la franja (el componente pinta el texto transparente). */
  colorTexto: string
  colores?: readonly string[]
  /** Segundos que tarda la franja en recorrer una línea. */
  duracion?: number
  /** Segundos de espera antes de volver a la primera línea. */
  pausa?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const sinMovimiento = useReducedMotion()
  const visible = useInView(ref, { amount: 0.1 })
  const total = lineas.length
  /* De 0 a «total»: cada unidad es la pasada por una línea. */
  const avance = useMotionValue(total)

  useEffect(() => {
    if (sinMovimiento || !visible) {
      avance.set(total)
      return
    }
    const controles = animate(avance, [0, total], {
      duration: duracion * total,
      ease: 'linear',
      repeat: Infinity,
      repeatDelay: pausa,
    })
    return () => controles.stop()
  }, [sinMovimiento, visible, duracion, pausa, total, avance])

  return (
    <span ref={ref} className={className}>
      {lineas.map((texto, linea) => (
        <Fragment key={linea}>
          {linea > 0 && ' '}
          <LineaDia texto={texto} linea={linea} avance={avance} colores={colores} colorTexto={colorTexto} />
        </Fragment>
      ))}
    </span>
  )
}
