import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../endpoints'
import { descargarArchivo } from '../archivos'
import { useConsulta } from '../consulta'
import type { DatosInstitucionales } from '../tipos'
import { ContextoInstitucion, comoDataUrl, type EstadoInstitucion } from './contexto'

/**
 * Los logos ya bajados, por archivo.
 *
 * Fuera del componente: cada página monta su propio shell, y sin esto el
 * logo se volvería a pedir en cada navegación. Una cadena vacía es «no se
 * pudo bajar»: se usa el escudo por defecto en vez de reintentar sin fin.
 */
const LOGOS = new Map<string, string>()

export function ProveedorInstitucion({ children }: { children: ReactNode }) {
  const consulta = useConsulta(senal => api.institucion(senal), [], { temas: ['institucion'] })

  /* Lo último que se guardó desde esta pestaña. Gana a lo del servidor
     mientras sea igual de nuevo o más: así el cambio se ve en el acto, y el
     aviso de otra pestaña —más nuevo— lo reemplaza. */
  const [local, setLocal] = useState<DatosInstitucionales | null>(null)
  const servidor = consulta.datos
  const datos =
    local && (!servidor || local.actualizadoEn >= servidor.actualizadoEn) ? local : servidor

  const archivoId = datos?.logoArchivoId ?? null
  const oscuroId = datos?.logoOscuroArchivoId ?? null
  const [, setBajados] = useState(0)

  useEffect(() => {
    const pendientes = [...new Set([archivoId, oscuroId])].filter(
      (id): id is string => !!id && !LOGOS.has(id)
    )
    if (!pendientes.length) return
    let vigente = true
    for (const id of pendientes) {
      descargarArchivo(id)
        .then(comoDataUrl)
        .then(url => LOGOS.set(id, url))
        .catch(() => LOGOS.set(id, ''))
        .finally(() => {
          if (vigente) setBajados(n => n + 1)
        })
    }
    return () => {
      vigente = false
    }
  }, [archivoId, oscuroId])

  const aplicar = useCallback((nuevos: DatosInstitucionales, logoLocal?: string, logoOscuroLocal?: string) => {
    if (logoLocal && nuevos.logoArchivoId) LOGOS.set(nuevos.logoArchivoId, logoLocal)
    if (logoOscuroLocal && nuevos.logoOscuroArchivoId) LOGOS.set(nuevos.logoOscuroArchivoId, logoOscuroLocal)
    setLocal(nuevos)
  }, [])

  const { cargando, refrescando, recargar } = consulta
  const logo = archivoId ? LOGOS.get(archivoId) || null : null
  const bajandoLogo = archivoId !== null && !LOGOS.has(archivoId)
  const logoOscuro = oscuroId ? LOGOS.get(oscuroId) || null : null
  const bajandoLogoOscuro = oscuroId !== null && !LOGOS.has(oscuroId)

  const estado = useMemo<EstadoInstitucion>(
    () => ({ datos, logo, logoOscuro, bajandoLogo, bajandoLogoOscuro, cargando, refrescando, aplicar, recargar }),
    [datos, logo, logoOscuro, bajandoLogo, bajandoLogoOscuro, cargando, refrescando, aplicar, recargar]
  )

  return <ContextoInstitucion.Provider value={estado}>{children}</ContextoInstitucion.Provider>
}
