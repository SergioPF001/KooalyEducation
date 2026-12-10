const { execFileSync } = require('node:child_process')

const puertos = new Set([80, 3000, 5173, 5174, 5175, 5176])
const esWindows = process.platform === 'win32'

if (!esWindows) {
  console.log('Limpieza automatica de puertos solo disponible en Windows.')
  process.exit(0)
}

const procesos = new Set()

const procesosProyecto = execFileSync(
  'powershell.exe',
  [
    '-NoProfile',
    '-Command',
    "Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\" | Where-Object { $_.CommandLine -match 'VP_Portal' -and $_.CommandLine -match 'iniciar-network|dist[\\\\/]main|vite[\\\\/]bin|proxy\\.js|dev:.*:network|run dev --workspace' } | Select-Object -ExpandProperty ProcessId | ConvertTo-Json -Compress",
  ],
  { encoding: 'utf8' },
).trim()

if (procesosProyecto) {
  const ids = JSON.parse(procesosProyecto)
  for (const id of Array.isArray(ids) ? ids : [ids]) procesos.add(Number(id))
}

const comando = `Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in @(${[...puertos].join(',')}) } | Select-Object LocalPort,OwningProcess | ConvertTo-Json -Compress`
const salida = execFileSync('powershell.exe', ['-NoProfile', '-Command', comando], { encoding: 'utf8' }).trim()
if (salida) {
  const conexiones = JSON.parse(salida)
  for (const conexion of Array.isArray(conexiones) ? conexiones : [conexiones]) {
    const pid = Number(conexion.OwningProcess)
    if (pid > 0 && pid !== process.pid) procesos.add(pid)
  }
}

for (const pid of procesos) {
  try {
    execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
    console.log(`Proceso anterior cerrado: ${pid}`)
  } catch {
    // The process may have exited between netstat and taskkill.
  }
}

if (procesos.size === 0) console.log('No habia procesos anteriores en los puertos del proyecto.')
