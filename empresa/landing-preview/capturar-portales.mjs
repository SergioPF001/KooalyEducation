import { spawn } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Captura páginas reales de los portales, servidas por los previews con datos ficticios.
const [nombre, puertoVista, ...vistas] = process.argv.slice(2)
if (!nombre || !puertoVista || !vistas.length) throw new Error('Uso: node capturar-portales.mjs portal puerto vista...')
const salida = new URL(`../landing/public/portal-${nombre}/`, import.meta.url)
const pagina = ({ alumnos: 'web', docentes: 'teacher', padres: 'parent', administracion: 'admin' })[nombre]
if (!pagina) throw new Error(`Portal desconocido: ${nombre}`)
const puerto = 45000 + Math.floor(Math.random() * 10000)
const perfil = join(tmpdir(), `kooaly-portal-${process.pid}`)
await mkdir(salida, { recursive: true })
const navegador = spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  `--remote-debugging-port=${puerto}`, `--user-data-dir=${perfil}`, 'about:blank',
], { stdio: 'ignore' })

async function esperarPagina() {
  for (let i = 0; i < 100; i++) {
    try {
      const paginas = await (await fetch(`http://127.0.0.1:${puerto}/json/list`)).json()
      const pagina = paginas.find(item => item.type === 'page')
      if (pagina) return pagina.webSocketDebuggerUrl
    } catch { /* Edge arranca. */ }
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  throw new Error('Edge no abrió su puerto de depuración')
}
const ws = new WebSocket(await esperarPagina())
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }) })
let siguiente = 0
const pendientes = new Map()
ws.addEventListener('message', e => {
  const mensaje = JSON.parse(e.data)
  const pendiente = pendientes.get(mensaje.id)
  if (!pendiente) return
  pendientes.delete(mensaje.id)
  mensaje.error ? pendiente.reject(new Error(mensaje.error.message)) : pendiente.resolve(mensaje.result)
})
function enviar(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++siguiente
    pendientes.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
}
async function evaluar(expression) {
  const resultado = await enviar('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (resultado.exceptionDetails) throw new Error(resultado.exceptionDetails.text)
  return resultado.result.value
}
try {
  await enviar('Page.enable')
  await enviar('Runtime.enable')
  await enviar('Emulation.setDeviceMetricsOverride', { width: 1920, height: 910, deviceScaleFactor: 1, mobile: false })
  for (const vista of vistas) {
    await enviar('Page.navigate', { url: `http://127.0.0.1:${puertoVista}/${pagina}.html?vista=${vista}` })
    let texto = ''
    for (let i = 0; i < 100; i++) {
      try { texto = await evaluar('document.readyState === "complete" && document.querySelector("#root")?.childElementCount ? document.body.innerText : ""') }
      catch { /* Navegación en curso. */ }
      if (texto?.length > 60) break
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    await evaluar('document.fonts.ready.then(() => true)')
    await new Promise(resolve => setTimeout(resolve, 900))
    texto = await evaluar('document.body.innerText')
    if (texto.length < 60 || texto.includes('Internal Server Error')) throw new Error(`${vista}: página incompleta: ${texto.slice(0, 120)}`)
    if (vista === 'nexa') {
      await evaluar('document.querySelector("[aria-label*=Nexa]")?.click()')
      await new Promise(resolve => setTimeout(resolve, 600))
    }
    if (vista === 'libretas') {
      const elegido = await evaluar('(() => { const boton = [...document.querySelectorAll("button")].find(b => b.textContent?.includes("Sofía Flores")); boton?.click(); return Boolean(boton) })()')
      if (!elegido) throw new Error('No se encontró la alumna de muestra para la boleta')
      await new Promise(resolve => setTimeout(resolve, 800))
    }
    if (vista === 'tareas-final') {
      const desplazado = await evaluar('(() => { const panel = document.querySelector("main"); const banner = document.querySelector(".tareas-curso-banner"); if (!panel || !banner) return false; panel.scrollTop += banner.getBoundingClientRect().top - panel.getBoundingClientRect().top - 500; return panel.scrollTop > 0 })()')
      if (!desplazado) throw new Error('No se pudo capturar el final de la línea de tareas')
      await new Promise(resolve => setTimeout(resolve, 350))
    }
    const captura = await enviar('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false })
    await writeFile(new URL(`${vista}.png`, salida), Buffer.from(captura.data, 'base64'))
    console.log(`${nombre}/${vista}: ${texto.replaceAll('\n', ' ').slice(0, 90)}`)
  }
} finally {
  ws.close()
  navegador.kill()
  try { await rm(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch { /* Edge puede tardar en cerrar. */ }
}
