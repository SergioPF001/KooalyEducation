/**
 * Prueba de capacidad: usuarios conectados que navegan, como en un día normal.
 *
 *   k6 run scripts/carga/navegacion.js
 *   k6 run -e MAXIMO=2000 scripts/carga/navegacion.js
 *
 * Cada usuario virtual inicia sesión una sola vez y después abre la portada
 * del alumno —las peticiones que hace el portal al entrar— cada 5 a 15 s. Es
 * lo que hace alguien con el portal abierto: lo que mide es cuántas personas
 * conectadas a la vez soporta el servidor, no cuántos inicios de sesión por
 * segundo (para eso, `login-y-datos.js`).
 *
 * Mismas variables que `login-y-datos.js` (BASE_URL, CUENTAS) y la misma nota
 * sobre el desafío anti-bots y las IP simuladas.
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { SharedArray } from 'k6/data';
import crypto from 'k6/crypto';
import encoding from 'k6/encoding';

const BASE = __ENV.BASE_URL || 'http://localhost:3000/api/v1';
const MAXIMO = Number(__ENV.MAXIMO || 1500);
const LIMITE_MS = 2000;

const cuentas = new SharedArray('cuentas', () => JSON.parse(open(__ENV.CUENTAS || './salida/cuentas-k6.json')));

/* Lo que pide la portada del alumno al abrirse (`HomePage` y el marco). */
const PORTADA = [
  '/auth/yo',
  '/institucion/anio-activo',
  '/programacion/mis-cursos',
  '/actividades/mis-pendientes',
  '/clases/en-vivo',
  '/cartelera/vigentes',
  '/notificaciones/sin-leer',
];

const errores = new Rate('errores');
const peticionesLentas = new Counter('peticiones_lentas');
const tiempoPortada = new Trend('tiempo_portada', true);

const escalon = (usuarios) => [
  { duration: '45s', target: usuarios },
  { duration: '45s', target: usuarios },
];

export const options = {
  stages: [
    ...escalon(Math.round(MAXIMO * 0.2)),
    ...escalon(Math.round(MAXIMO * 0.4)),
    ...escalon(Math.round(MAXIMO * 0.6)),
    ...escalon(Math.round(MAXIMO * 0.8)),
    ...escalon(MAXIMO),
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    errores: ['rate<0.01'],
    http_req_duration: ['p(95)<2000'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

/* Estado de cada usuario virtual: su IP y su sesión, que duran toda la prueba. */
let ip = null;
let token = null;

function resolverDesafio(d) {
  for (let numero = 0; numero <= d.maximo; numero++) {
    if (crypto.sha256(d.sal + numero, 'hex') === d.desafio) {
      return encoding.b64encode(JSON.stringify({ desafio: d.desafio, numero, sal: d.sal, firma: d.firma }));
    }
  }
  return null;
}

function iniciarSesion() {
  const cuenta = cuentas[(__VU - 1) % cuentas.length];
  const cabeceras = { 'Content-Type': 'application/json', 'X-Cliente': 'movil', 'X-Forwarded-For': ip };
  const d = http.get(`${BASE}/auth/desafio`, { headers: cabeceras, tags: { paso: 'desafio' } });
  const cuerpo = d.status === 200 ? d.json() : null;
  const desafio = cuerpo && cuerpo.activo !== false ? resolverDesafio(cuerpo) : undefined;
  const r = http.post(`${BASE}/auth/iniciar-sesion`, JSON.stringify({ email: cuenta.email, contrasena: cuenta.contrasena, desafio }), {
    headers: cabeceras,
    tags: { paso: 'login' },
  });
  const ok = check(r, { 'login: HTTP 200': (x) => x.status === 200 });
  errores.add(!ok, { paso: 'login' });
  return ok ? r.json('tokenAcceso') : null;
}

export default function () {
  if (!ip) {
    const n = () => Math.floor(Math.random() * 254) + 1;
    ip = `10.${n()}.${n()}.${n()}`;
  }
  if (!token) {
    token = iniciarSesion();
    if (!token) {
      sleep(5);
      return;
    }
    sleep(1 + Math.random() * 2);
  }

  const cabeceras = { Authorization: `Bearer ${token}`, 'X-Forwarded-For': ip };
  const inicio = Date.now();
  const respuestas = http.batch(
    PORTADA.map((ruta) => ['GET', BASE + ruta, null, { headers: cabeceras, tags: { paso: 'portada' } }]),
  );
  tiempoPortada.add(Date.now() - inicio);

  for (const r of respuestas) {
    const ok = check(r, {
      'portada: HTTP 200': (x) => x.status === 200,
      'portada: menos de 2 s': (x) => x.timings.duration < LIMITE_MS,
    });
    errores.add(!ok, { paso: 'portada' });
    if (r.timings.duration >= LIMITE_MS) peticionesLentas.add(1, { paso: 'portada' });
    /* Sesión vencida o revocada: se vuelve a entrar en la próxima vuelta. */
    if (r.status === 401) token = null;
  }

  sleep(5 + Math.random() * 10);
}
