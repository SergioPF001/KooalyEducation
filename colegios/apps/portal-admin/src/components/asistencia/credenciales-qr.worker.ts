import { crearPdfCredenciales } from './renderCredencialPdf'
import type { EntradaWorker, SalidaWorker } from './contratoQr'

const puerto = self as unknown as { postMessage: (mensaje: SalidaWorker, transferibles?: Transferable[]) => void }
self.addEventListener('message', (evento: MessageEvent<EntradaWorker>) => {
  if (evento.data.tipo !== 'generar') return
  void crearPdfCredenciales(evento.data, (hechas, total) => puerto.postMessage({ tipo: 'avance', hechas, total })).then(bytes => {
    const buffer = Uint8Array.from(bytes).buffer
    puerto.postMessage({ tipo: 'listo', bytes: buffer }, [buffer])
  }).catch((error: unknown) => puerto.postMessage({ tipo: 'error', mensaje: error instanceof Error ? error.message : 'No se pudieron generar las credenciales.' }))
})
