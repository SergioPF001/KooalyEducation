const { spawn } = require('node:child_process')
const { existsSync } = require('node:fs')
const { join } = require('node:path')
const readline = require('node:readline')

const raiz = join(__dirname, '..')
const movil = join(raiz, 'mobile')
const esWindows = process.platform === 'win32'
const SALUD = 'http://localhost:3000/api/v1/salud/vivo'
const ESPERA_MAXIMA_MS = 180_000

const procesos = new Map()
let cerrando = false

function ejecutar(nombre, comando, opciones = {}) {
  const proceso = spawn(
    esWindows ? process.env.ComSpec : 'sh',
    esWindows ? ['/d', '/s', '/c', comando] : ['-c', comando],
    { cwd: raiz, env: process.env, ...opciones },
  )
  procesos.set(nombre, proceso)
  proceso.on('close', () => procesos.delete(nombre))
  proceso.on('error', error => {
    console.error(`[${nombre}] no pudo iniciar: ${error.message}`)
  })
  return proceso
}

// Con la salida en tubería el modo watch de Nest no limpia la pantalla, así
// que el QR de Expo no desaparece cuando el backend recompila.
function prefijar(proceso, nombre) {
  for (const flujo of [proceso.stdout, proceso.stderr]) {
    readline.createInterface({ input: flujo }).on('line', linea => {
      console.log(`[${nombre}] ${linea}`)
    })
  }
}

function terminado(proceso) {
  return new Promise(resolver => proceso.on('close', codigo => resolver(codigo)))
}

async function backendVivo() {
  try {
    const respuesta = await fetch(SALUD, { signal: AbortSignal.timeout(2000) })
    return respuesta.ok
  } catch {
    return false
  }
}

async function esperarBackend(backend) {
  let salio = false
  backend.on('close', () => { salio = true })
  const limite = Date.now() + ESPERA_MAXIMA_MS
  while (Date.now() < limite) {
    if (salio) return 'salio'
    if (await backendVivo()) return 'listo'
    await new Promise(resolver => setTimeout(resolver, 1000))
  }
  return 'tarde'
}

function cerrar(codigo = 0) {
  if (cerrando) return
  cerrando = true
  for (const [nombre, proceso] of procesos) {
    if (!proceso.pid) continue
    try {
      if (esWindows) {
        spawn('taskkill', ['/PID', String(proceso.pid), '/T', '/F'], { stdio: 'ignore' })
      } else {
        proceso.kill('SIGTERM')
      }
    } catch (error) {
      console.error(`[${nombre}] no pudo cerrarse: ${error.message}`)
    }
  }
  setTimeout(() => process.exit(codigo), 500)
}

process.on('SIGINT', () => cerrar())
process.on('SIGTERM', () => cerrar())

async function main() {
  if (!existsSync(join(movil, 'node_modules'))) {
    console.log('Instalando las dependencias de mobile/ (solo la primera vez)...')
    const codigo = await terminado(ejecutar('instalar', 'npm install --prefix mobile', { stdio: 'inherit' }))
    if (codigo !== 0) return cerrar(codigo ?? 1)
  }

  if (await backendVivo()) {
    console.log('El backend ya esta corriendo en :3000; se reutiliza.')
  } else {
    console.log('Iniciando el backend (la primera compilacion tarda un poco)...')
    const backend = ejecutar('backend', 'npm run dev:backend', { stdio: ['ignore', 'pipe', 'pipe'] })
    prefijar(backend, 'backend')
    const estado = await esperarBackend(backend)
    if (estado === 'salio') {
      console.error('El backend se detuvo al arrancar. Revisa PostgreSQL, Redis y backend/.env.')
      return cerrar(1)
    }
    if (estado === 'tarde') {
      console.warn('El backend aun no responde; la app abrira, pero sin datos hasta que termine.')
    } else {
      console.log('Backend listo en :3000.')
    }
  }

  console.log('Iniciando Expo. Escanea el QR con la camara del iPhone; se abre en Expo Go.')
  const expo = ejecutar('expo', 'npx expo start', { cwd: movil, stdio: 'inherit' })
  expo.on('close', codigo => cerrar(codigo ?? 0))
}

main()
