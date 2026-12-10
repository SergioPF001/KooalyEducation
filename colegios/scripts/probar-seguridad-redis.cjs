// Prueba los scripts Lua reales con un namespace aleatorio y limpia solo sus claves.
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');
const { parse } = require('dotenv');
const raiz = resolve(__dirname, '..');
const config = parse(readFileSync(resolve(raiz, 'backend/.env')));
const url = new URL(`redis://${config.REDIS_HOST || 'localhost'}:${config.REDIS_PORT || 6379}/${config.REDIS_DB || 0}`);
if (config.REDIS_PASSWORD) url.password = config.REDIS_PASSWORD;
const resultado = spawnSync(process.execPath, [require.resolve('jest/bin/jest'), '--runInBand', '--runTestsByPath', 'src/modules/iam/application/seguridad-redis.integration.spec.ts'], {
  cwd: resolve(raiz, 'backend'), stdio: 'inherit',
  env: { ...process.env, SEGURIDAD_REDIS_PRUEBAS_URL: url.toString() },
});
process.exitCode = resultado.status ?? 1;
