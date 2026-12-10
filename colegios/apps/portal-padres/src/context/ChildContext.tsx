import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { usePupilos } from '../datos'
import { ChildContext, type ChildContextValue, type ChildId } from './child-context'

const CLAVE_HIJO_ACTIVO = 'kooaly.portal-padres.hijo-activo'

function leerHijoRecordado(): ChildId | null {
  try {
    return window.sessionStorage.getItem(CLAVE_HIJO_ACTIVO)
  } catch {
    /* Algunas políticas de privacidad bloquean storage; el selector sigue
       funcionando en memoria y cae en el primer hijo disponible. */
    return null
  }
}

/**
 * Guarda cuál de los hijos está activo y trae la lista.
 *
 * Las dos cosas van juntas porque no se entienden por separado: un id activo
 * solo tiene sentido dentro de una lista, y esa lista llega por red después
 * del primer render.
 *
 * Lo que se guarda es la *elección* del usuario, que puede no haber ocurrido
 * todavía; el hijo activo se deriva de ella en cada render. Con un efecto que
 * fijara el primero al llegar la lista habría un render intermedio sin nadie
 * seleccionado, y una elección que apunta a un hijo ya sin vínculo —revocado,
 * trasladado— se quedaría pegada hasta que alguien tocara el selector.
 */
export function ChildProvider({ children }: { children: ReactNode }) {
  const { hijos, cargando, error, recargar } = usePupilos()
  const [elegido, setElegido] = useState<ChildId | null>(leerHijoRecordado)

  /* Si lo elegido ya no está en la lista, cae en el primero en lugar de dejar
     la pantalla pidiendo datos de un alumno al que ya no se tiene acceso. */
  const hijoActivo = useMemo(
    () => hijos.find(h => h.id === elegido) ?? hijos[0] ?? null,
    [hijos, elegido]
  )

  const setSelectedChildId = useCallback((id: ChildId) => {
    setElegido(id)
    try {
      window.sessionStorage.setItem(CLAVE_HIJO_ACTIVO, id)
    } catch {
      /* La memoria local ya conserva la selección de esta sesión. */
    }
  }, [])

  const valor = useMemo<ChildContextValue>(
    () => ({
      selectedChildId: hijoActivo?.id ?? null,
      setSelectedChildId,
      hijos,
      hijoActivo,
      cargando,
      error,
      recargar,
    }),
    [hijoActivo, setSelectedChildId, hijos, cargando, error, recargar]
  )

  return <ChildContext.Provider value={valor}>{children}</ChildContext.Provider>
}
