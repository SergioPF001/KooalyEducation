// Comprueba los artefactos producidos por las cuatro compilaciones de Vite.
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');

for (const portal of ['alumnos', 'padres', 'profesores', 'admin']) {
  const html = readFileSync(resolve(__dirname, `../apps/portal-${portal}/dist/index.html`), 'utf8');
  const meta = html.match(/<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*>/i)?.[0];
  assert.ok(meta, `${portal}: falta CSP en el HTML construido`);
  const politica = meta.match(/content="([^"]*)"/i)?.[1]
    .replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&');
  assert.ok(politica, `${portal}: CSP vacía`);
  const scripts = politica.split(';').find(d => d.trim().startsWith('script-src '));
  assert.ok(scripts, `${portal}: falta script-src`);
  assert.ok(!scripts.includes("'unsafe-inline'"), `${portal}: scripts inline sin restricción`);
  assert.ok(!scripts.includes("'unsafe-eval'"), `${portal}: eval sin restricción`);
  assert.ok(politica.includes("object-src 'none'"), `${portal}: objetos ejecutables habilitados`);
  let verificados = 0;
  for (const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/.test(script[1]) || !script[2].trim()) continue;
    const hash = createHash('sha256').update(script[2]).digest('base64');
    assert.ok(scripts.includes(`'sha256-${hash}'`), `${portal}: script inicial bloqueado por CSP`);
    verificados++;
  }
  console.log(`OK ${portal}: CSP de producción y ${verificados} scripts inline autorizados por hash`);
}
