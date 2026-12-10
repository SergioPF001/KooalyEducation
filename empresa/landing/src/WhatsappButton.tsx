import { FaWhatsapp } from 'react-icons/fa6'
import { whatsappChat } from './contact'

const mensaje = 'Hola, estoy interesado en integrar Kooaly a mi institución, ¿podría darme más información?'

/** Botón flotante de WhatsApp, fijo en la esquina inferior derecha de todas las páginas. */
export default function WhatsappButton() {
  return <a
    className="whatsapp-float"
    href={whatsappChat(mensaje)}
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Escríbenos por WhatsApp"
    title="Escríbenos por WhatsApp"
  >
    <FaWhatsapp aria-hidden="true" />
  </a>
}
