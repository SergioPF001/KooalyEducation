import type { ChatResumen } from '@kooaly/api'

/**
 * La foto que representa un chat en la lista y en la cabecera.
 *
 * En uno de a dos es la de la otra persona —la cuenta supervisada ya da
 * nombre a la página—; un grupo no tiene una cara que lo resuma y va con sus
 * iniciales.
 */
export function avatarDelChat(chat: ChatResumen, cuentaId: string | undefined): string | null {
  if (chat.tipo !== 'directa') return null
  return chat.participantes.find(p => p.usuarioId !== cuentaId)?.avatarUrl ?? null
}
