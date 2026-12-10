// Node 24 carga la dependencia ESM transitiva; Jest 29 necesita delegarla al cargador nativo.
jest.mock('sanitize-html', () => {
  const { createRequire } = process.getBuiltinModule('node:module');
  return createRequire(__filename)('sanitize-html');
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sanearMarcaSidebar } from './marca-sidebar';

describe('marca horizontal SVG', () => {
  it('conserva los trazos y el viewBox de la marca de referencia', () => {
    const svg = readFileSync(join(__dirname, '../../../../../packages/api/assets/kooaly-educacion.svg'), 'utf8');
    const limpio = sanearMarcaSidebar(svg);
    expect(limpio).toContain('viewBox="0 0 1998 317"');
    expect(limpio).toContain('<path');
    expect(limpio).toContain('<mask id="letter-cutouts"');
    expect(limpio).toContain('mask="url(#letter-cutouts)"');
  });
  it('elimina contenido activo y referencias externas', () => {
    const svg = '<svg viewBox="0 0 100 20" onload="alert(1)"><script>alert(2)</script><foreignObject><iframe src="https://otro.test"/></foreignObject><image href="https://otro.test"/><path d="M0 0h100v20z" fill="url(https://otro.test)" onclick="alert(3)"/></svg>';
    const limpio = sanearMarcaSidebar(svg);
    expect(limpio).not.toMatch(/script|onload|onclick|foreignObject|iframe|href|https|url\(/i);
    expect(limpio).toContain('<path');
  });
  it('rechaza imágenes de otro formato, SVG vacío y archivos demasiado grandes', () => {
    expect(() => sanearMarcaSidebar('<html>marca</html>')).toThrow();
    expect(() => sanearMarcaSidebar('<svg/>')).toThrow();
    expect(() => sanearMarcaSidebar('<svg><script>alert(1)</script></svg>')).toThrow();
    expect(() => sanearMarcaSidebar('<svg>' + 'x'.repeat(131072) + '</svg>')).toThrow();
  });
});
