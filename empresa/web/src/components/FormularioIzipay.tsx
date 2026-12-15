import { useEffect, useRef } from 'react'
import KRGlue from '@lyracom/embedded-form-glue'
import { ShieldCheck } from 'lucide-react'
import { mensajeAmable } from '../lib/api'

/* La librería es CommonJS: al compilar para producción, el `import` entrega el
   módulo entero y la librería queda un nivel más adentro, en `default`. */
const Krypton = (KRGlue as unknown as { default?: typeof KRGlue }).default ?? KRGlue

const TEMA_CSS = 'https://static.micuentaweb.pe/static/js/krypton-client/V4.0/ext/neon-reset.min.css'
const TEMA_JS = 'https://static.micuentaweb.pe/static/js/krypton-client/V4.0/ext/neon.js'

function cargarTema() {
  if (!document.querySelector(`link[href="${TEMA_CSS}"]`)) {
    const l = document.createElement('link')
    l.rel = 'stylesheet'
    l.href = TEMA_CSS
    document.head.appendChild(l)
  }
  if (!document.querySelector(`script[src="${TEMA_JS}"]`)) {
    const s = document.createElement('script')
    s.src = TEMA_JS
    document.head.appendChild(s)
  }
}

export interface RespuestaFormulario {
  'kr-answer': string
  'kr-hash': string
  'kr-hash-algorithm': string
}

/**
 * El formulario inteligente de Izipay (pagar o registrar una tarjeta): la
 * tarjeta desplegada y, si la tienda los tiene, los demás medios de pago. Al
 * enviarlo entrega la respuesta firmada para que la verifique la API; los
 * datos de la tarjeta nunca pasan por Kooaly.
 */
export default function FormularioIzipay({
  endpoint,
  clavePublica,
  formToken,
  alEnviar,
  alFallar,
}: {
  endpoint: string
  clavePublica: string
  formToken: string
  alEnviar: (respuesta: RespuestaFormulario) => void
  alFallar: (mensaje: string) => void
}) {
  const avisos = useRef({ alEnviar, alFallar })
  useEffect(() => {
    avisos.current = { alEnviar, alFallar }
  })

  useEffect(() => {
    let vigente = true
    let kr: Awaited<ReturnType<typeof KRGlue.loadLibrary>>['KR'] | null = null
    void (async () => {
      try {
        cargarTema()
        const { KR } = await Krypton.loadLibrary(endpoint, clavePublica)
        if (!vigente) return
        kr = KR
        await KR.setFormConfig({ formToken, 'kr-language': 'es-ES' })
        await KR.onError((error) => {
          // Con el formulario a la vista, Izipay ya enseña el rechazo junto al botón de pago.
          if (!document.querySelector('#formulario-izipay .kr-payment-button')) avisos.current.alFallar(error.errorMessage)
        })
        await KR.onSubmit((r) => {
          avisos.current.alEnviar({ 'kr-answer': r.rawClientAnswer, 'kr-hash': r.hash, 'kr-hash-algorithm': r.hashAlgorithm })
          // Izipay exige `false` sincrónico para no redirigir.
          return false
        })
        await KR.renderElements('#formulario-izipay')
      } catch (e) {
        if (vigente) avisos.current.alFallar(mensajeAmable(e))
      }
    })()
    return () => {
      vigente = false
      void kr?.removeForms()
    }
  }, [endpoint, clavePublica, formToken])

  return (
    <div>
      <div id="formulario-izipay">
        <div className="kr-smart-form" kr-card-form-expanded="" />
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-on-surface-variant">
        <ShieldCheck size={16} strokeWidth={2} /> Procesado por Izipay. Kooaly no ve ni guarda el número de tu tarjeta.
      </p>
    </div>
  )
}
