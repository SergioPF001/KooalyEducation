import { useRef, useState } from 'react'
import { api } from '../endpoints'
import { mensajeAmable, ErrorApi } from '../errores'
import { renovarSesion } from '../cliente'
import {
  aceptaArchivos,
  subirArchivo,
  useUrlAvatar,
  validarArchivoParaSubir,
} from '../archivos'

/**
 * Foto privada de la cuenta. El archivo se sube al ámbito de avatares y solo
 * después se vincula al usuario; nunca se acepta una URL del navegador.
 */
export function AvatarPerfil({
  avatarUrl,
  nombre,
  fallback,
}: {
  avatarUrl: string | null
  nombre: string
  fallback: React.ReactNode
}) {
  const input = useRef<HTMLInputElement>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const remoto = useUrlAvatar(avatarUrl)
  const foto = vistaPrevia ?? remoto

  const elegir = async (archivo: File | undefined) => {
    if (!archivo || subiendo) return
    try {
      validarArchivoParaSubir('avatares', archivo)
      setError(null)
      const temporal = URL.createObjectURL(archivo)
      setVistaPrevia(anterior => {
        if (anterior) URL.revokeObjectURL(anterior)
        return temporal
      })
      setSubiendo(true)
      const guardado = await subirArchivo('avatares', archivo)
      await api.actualizarMiAvatar(guardado.id)
      await renovarSesion()
      setVistaPrevia(anterior => {
        if (anterior) URL.revokeObjectURL(anterior)
        return null
      })
    } catch (problema) {
      setError(
        problema instanceof ErrorApi
          ? mensajeAmable(problema)
          : problema instanceof Error
            ? problema.message
            : 'No se pudo actualizar la foto',
      )
    } finally {
      setSubiendo(false)
    }
  }

  return (
    <div className="relative">
      <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full bg-surface-container ring-4 ring-background">
        {foto ? <img src={foto} alt={`Foto de ${nombre}`} className="h-full w-full object-cover" /> : fallback}
      </div>
      <input
        ref={input}
        type="file"
        accept={aceptaArchivos('avatares')}
        className="sr-only"
        onChange={evento => {
          void elegir(evento.target.files?.[0])
          evento.target.value = ''
        }}
      />
      <button
        type="button"
        aria-label="Cambiar foto de perfil"
        disabled={subiendo}
        onClick={() => input.current?.click()}
        className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-[10px] bg-surface-container-high text-xs font-bold text-on-surface ring-2 ring-background transition-colors hover:bg-surface-container-highest disabled:cursor-wait disabled:opacity-70"
      >
        {subiendo ? '…' : '✎'}
      </button>
      {error && <p role="alert" className="absolute left-1/2 top-full mt-3 w-64 -translate-x-1/2 text-center text-xs font-medium text-error">{error}</p>}
    </div>
  )
}
