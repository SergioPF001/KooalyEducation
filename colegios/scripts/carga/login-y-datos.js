/**
 * Prueba de carga: iniciar sesión → pensar → cargar datos.
 *
 *   k6 run scripts/carga/login-y-datos.js                      (perfil normal: 50 usuarios)
 *   k6 run -e PERFIL=estres scripts/carga/login-y-datos.js     (sube hasta 500 para ver dónde se rompe)
 *
 * Variables (`-e NOMBRE=valor`):
 *   BASE_URL     raíz del API                 (http://localhost:3000/api/v1)
 *   RUTA_LOGIN   endpoint de acceso           (/auth/iniciar-sesion)
 *   RUTA_DATOS   endpoint de carga de datos   (/programacion/mis-cursos: lo primero que pide la portada del alumno)
 *   CUENTAS      JSON con [{ email, contrasena }] (salida/cuentas-k6.json, lo genera `node scripts/carga/cuentas.cjs preparar`)
 *   PERFIL       normal | estres
 *
 * Dos detalles de este backend que la prueba tiene que respetar:
 *
 *  · El acceso exige la prueba de trabajo anti-bots (`GET /auth/desafio`). Se
 *    resuelve aquí igual que en el navegador. Para no gastar la CPU de la
 *    máquina que genera la carga, el backend de la prueba puede correr con
 *    BOTS_DESAFIO_DIFICULTAD=1000: verificar cuesta lo mismo con cualquier
 *    dificultad, así que el servidor no se mide distinto.
 *
 *  · Los límites son por IP. Cien personas reales llegan desde cien IPs; un
 *    solo k6 llega desde una. Cada iteración manda una IP distinta en
 *    X-Forwarded-For, que el backend solo acepta de un proxy local
 *    (`trust proxy: loopback`): sirve si k6 corre en la misma máquina que el
 *    API o detrás del nginx del VPS. Desde otra máquina, el límite por IP
 *    frenará la prueba, como frenaría a un atacante.
 *
 * Errores: una petición que no devuelve 200/201 o que tarda 2 s o más suma
 * a la métrica `errores` (y a `peticiones_lentas` si fue por tiempo).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { SharedArray } from 'k6/data';
import crypto from 'k6/crypto';
import encoding from 'k6/encoding';

const BASE = __ENV.BASE_URL || 'http://localhost:3000/api/v1';
const URL_LOGIN = BASE + (__ENV.RUTA_LOGIN || '/auth/iniciar-sesion');
const URL_DATOS = BASE + (__ENV.RUTA_DATOS || '/programacion/mis-cursos');
const LIMITE_MS = 2000;

const cuentas = new SharedArray('cuentas', () => JSON.parse(open(__ENV.CUENTAS || './salida/cuentas-k6.json')));

const errores = new Rate('errores');
const peticionesLentas = new Counter('peticiones_lentas');
const tiempoLogin = new Trend('tiempo_login', true);
const tiempoDatos = new Trend('tiempo_datos', true);

const PERFILES = {
  /* El pedido: subir a 50 en 30 s, sostener 1 min, bajar a 0 en 20 s. */
  normal: [
    { duration: '30s', target: 50 },
    { duration: '1m', target: 50 },
    { duration: '20s', target: 0 },
  ],
  /* Escalones para encontrar el punto de quiebre. */
  estres: [
    { duration: '20s', target: 100 },
    { duration: '40s', target: 100 },
    { duration: '20s', target: 200 },
    { duration: '40s', target: 200 },
    { duration: '20s', target: 350 },
    { duration: '40s', target: 350 },
    { duration: '20s', target: 500 },
    { duration: '40s', target: 500 },
    { duration: '20s', target: 0 },
  ],
};

export const options = {
  stages: PERFILES[__ENV.PERFIL || 'normal'],
  thresholds: {
    errores: ['rate<0.01'],
    'http_req_duration{paso:login}': ['p(95)<2000'],
    'http_req_duration{paso:datos}': ['p(95)<2000'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

/** Una IP distinta por iteración: cada vuelta es «otra persona». */
function ipSimulada() {
  const r = () => Math.floor(Math.random() * 254) + 1;
  return `10.${r()}.${r()}.${r()}`;
}

function resolverDesafio(d) {
  for (let numero = 0; numero <= d.maximo; numero++) {
    if (crypto.sha256(d.sal + numero, 'hex') === d.desafio) {
      return encoding.b64encode(JSON.stringify({ desafio: d.desafio, numero, sal: d.sal, firma: d.firma }));
    }
  }
  return null;
}

/** Valida estado y tiempo; cualquiera de los dos que falle cuenta como error. */
function validar(respuesta, paso) {
  const ok = check(respuesta, {
    [`${paso}: HTTP 200 o 201`]: (r) => r.status === 200 || r.status === 201,
    [`${paso}: menos de 2 s`]: (r) => r.timings.duration < LIMITE_MS,
  });
  errores.add(!ok, { paso });
  if (respuesta.timings.duration >= LIMITE_MS) peticionesLentas.add(1, { paso });
  return ok;
}

export default function () {
  const cuenta = cuentas[(__VU - 1) % cuentas.length];
  const ip = ipSimulada();
  /* `X-Cliente: movil` hace que el JWT llegue en el cuerpo; el navegador lo
     recibe en una cookie HttpOnly, que k6 también guardaría solo. */
  const cabeceras = { 'Content-Type': 'application/json', 'X-Cliente': 'movil', 'X-Forwarded-For': ip };

  // 0. La prueba de trabajo anti-bots, que forma parte del acceso.
  const pedido = http.get(`${BASE}/auth/desafio`, { headers: cabeceras, tags: { paso: 'desafio' } });
  let desafio;
  if (pedido.status === 200) {
    const d = pedido.json();
    desafio = d.activo === false ? undefined : resolverDesafio(d);
  }

  // 1. Login con credenciales.
  const login = http.post(URL_LOGIN, JSON.stringify({ email: cuenta.email, contrasena: cuenta.contrasena, desafio }), {
    headers: cabeceras,
    tags: { paso: 'login' },
  });
  tiempoLogin.add(login.timings.duration);
  if (!validar(login, 'login')) return;

  // 2. El token de la respuesta.
  const token = login.json('tokenAcceso');
  if (!token) {
    errores.add(true, { paso: 'login' });
    return;
  }

  // 3. Lo que tarda una persona en mirar la pantalla.
  sleep(1 + Math.random() * 2);

  // 4. Carga de datos con el token.
  const datos = http.get(URL_DATOS, {
    headers: { Authorization: `Bearer ${token}`, 'X-Forwarded-For': ip },
    tags: { paso: 'datos' },
  });
  tiempoDatos.add(datos.timings.duration);
  validar(datos, 'datos');
}
