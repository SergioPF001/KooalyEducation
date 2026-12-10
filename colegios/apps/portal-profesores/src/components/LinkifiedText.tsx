import { Fragment } from 'react'

/*
 * Detecta URLs (con o sin protocolo) dentro de un texto plano.
 *
 * Son dos expresiones y no una con bandera global reutilizada: `test` sobre
 * una global avanza `lastIndex`, así que había que ponerlo a cero a mano
 * después de cada llamada. Eso es mutar un valor del módulo desde el render
 * —lo que señala la regla de inmutabilidad— y, peor, basta olvidar un reset
 * para que empiece a saltarse coincidencias de forma intermitente.
 */
const URL_PARTIR = /((?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,;:!?'"])/gi
const ES_URL = /^(?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,;:!?'"]$/i

export default function LinkifiedText({
  text,
  className = '',
}: {
  text: string
  className?: string
}) {
  const partes = text.split(URL_PARTIR)

  return (
    <span className={className}>
      {partes.map((parte, i) => {
        if (!ES_URL.test(parte)) {
          return <Fragment key={i}>{parte}</Fragment>
        }
        const href = parte.startsWith('http') ? parte : `https://${parte}`
        return (
          <a
            key={i}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary font-semibold underline underline-offset-2 hover:opacity-80 break-all"
          >
            {parte}
          </a>
        )
      })}
    </span>
  )
}
