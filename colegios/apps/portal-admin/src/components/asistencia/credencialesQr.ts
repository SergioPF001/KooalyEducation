import { api, recurso, type DisenoCredencialQr } from '@kooaly/api'
import type { AlumnoCredencial, EntradaWorker, SalidaWorker } from './contratoQr'
import { errorDisenoCredencial, plantillaCredencial } from './disenoCredencial'

type Progreso = { hechas: number; total: number }

/** Nombre de archivo sin tildes ni signos: «3° A Secundaria» → «3_A_Secundaria». */
export const limpiarNombre = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')

/**
 * Genera las credenciales QR de asistencia en un Worker y descarga el PDF.
 *
 * Todo el PDF —los QR, el diseño y el archivo— se arma en el Worker: el panel
 * solo le pasa la lista y recibe los bytes, así un aula entera no congela la
 * pestaña. Cada Worker vive lo que dura una descarga y se cierra al terminar
 * o al cancelar, para no dejar memoria tomada.
 */
export async function generarCredencialesQr({
  alumnos,
  titulo,
  archivo,
  institucion,
  senal,
  alAvanzar,
  diseno,
  logo,
}: {
  alumnos: AlumnoCredencial[]
  titulo: string
  archivo: string
  institucion: string
  senal?: AbortSignal
  alAvanzar?: (progreso: Progreso) => void
  diseno?: DisenoCredencialQr | null
  logo?: string | null
}): Promise<void> {
  if (alumnos.length === 0) return Promise.reject(new Error('No hay alumnos para generar sus QR.'))
  const guardado = diseno === undefined ? (await api.disenoCredencialQr(senal)).diseno : diseno
  if (senal?.aborted) throw new DOMException('Operación cancelada.', 'AbortError')
  const vigente = guardado ?? plantillaCredencial()
  const error = errorDisenoCredencial(vigente)
  if (error) throw new Error(error)
  const worker = new Worker(new URL('./credenciales-qr.worker.ts', import.meta.url), { type: 'module' })

  return new Promise<void>((resolver, rechazar) => {
    const terminar = (accion: () => void) => {
      worker.terminate()
      senal?.removeEventListener('abort', cancelar)
      accion()
    }
    const cancelar = () => terminar(() => rechazar(new DOMException('Operación cancelada.', 'AbortError')))
    if (senal?.aborted) return cancelar()
    senal?.addEventListener('abort', cancelar, { once: true })

    worker.addEventListener('message', (evento: MessageEvent<SalidaWorker>) => {
      const mensaje = evento.data
      if (mensaje.tipo === 'avance') alAvanzar?.({ hechas: mensaje.hechas, total: mensaje.total })
      else if (mensaje.tipo === 'error') terminar(() => rechazar(new Error(mensaje.mensaje)))
      else if (mensaje.tipo === 'listo') {
        terminar(() => {
          descargar(new Blob([mensaje.bytes], { type: 'application/pdf' }), archivo)
          resolver()
        })
      }
    })
    worker.addEventListener('error', evento =>
      terminar(() =>
        rechazar(new Error(evento.message ? `No se pudo iniciar el generador de QR: ${evento.message}` : 'El generador de QR se interrumpió.'))
      )
    )

    const entrada: EntradaWorker = {
      tipo: 'generar',
      titulo,
      institucion,
      /* El Worker pide el logo por su cuenta: con la URL absoluta no depende
         de contra qué dirección resuelva una ruta relativa. */
      logoUrl: logo ?? new URL(recurso('/boleta/logo-kooaly.png'), window.location.origin).href,
      alumnos,
      diseno: vigente,
    }
    worker.postMessage(entrada)
  })
}

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  /* Se suelta después y no en el acto: algunos navegadores todavía están
     leyendo el blob cuando `click()` ya volvió. */
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
