import { nombreDeArchivo, type DatosBoleta } from './modelo'
import type { PlantillaLibreta } from './plantillas'
import { crearPdfBoleta } from './descargar'

type MensajeWorker =
  | { tipo: 'procesada'; id: number }
  | { tipo: 'finalizado'; bytes: ArrayBuffer }
  | { tipo: 'error'; id?: number; mensaje: string }

type Progreso = { terminadas: number; total: number; alumno: string | null }

const limpiarNombre = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')

function nombreDelArchivo(datos: DatosBoleta) {
  const inicial = datos.periodos.singular.charAt(0).toUpperCase()
  return `Boletas_${datos.anio}_${inicial}${datos.bimestre}_${limpiarNombre(datos.alumno.salon)}.zip`
}

function esperar(
  worker: Worker,
  mensaje: unknown,
  esperado: MensajeWorker['tipo'],
  senal?: AbortSignal,
  transferibles?: Transferable[]
): Promise<MensajeWorker> {
  return new Promise((resolver, rechazar) => {
    const cancelar = () => terminar(() => rechazar(new DOMException('Operación cancelada.', 'AbortError')))
    const recibir = (evento: MessageEvent<MensajeWorker>) => {
      if (evento.data.tipo === 'error') {
        const motivo = evento.data.mensaje
        return terminar(() => rechazar(new Error(motivo)))
      }
      if (evento.data.tipo === esperado) terminar(() => resolver(evento.data))
    }
    const fallo = (evento: ErrorEvent) =>
      terminar(() =>
        rechazar(
          new Error(
            evento.message
              ? `No se pudo iniciar el proceso de PDF: ${evento.message}`
              : 'El proceso de PDF se interrumpió.'
          )
        )
      )
    const terminar = (accion: () => void) => {
      worker.removeEventListener('message', recibir)
      worker.removeEventListener('error', fallo)
      senal?.removeEventListener('abort', cancelar)
      accion()
    }
    if (senal?.aborted) return cancelar()
    worker.addEventListener('message', recibir)
    worker.addEventListener('error', fallo, { once: true })
    senal?.addEventListener('abort', cancelar, { once: true })
    if (transferibles) worker.postMessage(mensaje, transferibles)
    else worker.postMessage(mensaje)
  })
}

/**
 * Emite una boleta por vez: el renderer del navegador se mantiene en el
 * contexto donde sí está soportado y el Worker recibe los bytes para armar el
 * ZIP. Entre alumnos hay puntos de espera reales, por lo que React puede
 * actualizar el avance y el panel no queda congelado.
 */
export async function descargarBoletasDeAula({
  alumnos,
  cargarDatos,
  plantilla,
  senal,
  alAvanzar,
}: {
  alumnos: { alumnoId: string; nombres: string; apellidos: string }[]
  cargarDatos: (alumnoId: string, senal?: AbortSignal) => Promise<DatosBoleta>
  plantilla: PlantillaLibreta
  senal?: AbortSignal
  alAvanzar: (progreso: Progreso) => void
}): Promise<void> {
  if (alumnos.length === 0) throw new Error('El salón no tiene alumnos matriculados.')
  const worker = new Worker(new URL('./boletas-aula.worker.tsx', import.meta.url), { type: 'module' })

  try {
    let referencia: DatosBoleta | null = null
    for (let indice = 0; indice < alumnos.length; indice += 1) {
      if (senal?.aborted) throw new DOMException('Operación cancelada.', 'AbortError')
      const alumno = alumnos[indice]
      alAvanzar({
        terminadas: indice,
        total: alumnos.length,
        alumno: `${alumno.nombres} ${alumno.apellidos}`,
      })
      const datos = await cargarDatos(alumno.alumnoId, senal)
      referencia ??= datos
      const blob = await crearPdfBoleta(datos, plantilla)
      const bytes = await blob.arrayBuffer()
      await esperar(
        worker,
        { tipo: 'agregar', id: indice, nombre: nombreDeArchivo(datos), bytes },
        'procesada',
        senal,
        [bytes]
      )
      alAvanzar({ terminadas: indice + 1, total: alumnos.length, alumno: null })
    }

    const resultado = await esperar(worker, { tipo: 'finalizar' }, 'finalizado', senal)
    if (resultado.tipo !== 'finalizado' || !referencia) throw new Error('No se pudo preparar la descarga.')
    const url = URL.createObjectURL(new Blob([resultado.bytes], { type: 'application/zip' }))
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = nombreDelArchivo(referencia)
    document.body.appendChild(enlace)
    enlace.click()
    enlace.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  } finally {
    worker.terminate()
  }
}
