import { useEffect, useRef, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { api } from '../lib/api'

interface ClienteToken {
  requestAccessToken(opciones?: { prompt?: string }): void
}
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(opciones: {
            client_id: string
            scope: string
            callback: (r: { access_token?: string; error?: string }) => void
            error_callback?: (e: { type?: string }) => void
          }): ClienteToken
        }
      }
    }
  }
}

/* Una sola consulta y una sola carga del script por pestaña. */
let opciones: Promise<{ google: string | null }> | null = null
const leerOpciones = () => (opciones ??= api<{ google: string | null }>('/auth/opciones').catch(() => ({ google: null })))

let script: Promise<void> | null = null
function cargarGoogle(): Promise<void> {
  script ??= new Promise<void>((listo, fallo) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => listo()
    s.onerror = () => {
      script = null
      fallo(new Error('No se pudo cargar el acceso con Google'))
    }
    document.head.appendChild(s)
  })
  return script
}

/** La «G» de Google en sus cuatro colores, como piden sus pautas de marca. */
function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

/**
 * «Continuar con Google» con el estilo de los botones de la landing. Abre la
 * ventana de Google y entrega a la API un token de acceso, que la API
 * verifica con Google. Solo aparece si la API tiene `GOOGLE_CLIENT_ID`.
 */
export default function BotonGoogle({ alObtener, ocupado }: { alObtener: (token: string) => void; ocupado?: boolean }) {
  const [clienteId, setClienteId] = useState<string | null>(null)
  const [listo, setListo] = useState(false)
  const cliente = useRef<ClienteToken | null>(null)
  const aviso = useRef(alObtener)
  useEffect(() => {
    aviso.current = alObtener
  })

  useEffect(() => {
    let vigente = true
    void leerOpciones().then((o) => vigente && setClienteId(o.google))
    return () => {
      vigente = false
    }
  }, [])

  // El script se carga antes del clic: Google exige abrir la ventana en el mismo gesto.
  useEffect(() => {
    if (!clienteId) return
    let vigente = true
    cargarGoogle()
      .then(() => {
        if (!vigente || !window.google) return
        cliente.current = window.google.accounts.oauth2.initTokenClient({
          client_id: clienteId,
          scope: 'openid email profile',
          callback: (r) => r.access_token && aviso.current(r.access_token),
        })
        setListo(true)
      })
      .catch(() => undefined)
    return () => {
      vigente = false
    }
  }, [clienteId])

  if (!clienteId) return null
  return (
    <>
      <button
        type="button"
        disabled={!listo || ocupado}
        onClick={() => cliente.current?.requestAccessToken({ prompt: 'select_account' })}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[8px] border border-[#e4e4e7] bg-white text-[14px] font-semibold text-[#111] shadow-[0_1px_2px_#00000008] transition-colors hover:border-[#d4d4d8] hover:bg-[#f7f7f8] disabled:opacity-60"
      >
        {ocupado ? <LoaderCircle size={18} className="animate-spin" /> : <LogoGoogle />}
        Continuar con Google
      </button>
      <div className="my-5 flex items-center gap-3 text-xs text-[#a1a1aa]" aria-hidden="true">
        <span className="h-px flex-1 bg-[#ececef]" />o<span className="h-px flex-1 bg-[#ececef]" />
      </div>
    </>
  )
}
