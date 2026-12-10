/**
 * Barrido del almacén de archivos.
 *
 *   npm run archivos:barrer            → informa de lo que sobra, sin tocar nada
 *   npm run archivos:barrer -- --borrar → lo retira
 *
 * Se corre a mano y no por temporizador a propósito: lo que hay dentro son
 * trabajos de alumnos y material de clase, y un borrado automático de eso es
 * de las cosas que conviene disparar mirando antes qué se va a llevar.
 */
import 'reflect-metadata';
import { readdir, stat } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';

import { AppModule } from '../../app.module';
import { AppConfig } from '../config/config.module';
import { BarridoHuerfanos } from '../../modules/archivos/application/barrido-huerfanos';
import { ALMACEN_ARCHIVOS } from '../../modules/archivos/domain/almacen';
import type { AlmacenArchivos } from '../../modules/archivos/domain/almacen';

/** Todas las claves del almacén de disco, relativas a su raíz. */
async function clavesEnDisco(raiz: string): Promise<string[]> {
  const encontradas: string[] = [];

  async function recorrer(carpeta: string): Promise<void> {
    let entradas: string[];
    try {
      entradas = await readdir(carpeta);
    } catch {
      /* La carpeta puede no existir todavía: sin subidas no hay almacén. */
      return;
    }

    for (const entrada of entradas) {
      const ruta = join(carpeta, entrada);
      const info = await stat(ruta);

      if (info.isDirectory()) {
        await recorrer(ruta);
        continue;
      }

      /* Los `.parcial` son subidas cortadas a mitad: sobran siempre. */
      encontradas.push(relative(raiz, ruta).replace(/\\/g, '/'));
    }
  }

  await recorrer(raiz);
  return encontradas;
}

async function principal(): Promise<void> {
  const borrar = process.argv.includes('--borrar');

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['warn', 'error'],
  });

  try {
    const config = app.get(AppConfig);
    const barrido = app.get(BarridoHuerfanos);
    const almacen = app.get<AlmacenArchivos>(ALMACEN_ARCHIVOS);

    console.log(`\nAlmacén: ${almacen.bucket}\n`);

    // ── Filas retiradas hace tiempo ─────────────────────────
    const retirados = await barrido.limpiarRetirados(!borrar);
    console.log(
      borrar
        ? `Retirados del almacén: ${retirados} archivo(s) borrados hace más de 30 días.`
        : `Por retirar: ${retirados} archivo(s) borrados hace más de 30 días.`,
    );

    // ── Contenido sin fila ──────────────────────────────────
    if (config.get('ALMACEN_DRIVER') !== 'local') {
      console.log(
        '\nEl recorrido del almacén solo aplica al disco local; con un\n' +
          'proveedor de objetos lo hace una regla de ciclo de vida del bucket.',
      );
      return;
    }

    const configurada = config.get('ARCHIVOS_RAIZ');
    const raiz = isAbsolute(configurada)
      ? configurada
      : resolve(process.cwd(), configurada);

    const enDisco = await clavesEnDisco(raiz);
    const sueltas = await barrido.clavesSinFila(enDisco);
    const parciales = enDisco.filter((c) => c.endsWith('.parcial'));
    const sobran = [...new Set([...sueltas, ...parciales])];

    console.log(`\nEn disco: ${enDisco.length} archivo(s)`);
    console.log(`Sin fila en la base: ${sobran.length}`);

    for (const clave of sobran.slice(0, 40)) console.log(`  · ${clave}`);
    if (sobran.length > 40) console.log(`  … y ${sobran.length - 40} más`);

    if (!borrar) {
      console.log('\n(informe; añade --borrar para retirarlos)');
      return;
    }

    for (const clave of sobran) await almacen.eliminar(clave);
    console.log(`\nRetirados ${sobran.length} archivo(s) sin fila.`);
  } finally {
    /* Cerrar el contexto suelta el pool de Postgres y las conexiones de Redis;
       sin esto el proceso se queda colgado. */
    await app.close();
  }
}

void principal().then(
  () => process.exit(0),
  (problema: unknown) => {
    console.error(problema instanceof Error ? problema.message : problema);
    process.exit(1);
  },
);
