/**
 * Entorno mínimo para las pruebas.
 *
 * `ConfigModule.forRoot` valida el entorno al importarse —es lo que hace que
 * el proceso no arranque con una configuración incompleta—, así que cualquier
 * prueba que toque un módulo con configuración necesita estas variables.
 *
 * Los valores son deliberadamente falsos: las pruebas unitarias no abren
 * conexiones. Las de extremo a extremo, que sí las abren, los sobrescriben con
 * los de la base efímera.
 */
process.env.NODE_ENV ??= 'test';

process.env.DB_HOST ??= 'localhost';
process.env.DB_PORT ??= '5432';
process.env.DB_USER ??= 'pruebas';
process.env.DB_PASSWORD ??= 'pruebas';
process.env.DB_NAME ??= 'pruebas';

process.env.REDIS_HOST ??= 'localhost';
process.env.REDIS_PORT ??= '6379';

/* Largo de sobra: el esquema exige 32 caracteres, y una prueba que fallara por
   un secreto corto solo despistaría. */
process.env.JWT_SECRETO ??=
  'secreto-de-pruebas-suficientemente-largo-para-el-esquema';
