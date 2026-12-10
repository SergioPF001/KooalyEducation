import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { whatsappHref } from './contact'

const defaultPromptText = 'Quiero conocer Kooaly para mi colegio...'

type HeroChatPromptProps = {
  id?: string
  label?: string
  promptText?: string
  buttonText?: string
}

/** El mismo campo de consulta en el hero y en el cierre de la página. */
export default function HeroChatPrompt({
  id = 'hero-chat-message',
  label = '¿Qué necesita tu colegio?',
  promptText = defaultPromptText,
  buttonText = 'Hablemos',
}: HeroChatPromptProps) {
  const [message, setMessage] = useState('')
  const [animatedPlaceholder, setAnimatedPlaceholder] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? promptText : ''
  )

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let index = 0
    let deleting = false
    let timer: number
    const step = () => {
      if (deleting) {
        index -= 1
        setAnimatedPlaceholder(promptText.slice(0, index))
        if (index === 0) deleting = false
        timer = window.setTimeout(step, index === 0 ? 450 : 32)
      } else {
        index += 1
        setAnimatedPlaceholder(promptText.slice(0, index))
        if (index === promptText.length) deleting = true
        timer = window.setTimeout(step, deleting ? 1500 : 65)
      }
    }
    timer = window.setTimeout(step, 420)
    return () => window.clearTimeout(timer)
  }, [promptText])

  function continueToContact(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    window.open(whatsappHref(message.trim()), '_blank', 'noopener,noreferrer')
  }

  return <form className="hero-chat" onSubmit={continueToContact}>
    <label htmlFor={id}>{label}</label>
    <div className="hero-chat-row">
      <input id={id} value={message} onChange={event => setMessage(event.target.value)} placeholder={animatedPlaceholder} />
      <button className="rainbow-button" type="submit">{buttonText} <ArrowRight size={16} aria-hidden="true" /></button>
    </div>
  </form>
}
