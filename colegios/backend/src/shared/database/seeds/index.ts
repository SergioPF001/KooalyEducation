import 'reflect-metadata';
import dataSource from '../data-source';
import { sembrarCatalogos } from './catalogos.seed';
import { sembrarArranque } from './arranque.seed';

/**
 * Punto de entrada de las semillas: `npm run semillas`.
 *
 * Todas son idempotentes, así que volver a correrlo tras añadir un permiso
 * nuevo es seguro y es justo la forma prevista de propagarlo.
 */
async function main(): Promise<void> {
  await dataSource.initialize();

  try {
    console.log('Sembrando catálogos…');
    await sembrarCatalogos(dataSource);
    console.log('Listo: niveles, grados, roles y permisos.');

    /* Configurables por entorno para que el despliegue real no herede la
       cuenta de ejemplo del repositorio. */
    const email = process.env.ADMIN_EMAIL ?? 'admin@kooaly.edu.pe';
    const contrasena = process.env.ADMIN_CONTRASENA ?? 'Kooaly.2026';

    const { creada } = await sembrarArranque(dataSource, { email, contrasena });
    console.log(
      creada
        ? `Cuenta de administración creada: ${email} · contraseña ${contrasena}`
        : `La cuenta ${email} ya existía; no se tocó su contraseña.`,
    );
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error('Fallaron las semillas:', error);
  process.exit(1);
});
