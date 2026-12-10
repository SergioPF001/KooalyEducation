import { useEffect, useState } from 'react'
import { LoaderCircle, ShieldCheck, X } from 'lucide-react'

interface ConfirmacionOtpModalProps {
  abierto: boolean
  alCerrar: () => void
  alConfirmar: (codigo: string) => Promise<void>
}

/**
 * Segundo paso explícito antes de modificar una nota. Está separado de la
 * pantalla de revisión para que tareas y evaluaciones compartan exactamente
 * la misma confirmación y no diverjan en el detalle de seguridad.
 */
export default function ConfirmacionOtpModal({
  abierto,
  alCerrar,
  alConfirmar,
}: ConfirmacionOtpModalProps) {
  const [codigo, setCodigo] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (abierto) {
      setCodigo('')
      setError(null)
    }
  }, [abierto])

  if (!abierto) return null

  const confirmar = async () => {
    if (codigo.length !== 6 || guardando) return
    setGuardando(true)
    setError(null)
    try {
      await alConfirmar(codigo)
      alCerrar()
    } catch {
      setError('No pudimos confirmar el código. Verifica los 6 dígitos o solicita uno nuevo.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-gray-950/35 p-4 backdrop-blur-[2px] sm:items-center"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !guardando) alCerrar()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="otp-notas-titulo"
        className="w-full max-w-[390px] rounded-[18px] border border-outline-variant bg-surface p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-primary-container text-primary">
            <ShieldCheck size={21} strokeWidth={1.8} />
          </span>
          <button
            type="button"
            onClick={alCerrar}
            disabled={guardando}
            aria-label="Cerrar confirmación"
            className="-mr-2 -mt-2 flex h-9 w-9 items-center justify-center rounded-[9px] text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        <h2 id="otp-notas-titulo" className="mt-5 text-lg font-semibold tracking-[-0.2px] text-on-surface">
          Confirma el cambio de nota
        </h2>
        <p className="mt-2 text-sm leading-5 text-on-surface-variant">
          Enviamos un código de seguridad a tu correo. Vence en 10 minutos y se usa una sola vez.
        </p>

        <label className="mt-5 block">
          <span className="text-xs font-semibold text-on-surface">Código de 6 dígitos</span>
          <input
            autoFocus
            autoComplete="one-time-code"
            inputMode="numeric"
            maxLength={6}
            value={codigo}
            onChange={event => setCodigo(event.target.value.replace(/\D/g, ''))}
            onKeyDown={event => {
              if (event.key === 'Enter') void confirmar()
            }}
            disabled={guardando}
            aria-invalid={Boolean(error)}
            className="mt-2 h-12 w-full rounded-[10px] border border-outline-variant bg-surface px-3 text-center font-mono text-xl font-bold tracking-[0.45em] text-on-surface outline-none transition-colors placeholder:tracking-normal focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
            placeholder="000000"
          />
        </label>

        {error && <p className="mt-3 text-xs font-medium leading-5 text-error">{error}</p>}

        <button
          type="button"
          onClick={() => void confirmar()}
          disabled={codigo.length !== 6 || guardando}
          className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-[8px] bg-action px-4 text-sm font-semibold text-on-action transition-colors hover:bg-action-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          {guardando && <LoaderCircle size={16} className="animate-spin" />}
          {guardando ? 'Confirmando…' : 'Confirmar y guardar'}
        </button>
      </section>
    </div>
  )
}
