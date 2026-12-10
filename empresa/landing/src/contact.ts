export const contactEmail = import.meta.env.VITE_CONTACT_EMAIL || 'soporte@kooalyedu.com'

export const contactHref = (subject: string, body: string) =>
  `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

export const whatsappMessage = 'Hola, me gustaría más información para integrar Kooaly a mi Institución Educativa'

/** Chat de WhatsApp con Kooaly, con `texto` ya escrito en la caja de mensaje. */
export const whatsappChat = (texto: string) => `https://wa.me/51955248473?text=${encodeURIComponent(texto)}`

/** Chat de WhatsApp con el mensaje inicial; si la persona escribió algo, va debajo. */
export const whatsappHref = (extra = '') => whatsappChat(extra ? `${whatsappMessage}\n\n${extra}` : whatsappMessage)
