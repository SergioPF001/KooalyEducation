import { useCallback, useEffect, useState } from 'react'

/* ────────────────────────────────────────────────────────────
   Esqueleto solo en lo que cambió.

   Cuando un dato llega de otro lado —administración corrige el
   nombre de un alumno, el alumno cambia su dirección desde su
   perfil— la pantalla se pone al día sin recargar. Pero un valor
   que cambia sin aviso pasa inadvertido, y uno que parpadea
   entero parece un error. El punto medio: el campo que cambió se
   vuelve esqueleto un instante y aparece con el valor nuevo; el
   resto de la página no se mueve.
   ──────────────────────────────────────────────────────────── */

/** Lo que dura el esqueleto: suficiente para verlo, poco para estorbar. */
const DURACION = 700

const NINGUNO: ReadonlySet<never> = new Set()

/**
 * Las claves marcadas hace menos de `duracion` ms, y la función para
 * marcarlas. Quien la usa decide qué cambió: un formulario, por ejemplo, no
 * marca lo que la propia persona acaba de guardar.
 *
 * `marcar` se puede llamar durante el render: es estado de este componente.
 */
export function useDestello<K extends PropertyKey>(duracion = DURACION) {
  const [recientes, setRecientes] = useState<ReadonlySet<K>>(NINGUNO)

  const marcar = useCallback((claves: readonly K[]) => {
    if (claves.length > 0) setRecientes(new Set(claves))
  }, [])

  useEffect(() => {
    if (recientes.size === 0) return
    const t = setTimeout(() => setRecientes(NINGUNO), duracion)
    return () => clearTimeout(t)
  }, [recientes, duracion])

  return { recientes, marcar }
}

/** ¿Distintos? Por valor, para que un objeto recién llegado igual no cuente. */
export function distintos(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)
}

/** Las claves de `despues` cuyo valor no es el de `antes`. */
export function clavesCambiadas<T extends object>(antes: T, despues: T): (keyof T)[] {
  return (Object.keys(despues) as (keyof T)[]).filter(k => distintos(antes[k], despues[k]))
}

/**
 * Marca las claves de `valores` que cambiaron desde el render anterior.
 *
 * Para datos que solo cambian desde afuera, como el nombre de la sesión: la
 * primera vez no marca nada —cargar no es cambiar—. `valores` tiene que ser
 * estable mientras no cambie (un `useMemo`), o se compararía en cada render.
 */
export function useCamposActualizados<T extends object>(
  valores: T | null,
  duracion = DURACION
): ReadonlySet<keyof T> {
  const [previos, setPrevios] = useState(valores)
  const { recientes, marcar } = useDestello<keyof T>(duracion)

  if (valores !== previos) {
    setPrevios(valores)
    if (previos && valores) marcar(clavesCambiadas(previos, valores))
  }

  return recientes
}
