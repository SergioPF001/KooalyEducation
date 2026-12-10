import type { ChatResumen } from '@contrato';
import { adelanto, autorDelUltimo, rotuloAdjunto } from './adelantoChat';

const chat = (cambios: Partial<ChatResumen>): ChatResumen => ({
  id: 'c', tipo: 'grupo', titulo: 'Quinto B', ultimoMensaje: null, ultimoMensajeEn: null,
  ultimoAutorId: null, ultimoAdjunto: null, sinLeer: 0, silenciada: false, bloqueada: false,
  participantes: [
    { usuarioId: 'yo', nombre: 'Sergio Leonardo Piñas', avatarUrl: null },
    { usuarioId: 'ana', nombre: 'Ana María Torres', avatarUrl: null },
  ],
  ...cambios,
});

it('«Tú» para lo propio; el nombre de pila para lo ajeno; nada si no hay mensajes o el autor salió', () => {
  expect(autorDelUltimo(chat({ ultimoAutorId: 'yo' }), 'yo')).toBe('Tú');
  expect(autorDelUltimo(chat({ ultimoAutorId: 'ana' }), 'yo')).toBe('Ana');
  expect(autorDelUltimo(chat({}), 'yo')).toBeNull();
  expect(autorDelUltimo(chat({ ultimoAutorId: 'se-fue' }), 'yo')).toBeNull();
});

it('el adjunto solo deja el texto vacío; sin mensajes, el aviso de siempre', () => {
  expect(adelanto(chat({ ultimoMensaje: '', ultimoAdjunto: { tipo: 'imagen', cantidad: 1 } }))).toBe('');
  expect(adelanto(chat({ ultimoMensaje: 'Mira esto', ultimoAdjunto: { tipo: 'imagen', cantidad: 1 } }))).toBe('Mira esto');
  expect(adelanto(chat({}))).toBe('Todavía no hay mensajes');
});

it('nombra el adjunto según su tipo y cantidad', () => {
  expect(rotuloAdjunto({ tipo: 'imagen', cantidad: 1 })).toBe('Imagen adjunta');
  expect(rotuloAdjunto({ tipo: 'imagen', cantidad: 3 })).toBe('3 imágenes');
  expect(rotuloAdjunto({ tipo: 'archivo', cantidad: 1 })).toBe('Archivo adjunto');
  expect(rotuloAdjunto({ tipo: 'archivo', cantidad: 2 })).toBe('2 archivos');
});
