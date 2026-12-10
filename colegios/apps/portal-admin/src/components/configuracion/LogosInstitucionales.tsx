import { useState, type DragEvent } from 'react'
import { ImageUp, LoaderCircle, Moon, Sun, Trash2 } from 'lucide-react'
import { api, Esqueleto, mensajeAmable, subirArchivo } from '@kooaly/api'
import { comoDataUrl, useInstitucion } from '../../institucion/contexto'
import { RUTA_ESCUDO } from '../boleta/modelo'
import { Campo } from '../ui/formulario'
import { BOTON_FANTASMA, BOTON_SECUNDARIO } from '../ui/boton'

const TIPOS_LOGO = ['image/png', 'image/jpeg']
const MAXIMO_BYTES = 2 * 1024 * 1024

function EditorLogo({ oscuro = false }: { oscuro?: boolean }) {
  const { datos, logo, logoOscuro, bajandoLogo, bajandoLogoOscuro, cargando, aplicar } = useInstitucion()
  const [avance, setAvance] = useState<number | null>(null)
  const [quitando, setQuitando] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const propio = oscuro ? logoOscuro : logo
  const archivoId = oscuro ? datos?.logoOscuroArchivoId : datos?.logoArchivoId
  const imagen = propio ?? (oscuro ? logo : null) ?? RUTA_ESCUDO
  const cargandoImagen = cargando || (oscuro && archivoId ? bajandoLogoOscuro : bajandoLogo)
  const ocupado = avance !== null || quitando || cargandoImagen
  const titulo = oscuro ? 'Modo oscuro' : 'Modo claro'
  const Icono = oscuro ? Moon : Sun

  const subir = async (archivo?: File) => {
    if (!archivo || ocupado) return
    setError(null)
    if (!TIPOS_LOGO.includes(archivo.type)) {
      setError('El logo tiene que ser una imagen PNG o JPG')
      return
    }
    if (archivo.size > MAXIMO_BYTES) {
      setError('El logo no puede pesar más de 2 MB')
      return
    }
    setAvance(0)
    try {
      const [subido, local] = await Promise.all([
        subirArchivo('institucion', archivo, { alAvanzar: setAvance }),
        comoDataUrl(archivo),
      ])
      const nuevos = await api.editarInstitucion(
        oscuro ? { logoOscuroArchivoId: subido.id } : { logoArchivoId: subido.id }
      )
      aplicar(nuevos, oscuro ? undefined : local, oscuro ? local : undefined)
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setAvance(null)
    }
  }

  const quitar = async () => {
    if (ocupado) return
    setQuitando(true)
    setError(null)
    try {
      aplicar(await api.editarInstitucion(
        oscuro ? { logoOscuroArchivoId: null } : { logoArchivoId: null }
      ))
    } catch (problema) {
      setError(mensajeAmable(problema))
    } finally {
      setQuitando(false)
    }
  }

  const soltar = (e: DragEvent) => {
    e.preventDefault()
    setArrastrando(false)
    void subir(e.dataTransfer.files[0])
  }

  return (
    <div
      onDragOver={e => { e.preventDefault(); if (!ocupado) setArrastrando(true) }}
      onDragLeave={() => setArrastrando(false)}
      onDrop={soltar}
      className={`min-w-0 rounded-xl p-4 transition-colors ${arrastrando ? 'bg-primary-container/60' : 'bg-surface-container-low'}`}
    >
      <p className="mb-3 flex items-center gap-2 text-[12px] font-semibold text-on-surface">
        <Icono size={15} />{titulo}
      </p>
      <div className={`flex h-28 items-center justify-center rounded-xl shadow-xs ${oscuro ? 'bg-[#101215]' : 'bg-white'}`}>
        {cargandoImagen ? <Esqueleto className="h-[72px] w-[72px] rounded-lg" /> : (
          <img
            src={imagen}
            alt={`Logo del colegio para ${titulo.toLowerCase()}`}
            className={`h-[72px] w-[72px] object-contain ${oscuro && !propio ? 'brightness-0 invert' : ''}`}
          />
        )}
      </div>
      <p className="mt-3 min-h-12 text-[11px] leading-4 text-on-surface-variant">
        {oscuro
          ? 'Se muestra en el menú con fondo oscuro. Si no subes otro, usamos el logo claro en blanco, conservando su forma.'
          : 'Se muestra en el menú con fondo claro y en las libretas. PNG o JPG de hasta 2 MB; mejor cuadrado y con fondo transparente.'}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label aria-disabled={ocupado} className={`${BOTON_SECUNDARIO} cursor-pointer ${ocupado ? 'pointer-events-none opacity-60' : ''}`}>
          {avance !== null ? <LoaderCircle size={16} className="animate-spin" /> : <ImageUp size={16} />}
          {avance !== null ? `Subiendo… ${avance}%` : oscuro ? 'Cambiar logo oscuro' : 'Cambiar logo claro'}
          <input
            type="file"
            aria-label={`Subir logo para ${titulo.toLowerCase()}`}
            accept={TIPOS_LOGO.join(',')}
            className="sr-only"
            disabled={ocupado}
            onChange={e => { void subir(e.target.files?.[0]); e.target.value = '' }}
          />
        </label>
        {archivoId && (
          <button type="button" onClick={() => void quitar()} disabled={ocupado} className={BOTON_FANTASMA}>
            <Trash2 size={16} />
            {quitando ? 'Quitando…' : oscuro ? 'Usar versión blanca' : 'Quitar'}
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-[11px] text-error">{error}</p>}
    </div>
  )
}

export default function LogosInstitucionales() {
  return (
    <Campo etiqueta="Logo del colegio" pista="Ambas versiones se sincronizan automáticamente en todos los portales.">
      <div className="grid gap-3 md:grid-cols-2">
        <EditorLogo />
        <EditorLogo oscuro />
      </div>
    </Campo>
  )
}
