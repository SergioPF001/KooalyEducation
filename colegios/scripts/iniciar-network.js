const { spawn } = require('node:child_process')
const { join } = require('node:path')

// Backend y proxy viven en colegios/, junto a este script; npm se corre desde la raíz.
const colegios = join(__dirname, '..')

const servicios = [
  ['backend', null, join('dist', 'main.js')],
  ['alumnos', 'dev:alumnos:network'],
  ['padres', 'dev:padres:network'],
  ['profesores', 'dev:profesores:network'],
  ['admin', 'dev:admin:network'],
  ['proxy', null],
]

const procesos = new Map()
let cerrando = false

function iniciar(nombre, script, archivo) {
  const comando = archivo
    ? process.execPath
    : script
      ? process.env.ComSpec
      : process.execPath
  const argumentos = archivo
    ? [archivo]
    : script
      ? ['/d', '/s', '/c', `npm run ${script}`]
      : [join(colegios, 'proxy.js')]
  const proceso = spawn(comando, argumentos, {
    cwd: archivo ? join(colegios, 'backend') : process.cwd(),
    env: process.env,
    stdio: 'inherit',
  })

  procesos.set(nombre, proceso)
  proceso.on('close', (codigo, senal) => {
    procesos.delete(nombre)
    if (cerrando) return
    console.error(`[${nombre}] termino (codigo ${codigo ?? 'null'}, senal ${senal ?? 'ninguna'})`)
  })
  proceso.on('error', error => {
    console.error(`[${nombre}] no pudo iniciar: ${error.message}`)
  })
}

function cerrar() {
  if (cerrando) return
  cerrando = true
  for (const [nombre, proceso] of procesos) {
    if (!proceso.pid) continue
    try {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/PID', String(proceso.pid), '/T', '/F'], { stdio: 'ignore' })
      } else {
        proceso.kill('SIGTERM')
      }
    } catch (error) {
      console.error(`[${nombre}] no pudo cerrarse: ${error.message}`)
    }
  }
  setTimeout(() => process.exit(0), 500)
}

process.on('SIGINT', cerrar)
process.on('SIGTERM', cerrar)

for (const [nombre, script, archivo] of servicios) iniciar(nombre, script, archivo)
console.log('Servicios de red iniciados. Presiona Ctrl+C para detenerlos.')
