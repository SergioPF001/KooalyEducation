// Prepara y limpia las cuentas de la prueba de carga (`scripts/carga/*.js`).
//
//   node scripts/carga/cuentas.cjs preparar [cantidad]   (55 por defecto, el máximo que entra en un aula)
//   node scripts/carga/cuentas.cjs limpiar
//
// Crea alumnos de prueba y los matricula en el aula con más cursos, para que
// la carga de datos haga el trabajo real. Todo va por el API —así se invalidan
// las cachés— con una sesión de administrador efímera, y `limpiar` retira las
// matrículas, da de baja las cuentas, restaura el cupo y borra lo que quedó.
// SOLO contra una base local o de pruebas: escribe en ella.
const { readFileSync, writeFileSync, existsSync } = require('node:fs')
const { resolve, join } = require('node:path')
const { randomUUID, createHash } = require('node:crypto')
const { createRequire } = require('node:module')

const [accion, cantidadTexto = '55'] = process.argv.slice(2)
const raiz = resolve(__dirname, '../../backend')
const carpeta = resolve(__dirname, 'salida')
require('node:fs').mkdirSync(carpeta, { recursive: true })
const requerir = createRequire(resolve(raiz, 'package.json'))
const env = requerir('dotenv').parse(readFileSync(resolve(raiz, '.env')))
const { Client } = requerir('pg')
const { JwtService } = requerir('@nestjs/jwt')
const API = 'http://localhost:3000/api/v1'
const CONTRASENA = 'Carga-K6-2026!seguro'
const estadoRuta = join(carpeta, 'estado.json')
if (!['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST)) throw new Error('Solo contra una base local')
const bd = new Client({ host: env.DB_HOST, port: +env.DB_PORT, user: env.DB_MIGRACION_USER, password: env.DB_MIGRACION_PASSWORD, database: env.DB_NAME })

let token
let sid
async function sesionAdmin() {
  const admin = (await bd.query(`SELECT u.id,u.institucion_id FROM usuarios u JOIN usuario_roles ur ON ur.usuario_id=u.id JOIN roles r ON r.id=ur.rol_id
    WHERE u.estado='activo' AND u.eliminado_en IS NULL AND ur.eliminado_en IS NULL GROUP BY u.id HAVING array_agg(r.codigo)=ARRAY['admin']::varchar[] ORDER BY u.id LIMIT 1`)).rows[0]
  sid = randomUUID()
  const fid = randomUUID()
  await bd.query(`INSERT INTO sesiones_acceso (id,usuario_id,token_hash,familia_id,expira_en,agente) VALUES ($1,$2,$3,$4,now()+interval '10 minutes','prueba-carga-admin')`,
    [sid, admin.id, createHash('sha256').update(randomUUID()).digest('hex'), fid])
  token = new JwtService({ secret: env.JWT_SECRETO }).sign({ sub: admin.id, ins: admin.institucion_id, sid, fid },
    { algorithm: 'HS256', issuer: 'kooaly-api', audience: 'kooaly-portales', expiresIn: 600 })
}
async function llamar(metodo, ruta, cuerpo) {
  const r = await fetch(`${API}/${ruta}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
  const texto = await r.text()
  if (!r.ok) throw new Error(`${metodo} ${ruta}: HTTP ${r.status} ${texto.slice(0, 200)}`)
  return texto ? JSON.parse(texto) : null
}

async function preparar() {
  if (existsSync(estadoRuta)) throw new Error('Ya hay cuentas preparadas: limpiá primero')
  const cantidad = Number(cantidadTexto)
  const aula = (await bd.query(`SELECT a.id, a.cupo, a.matricula_abierta FROM aulas a WHERE a.eliminado_en IS NULL
    ORDER BY (SELECT count(*) FROM asignaciones s WHERE s.aula_id=a.id AND s.eliminado_en IS NULL) DESC LIMIT 1`)).rows[0]
  const estado = { aulaId: aula.id, cupoOriginal: aula.cupo, abiertaOriginal: aula.matricula_abierta, usuarioIds: [], matriculaIds: [], cuentas: [] }
  const guardar = () => writeFileSync(estadoRuta, JSON.stringify(estado, null, 1))
  guardar()
  await llamar('PATCH', `matricula/aulas/${aula.id}`, { cupo: 60, matriculaAbierta: true })

  const marca = Date.now()
  for (let i = 0; i < cantidad; i++) {
    const email = `carga.k6.${marca}.${String(i).padStart(3, '0')}@kooaly.test`
    const alta = await llamar('POST', 'personas/cuentas', { nombres: 'Carga', apellidos: `K6 ${i}`, email, papel: 'alumno', contrasena: CONTRASENA })
    estado.usuarioIds.push(alta.usuarioId)
    guardar()
    const alumnoId = (await bd.query('SELECT id FROM alumnos WHERE usuario_id=$1', [alta.usuarioId])).rows[0].id
    const matricula = await llamar('POST', 'matricula', { alumnoId, aulaId: aula.id })
    estado.matriculaIds.push(matricula.id)
    estado.cuentas.push({ email, contrasena: CONTRASENA })
    guardar()
  }
  /* Sin segundo factor ni avisos por correo: cada iteración entra desde una IP
     «nueva», y con el correo apagado el acceso fallaría a propósito (503). Es
     el caso de quien entra desde un equipo ya verificado. Solo estas cuentas. */
  await bd.query(
    `UPDATE usuarios SET dos_pasos_activo = false, avisos_inicio_sesion = false WHERE id = ANY($1::uuid[])`,
    [estado.usuarioIds],
  )
  writeFileSync(join(carpeta, 'cuentas-k6.json'), JSON.stringify(estado.cuentas))
  console.log(`${cantidad} alumnos de prueba matriculados en el aula (cupo ${aula.cupo} → 60 y matrícula abierta mientras dure la prueba)`)
}

async function limpiar() {
  const estado = existsSync(estadoRuta)
    ? JSON.parse(readFileSync(estadoRuta, 'utf8'))
    : { usuarioIds: [], matriculaIds: [] }
  /* También las que hayan quedado sueltas de una preparación cortada. */
  const sueltas = (await bd.query(`SELECT id, eliminado_en IS NOT NULL AS baja FROM usuarios WHERE email LIKE 'carga.k6.%@kooaly.test'`)).rows
  for (const u of sueltas) if (!estado.usuarioIds.includes(u.id)) estado.usuarioIds.push(u.id)
  const matriculasSueltas = (await bd.query(`SELECT m.id FROM matriculas m JOIN alumnos al ON al.id=m.alumno_id WHERE al.usuario_id = ANY($1::uuid[])`, [estado.usuarioIds])).rows
  for (const m of matriculasSueltas) if (!estado.matriculaIds.includes(m.id)) estado.matriculaIds.push(m.id)
  const activas = new Set(sueltas.filter(u => !u.baja).map(u => u.id))
  for (const id of estado.matriculaIds) await llamar('POST', `matricula/${id}/retirar`).catch(e => console.log('retiro:', e.message))
  const porBajar = estado.usuarioIds.filter(id => activas.has(id))
  for (let i = 0; i < porBajar.length; i += 20) {
    await llamar('DELETE', 'personas/cuentas', { usuarioIds: porBajar.slice(i, i + 20) }).catch(e => console.log('baja:', e.message))
  }
  if (estado.aulaId) {
    await llamar('PATCH', `matricula/aulas/${estado.aulaId}`, { cupo: estado.cupoOriginal, matriculaAbierta: estado.abiertaOriginal })
  }

  /* El API borra lógicamente; lo de la prueba se quita del todo. */
  const ids = estado.usuarioIds
  await bd.query('BEGIN')
  try {
    const sesiones = await bd.query('DELETE FROM sesiones_acceso WHERE usuario_id = ANY($1::uuid[])', [ids])
    await bd.query('DELETE FROM matriculas WHERE id = ANY($1::uuid[])', [estado.matriculaIds])
    await bd.query('DELETE FROM usuario_roles WHERE usuario_id = ANY($1::uuid[])', [ids])
    await bd.query('DELETE FROM alumnos WHERE usuario_id = ANY($1::uuid[])', [ids])
    const usuarios = await bd.query('DELETE FROM usuarios WHERE id = ANY($1::uuid[])', [ids])
    await bd.query('COMMIT')
    console.log(`Borrado: ${usuarios.rowCount} cuentas, ${estado.matriculaIds.length} matrículas, ${sesiones.rowCount} sesiones de la prueba; aula restaurada (cupo ${estado.cupoOriginal}, matrícula abierta: ${estado.abiertaOriginal})`)
  } catch (e) {
    await bd.query('ROLLBACK')
    console.log('No se pudieron borrar del todo (quedan dadas de baja):', e.message.slice(0, 160))
  }
  const restantes = (await bd.query(`SELECT count(*)::int n FROM usuarios WHERE email LIKE 'carga.k6.%@kooaly.test'`)).rows[0].n
  console.log('Cuentas de carga que quedan en la base:', restantes)
  if (existsSync(estadoRuta)) require('node:fs').renameSync(estadoRuta, join(carpeta, `estado-limpiado-${Date.now()}.json`))
}

;(async () => {
  await bd.connect()
  try {
    await sesionAdmin()
    if (accion === 'preparar') await preparar()
    else if (accion === 'limpiar') await limpiar()
    else throw new Error('Acción: preparar | limpiar')
  } finally {
    if (sid) await bd.query('DELETE FROM sesiones_acceso WHERE id=$1', [sid])
    await bd.end()
  }
})().catch(e => {
  console.error(e.message)
  process.exitCode = 1
})
