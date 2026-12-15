import type { ReactNode } from 'react'

/**
 * Errores de formulario pintados en el campo y no en un recuadro aparte.
 *
 * Un campo con error lleva borde rojo fino y fondo rojo suave, y el mensaje
 * va debajo de él en texto rojo. Así se ve de un vistazo qué hay que
 * corregir, en vez de leer un aviso y buscar a qué campo se refiere.
 *
 * Lo comparten el acceso y la recuperación de contraseña de los portales.
 */

/**
 * Qué salió mal al enviar.
 *
 * `campos` dice qué campos se pintan de rojo: con su mensaje debajo, o solo en
 * rojo (`true`) cuando el fallo es de varios a la vez, como «correo o
 * contraseña incorrectos», que no puede decir cuál de los dos falla.
 * `general` es lo que no es culpa de ningún campo —sin conexión, demasiados
 * intentos—: va debajo del último campo, sin pintarlo de rojo.
 */
export type Fallo<C extends string> = { campos?: Partial<Record<C, string | true>>; general?: string }

/** El rojo y el mensaje de un campo; `ultimo` es el que lleva el aviso general. */
export function verCampo<C extends string>(fallo: Fallo<C> | null, campo: C, ultimo = false) {
  const propio = fallo?.campos?.[campo]
  return {
    invalido: Boolean(propio),
    aviso: typeof propio === 'string' ? propio : ultimo ? (fallo?.general ?? null) : null,
  }
}

/** Al corregir un campo se le quita el rojo; un fallo de todo el envío se va entero. */
export function trasEditar<C extends string>(fallo: Fallo<C> | null, campo: C): Fallo<C> | null {
  if (!fallo || fallo.general) return null
  if (!fallo.campos?.[campo]) return fallo
  const campos = { ...fallo.campos }
  delete campos[campo]
  return Object.keys(campos).length ? { campos } : null
}

/**
 * Borde y fondo del campo. Con error no cambia al enfocar: el anillo también
 * es rojo, para que el campo no deje de decir que algo falla mientras se
 * corrige.
 */
export function colorDeCampo(invalido: boolean): string {
  return invalido
    ? 'border-error bg-error-container focus-visible:ring-error/40'
    : 'border-outline-variant bg-surface-container focus-visible:ring-primary'
}

export const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function errorDeCorreo(email: string): string | null {
  if (!email.trim()) return 'Escribe tu correo electrónico.'
  return CORREO_VALIDO.test(email.trim()) ? null : 'Correo electrónico inválido.'
}

/**
 * El texto rojo que va debajo de un campo. `role="alert"` para que el lector
 * de pantalla lo anuncie: quien no ve el rojo también tiene que enterarse.
 */
export function AvisoDeCampo({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-[13px] leading-5 text-error">
      {children}
    </p>
  )
}
