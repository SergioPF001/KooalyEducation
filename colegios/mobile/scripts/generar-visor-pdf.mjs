/**
 * Arma `assets/pdfjs/visor-pdf.html`: la vista previa de PDF del material en
 * Android.
 *
 * El WebView de iOS dibuja PDF solo; el de Android no. Ahí lo dibuja pdf.js,
 * el mismo motor del portal web, dentro de esta página. Va empaquetada en la
 * app —sin pedir nada a internet— y con pdf.js copiado de la versión que ya
 * usa la web (`pdfjs-dist` en el `node_modules` de la raíz): al actualizar
 * pdf.js, se vuelve a correr este guion.
 *
 * Se usa la compilación «legacy», que sigue andando en WebViews de Android
 * algo atrasados.
 *
 * Uso: `node scripts/generar-visor-pdf.mjs` desde `mobile/`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, '..', '..');
const pdfjs = dirname(createRequire(resolve(raiz, 'packages', 'api', 'package.json')).resolve('pdfjs-dist/package.json'));
const version = JSON.parse(readFileSync(resolve(pdfjs, 'package.json'), 'utf8')).version;

function fuente(nombre) {
  const codigo = readFileSync(resolve(pdfjs, 'legacy', 'build', nombre), 'utf8');
  /* Va dentro de un <script>: estas secuencias lo cortarían. */
  if (/<\/script|<!--|<script/i.test(codigo)) throw new Error(`${nombre} trae una secuencia que no puede ir dentro de <script>`);
  return codigo;
}

/**
 * El visor. Recibe el PDF en base64 por `window.kooalyMostrar` y avisa a la
 * app con `ReactNativeWebView.postMessage`: «preparado», «listo» o «error».
 *
 * Cada página es una caja con la proporción del papel; se dibuja al acercarse
 * a la vista y se borra al alejarse, para que un PDF largo no llene la
 * memoria del teléfono. Sin JavaScript del PDF (`isEvalSupported: false`, sin
 * XFA) y sin red: la política de seguridad de la página no deja pedir nada.
 */
const visor = String.raw`
(() => {
  const { getDocument } = globalThis.pdfjsLib;
  const contenedor = document.getElementById('paginas');
  const avisar = (mensaje) => window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(mensaje));
  const densidad = Math.min(window.devicePixelRatio || 1, 2);
  const paginas = [];

  async function dibujar(p) {
    if (p.dibujada || p.tarea) return;
    const vista = p.pagina.getViewport({ scale: (p.caja.clientWidth * densidad) / p.ancho });
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.floor(vista.width);
    lienzo.height = Math.floor(vista.height);
    p.tarea = p.pagina.render({ canvas: lienzo, viewport: vista });
    try {
      await p.tarea.promise;
      p.caja.replaceChildren(lienzo);
      p.dibujada = true;
    } catch (e) { /* cancelada al salir de la vista */ }
    p.tarea = null;
  }

  function borrar(p) {
    if (p.tarea) p.tarea.cancel();
    const lienzo = p.caja.querySelector('canvas');
    if (lienzo) { lienzo.width = 0; lienzo.height = 0; lienzo.remove(); }
    p.dibujada = false;
  }

  const observador = new IntersectionObserver((entradas) => {
    for (const entrada of entradas) {
      const p = paginas[Number(entrada.target.dataset.indice)];
      if (entrada.isIntersecting) dibujar(p); else borrar(p);
    }
  }, { rootMargin: '150% 0px' });

  let ancho = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === ancho) return;
    ancho = window.innerWidth;
    for (const p of paginas) { borrar(p); observador.unobserve(p.caja); observador.observe(p.caja); }
  });

  window.kooalyMostrar = async (base64, colores) => {
    document.documentElement.style.setProperty('--fondo', colores.fondo);
    document.documentElement.style.setProperty('--hoja', colores.hoja);
    try {
      const binario = atob(base64);
      const datos = new Uint8Array(binario.length);
      for (let i = 0; i < binario.length; i++) datos[i] = binario.charCodeAt(i);
      const documento = await getDocument({ data: datos, isEvalSupported: false, enableXfa: false }).promise;
      for (let n = 1; n <= documento.numPages; n++) {
        const pagina = await documento.getPage(n);
        const { width, height } = pagina.getViewport({ scale: 1 });
        const caja = document.createElement('div');
        caja.className = 'pagina';
        caja.style.aspectRatio = width + ' / ' + height;
        caja.dataset.indice = String(paginas.length);
        paginas.push({ pagina, caja, ancho: width, dibujada: false, tarea: null });
        contenedor.appendChild(caja);
        observador.observe(caja);
        if (n === 1) avisar({ tipo: 'listo', paginas: documento.numPages });
      }
    } catch (e) {
      avisar({ tipo: 'error', detalle: String((e && e.message) || e) });
    }
  };

  avisar({ tipo: 'preparado' });
})();
`;

const html = `<!doctype html>
<!-- Generado por scripts/generar-visor-pdf.mjs con pdf.js ${version}. No se edita a mano. -->
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src blob: data:; font-src blob: data:">
<style>
  :root { --fondo: #f2f4f7; --hoja: #ffffff; }
  html, body { margin: 0; padding: 0; background: var(--fondo); }
  #paginas { display: flex; flex-direction: column; gap: 8px; padding: 8px; }
  .pagina { width: 100%; background: var(--hoja); box-shadow: 0 1px 2px rgba(15, 18, 26, .14); }
  .pagina canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<div id="paginas"></div>
<!-- El «worker» corre en la página: desde un file:// el WebView no deja crear
     uno aparte, y pdf.js lo usa en el hilo principal si lo encuentra cargado. -->
<script type="module">${fuente('pdf.worker.min.mjs')}</script>
<script type="module">${fuente('pdf.min.mjs')}</script>
<script type="module">${visor}</script>
</body>
</html>
`;

const destino = resolve(aqui, '..', 'assets', 'pdfjs', 'visor-pdf.html');
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, html);
console.log(`✓ assets/pdfjs/visor-pdf.html con pdf.js ${version} (${(html.length / 1024 / 1024).toFixed(1)} MB)`);
