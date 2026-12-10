const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();
const proxyPort = Number(process.env.PROXY_PORT || 80);
app.disable('x-powered-by');

// Borde local: no aceptar IP/protocolo inventados por un cliente externo.
// Si hay otro proxy delante, configurar explícitamente su confianza al desplegar.
function limpiarReenvio(request) {
  for (const header of ['forwarded', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'x-forwarded-port']) delete request.headers[header];
}
app.use((request, response, next) => {
  limpiarReenvio(request);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

const proxyOptions = (target, pathRewrite) => ({
  target,
  changeOrigin: true,
  /* Sin suscripción automática a los websockets: con `ws: true` cada proxy se
     engancha solo al evento `upgrade` del servidor en la primera petición, y
     junto al manejador de abajo cada websocket se reenviaba dos veces —el
     canal en vivo se cortaba con «socket hang up»—. Los reenvía solo el
     manejador de `upgrade`, que sabe a qué proxy le toca cada camino. */
  ws: false,
  /* X-Forwarded-For con la IP de cada computadora: el backend limita por IP
     y, sin esto, todo el colegio contaba como una sola —la de este proxy—. */
  xfwd: true,
  ...(pathRewrite ? { pathRewrite } : {}),
  // Origin se conserva: quitarlo anulaba CORS/CSRF en el backend.
});

const apiProxy = createProxyMiddleware(
  proxyOptions('http://localhost:3000', { '^/': '/api/' }),
);
const socketProxy = createProxyMiddleware(
  proxyOptions('http://localhost:3000', { '^/': '/socket.io/' }),
);
const alumnosProxy = createProxyMiddleware(proxyOptions('http://localhost:5173'));
const padresProxy = createProxyMiddleware(
  proxyOptions('http://localhost:5174', { '^/': '/padres/' }),
);
const profesoresProxy = createProxyMiddleware(
  proxyOptions('http://localhost:5175', { '^/': '/profesor/' }),
);
const adminProxy = createProxyMiddleware(
  proxyOptions('http://localhost:5176', { '^/': '/admin/' }),
);

app.use('/api', apiProxy);
app.use('/socket.io', socketProxy);
app.use('/padres', padresProxy);
app.use('/profesor', profesoresProxy);
app.use('/admin', adminProxy);
app.use('/', alumnosProxy);

const server = app.listen(proxyPort, '0.0.0.0', () => {
  console.log(`Proxy unificado corriendo en http://0.0.0.0:${proxyPort}`);
  console.log('Portales: /, /padres, /profesor y /admin');
});

/*
 * Los websockets —el canal en vivo en `/api/socket.io` y la recarga en caliente
 * de Vite bajo cada portal— no pasan por express: llegan acá con el camino
 * completo. Cada proxy vuelve a anteponer su prefijo con `pathRewrite`, así que
 * se le quita antes; si no, `/api/socket.io` salía como `/api/api/socket.io`.
 */
const PREFIJOS = [
  ['/api', apiProxy],
  ['/socket.io', socketProxy],
  ['/padres', padresProxy],
  ['/profesor', profesoresProxy],
  ['/admin', adminProxy],
];

server.on('upgrade', (request, socket, head) => {
  limpiarReenvio(request);
  const encontrado = PREFIJOS.find(([prefijo]) => request.url.startsWith(prefijo));
  if (!encontrado) {
    alumnosProxy.upgrade(request, socket, head);
    return;
  }
  const [prefijo, proxy] = encontrado;
  request.url = request.url.slice(prefijo.length) || '/';
  proxy.upgrade(request, socket, head);
});
