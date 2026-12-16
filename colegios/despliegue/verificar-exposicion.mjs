/**
 * ¿Qué ve un atacante de este servidor? Se corre DESDE AFUERA del VPS —tu PC—,
 * después de desplegar y tras cada cambio de nginx o del firewall.
 *
 *   node colegios/despliegue/verificar-exposicion.mjs micolegio.edu.pe
 *   node colegios/despliegue/verificar-exposicion.mjs --empresa kooalyedu.com
 *
 * Solo hace peticiones que no cambian nada: sin credenciales ni datos. Sale con
 * código 1 si encuentra algo abierto que no debería.
 */
import { lookup } from 'node:dns/promises'
import { request } from 'node:https'
import { request as requestHttp } from 'node:http'
import { connect } from 'node:net'

const args = process.argv.slice(2)
const empresa = args.includes('--empresa')
const dominio = args.find(a => !a.startsWith('--'))
/* Solo para ensayar la configuración en local con un certificado propio. */
const puerto = Number(process.env.PUERTO_HTTPS || 443)
const inseguro = process.env.CERTIFICADO_PROPIO === '1'

if (!dominio) {
  console.error('Uso: node verificar-exposicion.mjs [--empresa] <dominio>')
  process.exit(2)
}

const host = empresa ? dominio : `api.${dominio}`
let fallos = 0

function anotar(bien, texto, detalle = '') {
  if (!bien) fallos++
  console.log(`${bien ? '  bien ' : '✗ MAL  '} ${texto}${detalle ? ` — ${detalle}` : ''}`)
}

/** Una petición; `null` si la conexión se rechaza o se corta. */
function pedir(ruta, { metodo = 'GET', cabeceras = {}, nombre = host, sinNombre = false, plano = false } = {}) {
  return new Promise(resolver => {
    const req = (plano ? requestHttp : request)(
      {
        host: sinNombre ? ip : nombre,
        servername: sinNombre ? '' : nombre,
        port: plano ? 80 : puerto,
        path: ruta,
        method: metodo,
        headers: { ...cabeceras, ...(metodo === 'POST' ? { 'content-length': 0 } : {}) },
        rejectUnauthorized: !inseguro && !sinNombre,
        timeout: 8000,
      },
      res => {
        res.resume()
        res.on('end', () => resolver({ estado: res.statusCode, cabeceras: res.headers }))
      }
    )
    req.on('upgrade', (res, socket) => (socket.destroy(), resolver({ estado: res.statusCode, cabeceras: res.headers })))
    req.on('timeout', () => req.destroy())
    req.on('error', () => resolver(null))
    req.end()
  })
}

const abierto = (direccion, p) =>
  new Promise(resolver => {
    const s = connect({ host: direccion, port: p, timeout: 4000 })
    const fin = r => (s.destroy(), resolver(r))
    s.on('connect', () => fin(true)).on('timeout', () => fin(false)).on('error', () => fin(false))
  })

const { address: ip } = await lookup(host)
console.log(`\n${host} → ${ip}\n`)

console.log('Puertos internos')
/* La empresa comparte servidor con otros proyectos: se miran sus puertos, no los ajenos. */
const internos = empresa
  ? [[18091, 'landing y panel'], [18092, 'API de empresa'], [5432, 'PostgreSQL'], [6379, 'Redis']]
  : [[3000, 'backend'], [3100, 'API de empresa'], [5432, 'PostgreSQL'], [6432, 'PgBouncer'], [6379, 'Redis']]
for (const [p, que] of internos) {
  anotar(!(await abierto(ip, p)), `${p} (${que}) cerrado`)
}

console.log('\nEntrada')
if (!empresa) anotar((await pedir('/', { sinNombre: true })) === null, 'entrar por la IP no muestra nada')
if (puerto === 443) {
  const r = await pedir('/', { plano: true })
  anotar(r?.estado === 301, 'HTTP redirige a HTTPS', r ? `HTTP ${r.estado}` : 'sin respuesta')
}

console.log('\nLo que no debe verse')
const ocultas = empresa
  ? ['/api/v1/salud', '/api/v1/SALUD', '/api/', '/.env', '/.git/config', '/panel/.env']
  : ['/api/docs', '/api/docs-json', '/api/v1/salud/listo', '/api/v1/SALUD/vivo', '/api/v1/salud/metricas/cache', '/.env', '/']
for (const ruta of ocultas) {
  const r = await pedir(ruta)
  anotar(r?.estado === 404, `${ruta} oculto`, `HTTP ${r?.estado}`)
}

console.log('\nSin sesión no se lee ni se escribe')
const privadas = empresa
  ? [['GET', '/api/v1/equipo/resumen'], ['GET', '/api/v1/suscripciones'], ['GET', '/api/v1/facturas'], ['GET', '/api/v1/auth/cuenta']]
  : [
      ['GET', '/api/v1/personas/directorio?rol=alumno'], ['GET', '/api/v1/tesoreria/cobranza'],
      ['GET', '/api/v1/institucion'], ['GET', '/api/v1/matricula/aulas'],
      ['POST', '/api/v1/personas/cuentas'], ['POST', '/api/v1/tesoreria/pagos'],
    ]
for (const [metodo, ruta] of privadas) {
  const r = await pedir(ruta, { metodo })
  anotar(r?.estado === 401 || (metodo === 'POST' && r?.estado === 403), `${metodo} ${ruta.split('?')[0]}`, `HTTP ${r?.estado}`)
}

console.log('\nOtros sitios y cabeceras')
{
  const r = await pedir(empresa ? '/api/v1/auth/opciones' : '/api/v1/auth/desafio', { cabeceras: { origin: 'https://sitio-ajeno.example' } })
  anotar(r?.cabeceras['access-control-allow-origin'] !== 'https://sitio-ajeno.example', 'una página ajena no puede usar la API')
  const v = await pedir('/api/v1/auth/' + (empresa ? 'opciones' : 'desafio'))
  anotar(v?.estado === 200, 'lo público sigue funcionando (acceso)', `HTTP ${v?.estado}`)
  anotar(Boolean(v?.cabeceras['strict-transport-security']), 'HTTPS obligatorio (HSTS)')
  anotar(!v?.cabeceras['x-powered-by'] && !/\d/.test(v?.cabeceras.server ?? ''), 'no anuncia versiones', v?.cabeceras.server)
  const ipn = await pedir(empresa ? '/api/v1/pagos/izipay/ipn' : '/api/v1/tesoreria/pasarela/izipay/ipn', { metodo: 'POST' })
  anotar(ipn?.estado === 400, 'Izipay llega, y sin firma se rechaza', `HTTP ${ipn?.estado}`)
  if (!empresa) {
    const abrirCanal = origin => pedir('/api/socket.io/?EIO=4&transport=websocket', {
      cabeceras: { origin, connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': 'dmVyaWZpY2FjaW9uLWtvbw==' },
    })
    const ajeno = await abrirCanal('https://sitio-ajeno.example')
    anotar(ajeno?.estado !== 101, 'canal en vivo cerrado a otros sitios', `HTTP ${ajeno?.estado}`)
    const propio = await abrirCanal(`https://alumnos.${dominio}${puerto === 443 ? '' : ':' + puerto}`)
    anotar(propio?.estado === 101, 'canal en vivo abierto a los portales', `HTTP ${propio?.estado}`)
  }
}

if (empresa) {
  console.log('\nPáginas')
  for (const ruta of ['/', '/portales', '/terminos-y-condiciones', '/panel/', '/panel/ingresar', '/panel/registro', '/carrito', '/panel/checkout']) {
    const r = await pedir(ruta)
    anotar(r?.estado === 200 && Boolean(r.cabeceras['content-security-policy']), ruta, `HTTP ${r?.estado}`)
  }
} else {
  console.log('\nPortales')
  for (const p of ['admin', 'alumnos', 'profesores', 'padres']) {
    const nombre = `${p}.${dominio}`
    const r = await pedir('/login', { nombre })
    const e = await pedir('/.env', { nombre })
    anotar(r?.estado === 200 && e?.estado === 404, nombre, `HTTP ${r?.estado}, .env ${e?.estado}`)
  }
}

console.log(fallos ? `\n${fallos} problema(s). No entregues el servidor así.\n` : '\nTodo cerrado salvo lo que tiene que estar abierto.\n')
process.exit(fallos ? 1 : 0)
