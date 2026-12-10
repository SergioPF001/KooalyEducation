import { Eye, EyeOff, KeyRound } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { cerrarSesion } from '../cliente'
import { api } from '../endpoints'
import { ErrorApi } from '../errores'

/**
 * Formulario único para los cuatro portales. Tras el cambio el servidor revoca
 * todos los refrescos; también cerramos el estado local para que la siguiente
 * entrada siempre use la contraseña nueva.
 */
export function FormularioCambioContrasena() {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repetida, setRepetida] = useState('')
  const [enCurso, setEnCurso] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const idActual = useId()
  const idNueva = useId()
  const idRepetida = useId()

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    setError(null)
    if (nueva.length < 10) {
      setError('La contraseña nueva debe tener al menos 10 caracteres.')
      return
    }
    if (nueva !== repetida) {
      setError('Las contraseñas nuevas no coinciden.')
      return
    }

    setEnCurso(true)
    try {
      await api.cambiarContrasena(actual, nueva)
      setActual('')
      setNueva('')
      setRepetida('')
      /* El cambio revoca esta sesión por seguridad; la puerta del portal
         dirige al acceso una vez que el proveedor recibe este aviso. */
      await cerrarSesion()
    } catch (problema: unknown) {
      setError(
        problema instanceof ErrorApi && problema.codigo === 'NO_AUTORIZADO'
          ? 'La contraseña actual no es correcta.'
          : problema instanceof ErrorApi && problema.codigo === 'SIN_CONEXION'
            ? 'No hay conexión con el servidor. Intentá de nuevo.'
            : 'No se pudo actualizar la contraseña. Intentá de nuevo.'
      )
    } finally {
      setEnCurso(false)
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <p className="text-sm leading-5 text-on-surface-variant">
        Al cambiarla cerraremos las sesiones abiertas para proteger tu cuenta.
      </p>
      <CampoClave
        id={idActual}
        etiqueta="Contraseña actual"
        valor={actual}
        alCambiar={setActual}
        deshabilitado={enCurso}
        autoComplete="current-password"
      />
      <CampoClave
        id={idNueva}
        etiqueta="Nueva contraseña"
        valor={nueva}
        alCambiar={setNueva}
        deshabilitado={enCurso}
        autoComplete="new-password"
        ayuda="Al menos 10 caracteres"
      />
      <CampoClave
        id={idRepetida}
        etiqueta="Repetir contraseña nueva"
        valor={repetida}
        alCambiar={setRepetida}
        deshabilitado={enCurso}
        autoComplete="new-password"
      />
      {error && <p role="alert" className="rounded-[7px] bg-error-container px-3 py-2 text-sm text-error">{error}</p>}
      <div className="flex justify-end border-t border-outline-variant pt-4">
        <button
          type="submit"
          disabled={enCurso || !actual || !nueva || !repetida}
          className="rounded-[7px] bg-primary px-5 py-2 text-sm font-bold text-on-primary outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enCurso ? 'Actualizando…' : 'Cambiar contraseña'}
        </button>
      </div>
    </form>
  )
}

function CampoClave({
  id,
  etiqueta,
  valor,
  alCambiar,
  deshabilitado,
  autoComplete,
  ayuda,
}: {
  id: string
  etiqueta: string
  valor: string
  alCambiar: (valor: string) => void
  deshabilitado: boolean
  autoComplete: string
  ayuda?: string
}) {
  const [mostrar, setMostrar] = useState(false)
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium text-on-surface">
        <KeyRound size={16} strokeWidth={1.75} className="text-on-surface-variant" />
        {etiqueta}
      </label>
      <div className="relative">
        <input
          id={id}
          type={mostrar ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          minLength={etiqueta === 'Contraseña actual' ? undefined : 10}
          disabled={deshabilitado}
          value={valor}
          onChange={evento => alCambiar(evento.target.value)}
          placeholder={ayuda ?? '••••••••'}
          className="h-10 w-full rounded-[7px] border border-outline-variant bg-surface-container py-2 pl-3 pr-11 [&::-ms-reveal]:hidden text-sm text-on-surface shadow-xs outline-none placeholder:text-on-surface-variant focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
        />
        <button
          type="button"
          onClick={() => setMostrar(valor => !valor)}
          disabled={deshabilitado}
          aria-label={mostrar ? `Ocultar ${etiqueta.toLowerCase()}` : `Mostrar ${etiqueta.toLowerCase()}`}
          aria-pressed={mostrar}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-[7px] text-on-surface-variant outline-none transition-colors hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
        >
          {mostrar ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
        </button>
      </div>
    </div>
  )
}
