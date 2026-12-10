import { useCallback, useEffect, useState } from 'react'
import { api, mensajeAmable } from './api'

interface Resultado<T> {
  /** Para qué ruta y versión es este resultado. */
  clave: string | null
  datos: T | null
  error: string | null
}

/**
 * Lee una ruta de la API y permite recargarla tras una acción. Mientras
 * recarga conserva los datos anteriores; «cargando» se deduce de si el último
 * resultado corresponde a la ruta y versión actuales.
 */
export function useDatos<T>(ruta: string | null) {
  const [version, setVersion] = useState(0)
  const [resultado, setResultado] = useState<Resultado<T>>({ clave: null, datos: null, error: null })
  const clave = ruta ? `${ruta}#${version}` : null

  useEffect(() => {
    if (!ruta) return
    let vigente = true
    const esta = `${ruta}#${version}`
    api<T>(ruta)
      .then((datos) => vigente && setResultado({ clave: esta, datos, error: null }))
      .catch((e: unknown) => vigente && setResultado((previo) => ({ clave: esta, datos: previo.datos, error: mensajeAmable(e) })))
    return () => {
      vigente = false
    }
  }, [ruta, version])

  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  return { datos: resultado.datos, error: resultado.error, cargando: clave !== null && resultado.clave !== clave, recargar }
}
