import { useState } from 'react'
import { ImageUp, LoaderCircle, RotateCcw } from 'lucide-react'
import { api, mensajeAmable, urlMarcaSidebar, MARCA_SIDEBAR_PREDETERMINADA } from '@kooaly/api'
import { useInstitucion } from '../../institucion/contexto'
import { Campo } from '../ui/formulario'
import { BOTON_FANTASMA, BOTON_SECUNDARIO } from '../ui/boton'

export default function MarcaSidebarConfig() {
  const { datos, cargando, aplicar } = useInstitucion()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function guardar(archivo?: File) {
    if (ocupado) return
    setError(null)
    if (archivo && (!/\.svg$/i.test(archivo.name) || archivo.size > 131072)) {
      setError('Elige un archivo SVG de hasta 128 KB.')
      return
    }
    setOcupado(true)
    try {
      const svg = archivo ? await archivo.text() : null
      aplicar(await api.editarInstitucion({ marcaSidebarSvg: svg }))
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Campo etiqueta="Marca del menú expandido" pista="SVG horizontal que aparece al abrir el menú lateral. Se actualiza en todos los portales." error={error ?? undefined}>
      <div className="rounded-[10px] border border-outline-variant bg-surface-container p-4">
        <div className="flex h-16 items-center rounded-[7px] bg-white px-4">
          <img src={urlMarcaSidebar(datos?.marcaSidebarSvg)} alt="Vista previa de la marca del menú" className="h-9 w-auto max-w-full object-contain" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label aria-disabled={ocupado || cargando} className={`${BOTON_SECUNDARIO} cursor-pointer ${ocupado || cargando ? 'pointer-events-none opacity-60' : ''}`}>
            {ocupado ? <LoaderCircle size={16} className="animate-spin" /> : <ImageUp size={16} />}
            {ocupado ? 'Guardando…' : 'Cambiar marca SVG'}
            <input type="file" accept=".svg,image/svg+xml" aria-label="Cambiar marca SVG del menú expandido" className="sr-only" disabled={ocupado || cargando} onChange={e => {
              const archivo = e.target.files?.[0]
              if (archivo) void guardar(archivo)
              e.target.value = ''
            }} />
          </label>
          {datos?.marcaSidebarSvg && <button type="button" disabled={ocupado} className={BOTON_FANTASMA} onClick={() => void guardar()}><RotateCcw size={16} />Restaurar Kooaly Educación</button>}
          <a href={MARCA_SIDEBAR_PREDETERMINADA} download="kooaly-educacion.png" className={BOTON_FANTASMA}>Descargar PNG</a>
        </div>
      </div>
    </Campo>
  )
}
