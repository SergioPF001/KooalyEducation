/**
 * Copia el sistema de diseño de la web a la app.
 *
 * La fuente de verdad es `apps/portal-alumnos/src/index.css`: de ahí salen los
 * colores de los cuatro portales, en claro y en oscuro. En vez de copiar los
 * hexadecimales a mano —y que se desincronicen en el siguiente ajuste de
 * paleta—, este guion los lee y escribe `src/tema/tokens.generados.ts`.
 *
 * También trae el logotipo en texto de `public/kooaly-texto.svg`, con el
 * degradado cambiado por `currentColor` —la web lo pinta negro en claro y
 * blanco en oscuro, y en la app lo decide el tema—, la marca «Kooaly
 * Educación» del sidebar web (`packages/api/assets/kooaly-educacion.svg`), y
 * los iconos propios de la navegación (`components/ui/Icono*.ts`).
 *
 * Uso: `npm run diseno` desde `mobile/`, cada vez que cambie la paleta web.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, '..', '..');
const portal = resolve(raiz, 'apps', 'portal-alumnos');
const css = readFileSync(resolve(portal, 'src', 'index.css'), 'utf8');

/** El cuerpo de un bloque de primer nivel: termina en la primera llave de columna 0. */
function bloque(inicio) {
  const desde = css.indexOf(inicio);
  if (desde === -1) throw new Error(`No se encontró «${inicio}» en index.css`);
  const cuerpo = css.slice(desde + inicio.length);
  const fin = cuerpo.search(/\n\}/);
  return cuerpo.slice(0, fin);
}

/** React Native no lee `rgb(r g b / a)`: se pasa a `rgba(r, g, b, a)`. */
function normalizarColor(valor) {
  return valor.replace(
    /rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*([\d.]+)\s*\)/g,
    'rgba($1, $2, $3, $4)',
  );
}

const camel = (nombre) => nombre.replace(/-([a-z0-9])/g, (_, l) => l.toUpperCase());

function variables(texto, prefijo) {
  const salida = {};
  const patron = new RegExp(`--${prefijo}-([a-zA-Z0-9-]+):\\s*([^;]+);`, 'g');
  for (const [, nombre, valor] of texto.matchAll(patron)) {
    salida[camel(nombre)] = normalizarColor(valor.trim());
  }
  return salida;
}

const tema = bloque('@theme static {');
const oscuro = bloque('\n.dark {');

const coloresClaro = variables(tema, 'color');
const coloresOscuro = { ...coloresClaro, ...variables(oscuro, 'color') };

const sombrasClaro = variables(tema, 'shadow');
const sombrasOscuro = { ...sombrasClaro, ...variables(oscuro, 'shadow') };

const radios = Object.fromEntries(
  Object.entries(variables(tema, 'radius')).map(([nombre, valor]) => [
    nombre === 'DEFAULT' ? 'base' : nombre,
    valor.endsWith('rem') ? Number.parseFloat(valor) * 16 : Number.parseFloat(valor),
  ]),
);

/* Las claves que existen en claro tienen que existir en oscuro y al revés:
   un token que solo vive en un tema rompería el tipo `Colores`. */
const faltan = Object.keys(coloresOscuro).filter((clave) => !(clave in coloresClaro));
if (faltan.length > 0) {
  throw new Error(`Tokens solo definidos en oscuro: ${faltan.join(', ')}`);
}

const json = (valor) => JSON.stringify(valor, null, 2);

writeFileSync(
  resolve(aqui, '..', 'src', 'tema', 'tokens.generados.ts'),
  `/* Generado por scripts/sincronizar-diseno.mjs desde
   apps/portal-alumnos/src/index.css. No se edita a mano: cambia la paleta
   web y vuelve a correr \`npm run diseno\`. */

export const coloresClaro = ${json(coloresClaro)} as const;

export type Colores = { readonly [K in keyof typeof coloresClaro]: string };

export const coloresOscuro: Colores = ${json(coloresOscuro)};

export const sombrasClaro = ${json(sombrasClaro)} as const;

export type Sombras = { readonly [K in keyof typeof sombrasClaro]: string };

export const sombrasOscuro: Sombras = ${json(sombrasOscuro)};

export const radios = ${json(radios)} as const;
`,
);

/* ── Logotipo ───────────────────────────────────────────────────────── */

const svg = readFileSync(resolve(portal, 'public', 'kooaly-texto.svg'), 'utf8')
  .replace(/<defs>[\s\S]*?<\/defs>/, '')
  .replace(/\sstyle="[^"]*"/g, '')
  .replace(/fill="url\(#[^)]+\)"/g, 'fill="currentColor"')
  .replace(/\s+/g, ' ')
  .trim();

const caja = /viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/.exec(svg);
if (!caja) throw new Error('kooaly-texto.svg no trae viewBox');

writeFileSync(
  resolve(aqui, '..', 'src', 'componentes', 'marca', 'logo.generado.ts'),
  `/* Generado por scripts/sincronizar-diseno.mjs desde
   apps/portal-alumnos/public/kooaly-texto.svg. No se edita a mano. */

export const LOGO_TEXTO_XML = ${JSON.stringify(svg)};

/** Ancho entre alto, para dimensionar el logo con un solo número. */
export const LOGO_TEXTO_PROPORCION = ${Number(caja[1]) / Number(caja[2])};
`,
);

/* ── Marca «Kooaly Educación» ───────────────────────────────────────── */

/* La del sidebar expandido y la bienvenida de la web. El dibujo va en negro
   (`#000000`) y pasa a `currentColor`; la máscara que recorta las letras usa
   `#000`/`#fff` y se queda como está, porque recorta por luminancia. */
const marca = readFileSync(resolve(raiz, 'packages', 'api', 'assets', 'kooaly-educacion.svg'), 'utf8')
  .replace(/fill="#000000"/g, 'fill="currentColor"')
  /* La accesibilidad la pone quien la usa (`accessibilityLabel`): estos
     atributos de la web no son válidos como props de react-native-svg. */
  .replace(/\s(?:role|aria-label)="[^"]*"/g, '')
  .replace(/\s+/g, ' ')
  .trim();
const cajaMarca = /viewBox="[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)"/.exec(marca);
if (!cajaMarca) throw new Error('kooaly-educacion.svg no trae viewBox');
if (!marca.includes('currentColor')) throw new Error('kooaly-educacion.svg ya no dibuja en #000000: revisa el reemplazo');

writeFileSync(
  resolve(aqui, '..', 'src', 'componentes', 'marca', 'marcaEducacion.generado.ts'),
  `/* Generado por scripts/sincronizar-diseno.mjs desde
   packages/api/assets/kooaly-educacion.svg. No se edita a mano. */

export const MARCA_EDUCACION_XML = ${JSON.stringify(marca)};

/** Ancho entre alto, para dimensionar la marca con un solo número. */
export const MARCA_EDUCACION_PROPORCION = ${Number(cajaMarca[1]) / Number(cajaMarca[2])};
`,
);

/* ── Iconos propios de la navegación ────────────────────────────────── */

/* Se arman con `createLucideIcon`, que `lucide-react-native` también exporta
   con la misma forma de nodos: basta cambiar el paquete del import. Salen de
   alumnos y, los que solo tiene el portal de padres —Pagos—, de padres. */
const fuentesIconos = [
  ...readdirSync(resolve(portal, 'src', 'components', 'ui'))
    .filter((nombre) => /^Icono\w+\.ts$/.test(nombre))
    .map((nombre) => ({ app: 'portal-alumnos', nombre })),
  { app: 'portal-padres', nombre: 'IconoPagos.ts' },
];
const iconos = fuentesIconos.map(({ nombre }) => nombre);
const destinoIconos = resolve(aqui, '..', 'src', 'componentes', 'iconos');
mkdirSync(destinoIconos, { recursive: true });
for (const { app, nombre } of fuentesIconos) {
  const fuente = readFileSync(resolve(raiz, 'apps', app, 'src', 'components', 'ui', nombre), 'utf8');
  if (!fuente.includes("from 'lucide-react'")) {
    throw new Error(`${nombre} no se arma con lucide-react`);
  }
  writeFileSync(
    resolve(destinoIconos, nombre),
    `/* Generado por scripts/sincronizar-diseno.mjs desde
   apps/${app}/src/components/ui/${nombre}. No se edita a mano. */\n\n` +
      fuente.replace("from 'lucide-react'", "from 'lucide-react-native'"),
  );
}

console.log(
  `Diseño sincronizado: ${Object.keys(coloresClaro).length} colores, ` +
    `${Object.keys(sombrasClaro).length} sombras, logotipo y ${iconos.length} iconos.`,
);
