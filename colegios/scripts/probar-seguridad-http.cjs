// Smoke de solo lectura contra API LOCAL. Crea únicamente sesiones de prueba
// (60 s), no modifica usuarios/notas/pagos, y las retira en finally.
const { readFileSync, existsSync } = require('node:fs');
const { resolve } = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const { parse } = require('dotenv');
const { Client } = require('pg');
const raiz = resolve(__dirname, '../backend');
const { createRequire } = require('node:module');
const { JwtService } = createRequire(resolve(raiz, 'package.json'))('@nestjs/jwt');
const entorno = { ...parse(readFileSync(resolve(raiz, '.env'))),
  ...(existsSync(resolve(raiz, '.env.local')) ? parse(readFileSync(resolve(raiz, '.env.local'))) : {}) };
if (entorno.NODE_ENV === 'production') throw new Error('Este smoke no se ejecuta en producción');
if (!['localhost', '127.0.0.1', '::1'].includes(entorno.DB_HOST)) {
  throw new Error('Este smoke solo crea sesiones en una base de datos local');
}
const bd = new Client({ host: entorno.DB_HOST, port: Number(entorno.DB_PORT || 5432), user: entorno.DB_USER,
  password: entorno.DB_PASSWORD, database: entorno.DB_NAME,
  ssl: entorno.DB_SSL === 'true' ? { rejectUnauthorized: true } : false });
const jwt = new JwtService({ secret: entorno.JWT_SECRETO });
const sesiones = [];
let comprobaciones = 0;
async function comprobar(nombre, ruta, esperado, token, opciones = {}) {
  const r = await fetch(`http://localhost:3000/api/v1/${ruta}`, {
    signal: AbortSignal.timeout(15_000),
    ...opciones,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...opciones.headers },
  });
  // No imprimir datos personales, tokens ni cuerpo de respuestas.
  if (r.status !== esperado) throw new Error(`${nombre}: HTTP ${r.status}, esperado ${esperado}`);
  await r.arrayBuffer();
  console.log(`OK ${nombre}: ${r.status}`);
  comprobaciones++;
}
async function tokenDe(usuario) {
  const sid = randomUUID(); const fid = randomUUID();
  await bd.query(`INSERT INTO sesiones_acceso (id,usuario_id,token_hash,familia_id,expira_en,agente)
    VALUES ($1,$2,$3,$4,now()+interval '60 seconds','prueba-seguridad-http')`,
    [sid,usuario.id,createHash('sha256').update(randomUUID()).digest('hex'),fid]);
  sesiones.push(sid);
  return jwt.sign({ sub: usuario.id, ins: usuario.institucion_id, sid, fid },
    { algorithm: 'HS256', issuer: 'kooaly-api', audience: 'kooaly-portales', expiresIn: 60 });
}
async function ejecutar() {
  await bd.connect();
  try {
    await comprobar('API lista', 'salud/listo', 200);
    await comprobar('Perfil sin sesión', 'personas/mi-perfil', 401);
    await comprobar('Origen externo rechazado', 'salud/vivo', 403, null,
      { headers: { Origin: 'https://origen-no-autorizado.invalid' } });
    await comprobar('Escritura con cookie sin origen rechazada', 'salud/vivo', 403, null,
      { method: 'POST', headers: { Cookie: 'kooaly_at=valor-de-prueba' } });
    await comprobar('Query duplicada rechazada', 'salud/vivo?limite=1&limite=2', 400);
    await comprobar('JSON inválido rechazado', 'salud/vivo', 400, null,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
    const { rows: usuarios } = await bd.query(`SELECT u.id,u.institucion_id,array_agg(DISTINCT r.codigo) AS roles
      FROM usuarios u JOIN usuario_roles ur ON ur.usuario_id=u.id JOIN roles r ON r.id=ur.rol_id
      WHERE u.estado='activo' AND u.eliminado_en IS NULL AND ur.eliminado_en IS NULL
        AND ur.desde<=CURRENT_DATE AND (ur.hasta IS NULL OR ur.hasta>=CURRENT_DATE)
      GROUP BY u.id`);
    for (const rol of ['alumno','docente','apoderado','admin']) {
      const usuario = usuarios.find(u => u.roles.length === 1 && u.roles.includes(rol));
      if (!usuario) { console.log(`Sin fixture para rol exclusivo ${rol}`); continue; }
      const token = await tokenDe(usuario);
      await comprobar(`Perfil ${rol}`, 'personas/mi-perfil', 200, token);
      if (rol !== 'admin') await comprobar(`Métricas protegidas ${rol}`, 'salud/metricas/cache', 403, token);
      if (rol === 'apoderado') {
        await comprobar('Apoderado no puede listar cobros de todo el colegio', 'tesoreria/pagos/recientes', 403, token);
        const { rows: hijos } = await bd.query(`SELECT v.alumno_id FROM apoderado_alumno v
          JOIN apoderados p ON p.id=v.apoderado_id WHERE p.usuario_id=$1
          AND v.eliminado_en IS NULL AND v.desde<=CURRENT_DATE AND (v.hasta IS NULL OR v.hasta>=CURRENT_DATE)`, [usuario.id]);
        if (hijos[0]) await comprobar('Apoderado puede consultar su hijo', `personas/alumnos/${hijos[0].alumno_id}`, 200, token);
        const { rows: ajenos } = await bd.query(`SELECT al.id FROM alumnos al JOIN usuarios u ON u.id=al.usuario_id
          WHERE u.institucion_id=$1 AND al.eliminado_en IS NULL AND u.eliminado_en IS NULL
          AND NOT(al.id=ANY($2::uuid[])) LIMIT 1`, [usuario.institucion_id,hijos.map(h=>h.alumno_id)]);
        if (ajenos[0]) await comprobar('Apoderado no puede consultar hijo ajeno', `personas/alumnos/${ajenos[0].id}`, 403, token);
      }
      const { rows: externos } = await bd.query(`SELECT al.id FROM alumnos al JOIN usuarios u ON u.id=al.usuario_id
        WHERE u.institucion_id<>$1 AND al.eliminado_en IS NULL AND u.eliminado_en IS NULL LIMIT 1`, [usuario.institucion_id]);
      if (externos[0]) await comprobar(`Frontera institucional ${rol}`, `personas/alumnos/${externos[0].id}`, 403, token);
      else console.log(`OMITIDO frontera institucional ${rol}: no existe alumno de otra institución; cubierta por pruebas unitarias`);
      await bd.query('UPDATE sesiones_acceso SET revocado_en=now(), motivo_revocacion=$2 WHERE id=$1', [sesiones.at(-1),'prueba']);
      await comprobar(`Revocación inmediata ${rol}`, 'personas/mi-perfil', 401, token);
    }
    console.log(`Comprobaciones HTTP correctas: ${comprobaciones}`);
  } finally {
    if (sesiones.length) await bd.query('DELETE FROM sesiones_acceso WHERE id=ANY($1::uuid[]) AND agente=$2', [sesiones,'prueba-seguridad-http']);
    await bd.end();
  }
}
ejecutar().catch(error => { console.error(error.message); process.exitCode=1; });
