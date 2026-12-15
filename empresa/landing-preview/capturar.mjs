import { spawn } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const salida = resolve(process.argv[2] ?? fileURLToPath(new URL('../landing/public/hero-capturas/', import.meta.url)))
const vistas = ['cursos', 'horario', 'notas', 'perfil']
const titulos = {
  web: { cursos: 'Mis cursos', horario: 'Tu Horario', notas: 'Tus Notas', perfil: 'Sofía Flores' },
  mobile: { cursos: 'Mis cursos', horario: 'Mi Horario', notas: 'Mis notas', perfil: 'Mi perfil' },
}
const puerto = 45000 + Math.floor(Math.random() * 10000)
const perfil = join(tmpdir(), `kooaly-capturas-${process.pid}`)

await mkdir(salida, { recursive: true })
const navegador = spawn(edge, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  `--remote-debugging-port=${puerto}`, `--user-data-dir=${perfil}`, 'about:blank',
], { stdio: 'ignore' })

async function esperarPagina() {
  for (let intento = 0; intento < 100; intento++) {
    try {
      const respuesta = await fetch(`http://127.0.0.1:${puerto}/json/list`)
      const paginas = await respuesta.json()
      const pagina = paginas.find(item => item.type === 'page')
      if (pagina) return pagina.webSocketDebuggerUrl
    } catch { /* Edge está arrancando. */ }
    await new Promise(resolver => setTimeout(resolver, 100))
  }
  throw new Error('Edge no abrió el puerto de depuración')
}

const ws = new WebSocket(await esperarPagina())
await new Promise((resolver, rechazar) => {
  ws.addEventListener('open', resolver, { once: true })
  ws.addEventListener('error', rechazar, { once: true })
})

let siguienteId = 0
const pendientes = new Map()
ws.addEventListener('message', evento => {
  const mensaje = JSON.parse(evento.data)
  if (!mensaje.id) return
  const pendiente = pendientes.get(mensaje.id)
  if (!pendiente) return
  pendientes.delete(mensaje.id)
  if (mensaje.error) pendiente.reject(new Error(mensaje.error.message))
  else pendiente.resolve(mensaje.result)
})

function enviar(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++siguienteId
    pendientes.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
}

async function evaluar(expression) {
  const respuesta = await enviar('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (respuesta.exceptionDetails) throw new Error(respuesta.exceptionDetails.text)
  return respuesta.result.value
}

try {
  await enviar('Page.enable')
  await enviar('Runtime.enable')
  for (const plataforma of ['web', 'mobile']) {
    const [ancho, alto, puertoVista] = plataforma === 'web' ? [1600, 900, 5188] : [393, 766, 5189]
    await enviar('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: plataforma === 'mobile' })
    for (const vista of vistas) {
      await enviar('Page.navigate', { url: `http://127.0.0.1:${puertoVista}/${plataforma}.html?vista=${vista}` })
      let listo = false
      for (let intento = 0; intento < 80; intento++) {
        try {
          listo = await evaluar(`location.search.includes('vista=${vista}') && document.readyState === 'complete' && document.querySelector('#root')?.childElementCount > 0 && document.body.innerText.length > 60`)
        } catch { /* El contexto cambia mientras navega. */ }
        if (listo) break
        await new Promise(resolver => setTimeout(resolver, 100))
      }
      if (!listo) throw new Error(`${plataforma}-${vista}: la pantalla no cargó`)
      await evaluar('document.fonts.ready.then(() => true)')
      await new Promise(resolver => setTimeout(resolver, 1200))
      const tamano = await evaluar('({ ancho: innerWidth, alto: innerHeight, texto: document.body.innerText.slice(0, 80) })')
      if (tamano.ancho !== ancho || tamano.alto !== alto) throw new Error(`${plataforma}-${vista}: viewport ${JSON.stringify(tamano)}`)
      if (!await evaluar(`document.body.innerText.includes(${JSON.stringify(titulos[plataforma][vista])})`)) {
        throw new Error(`${plataforma}-${vista}: falta el título de la pantalla`)
      }
      const captura = await enviar('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false })
      const archivo = join(salida, `${plataforma}-${vista}.png`)
      await writeFile(archivo, Buffer.from(captura.data, 'base64'))
      console.log(`${plataforma}-${vista}: ${tamano.texto.replaceAll('\n', ' ').slice(0, 72)}`)
    }
  }
} finally {
  ws.close()
  navegador.kill()
  if (resolve(perfil).startsWith(`${resolve(tmpdir())}${sep}`)) {
    try { await rm(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
    catch { /* Edge puede tardar un instante más en cerrar los archivos del perfil. */ }
  }
}
