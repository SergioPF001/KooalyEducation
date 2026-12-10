// @ts-check
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

/**
 * La app vive dentro del monorepo pero fuera de sus workspaces.
 *
 * Los portales web usan otra versión de React (la que pide Vite) y npm la
 * deja en el `node_modules` de la raíz. Si Metro tomara algo de ahí, la app
 * cargaría dos Reacts a la vez y fallaría con «Invalid hook call». Por eso se
 * bloquea esa carpeta: lo que la app no tenga instalado debe fallar al
 * empaquetar, no colarse desde la web.
 *
 * Los tipos compartidos (`@contrato`) no pasan por aquí: se importan con
 * `import type` y Babel los borra antes de que Metro los vea.
 */
const config = getDefaultConfig(__dirname);

// colegios/mobile → la raíz del monorepo está dos niveles arriba.
const raizDelMonorepo = path.resolve(__dirname, '..', '..');
const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

config.resolver.blockList = [
  ...(Array.isArray(config.resolver.blockList)
    ? config.resolver.blockList
    : [config.resolver.blockList]),
  new RegExp(`^${escapar(path.join(raizDelMonorepo, 'node_modules'))}[\\\\/].*`),
];

module.exports = config;
