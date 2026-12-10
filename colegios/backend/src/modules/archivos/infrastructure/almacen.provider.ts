import { Logger, type Provider } from '@nestjs/common';
import { isAbsolute, resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { AppConfig } from '../../../shared/config/config.module';
import { ALMACEN_ARCHIVOS, type AlmacenArchivos } from '../domain/almacen';
import { AlmacenLocal } from './almacen-local';

/**
 * Quién implementa el almacén.
 *
 * Este archivo es el único del backend que sabe que existe más de una opción.
 * El resto —servicio, controlador, mensajería, entregas— depende del puerto y
 * nunca de un adaptador concreto, así que añadir S3 es escribir `AlmacenS3` y
 * un `case` aquí.
 *
 * La carpeta se crea al arrancar y no en la primera subida: si la ruta no es
 * escribible, vale más saberlo al levantar el proceso que a media mañana con
 * un profesor intentando adjuntar la separata.
 */
export const almacenProvider: Provider = {
  provide: ALMACEN_ARCHIVOS,
  inject: [AppConfig],
  useFactory: (config: AppConfig): AlmacenArchivos => {
    const log = new Logger('Almacen');
    const driver = config.get('ALMACEN_DRIVER');

    switch (driver) {
      case 'local': {
        const configurada = config.get('ARCHIVOS_RAIZ');
        const raiz = isAbsolute(configurada)
          ? configurada
          : resolve(process.cwd(), configurada);

        if (
          raiz
            .split(/[\\/]/)
            .some((parte) => /^(?:public|wwwroot|htdocs|static)$/i.test(parte))
        ) {
          throw new Error(
            'ARCHIVOS_RAIZ debe estar en un directorio privado, fuera de las carpetas públicas',
          );
        }
        mkdirSync(raiz, { recursive: true, mode: 0o700 });
        log.log(`Archivos en disco: ${raiz}`);

        return new AlmacenLocal(raiz);
      }

      case 's3':
        /* Provisional a propósito. Cuando exista el adaptador, este error se
           sustituye por `new AlmacenS3(...)` y nada más del backend se entera
           del cambio. Fallar al arrancar es mejor que arrancar escribiendo en
           un disco que quien configuró creía que era S3. */
        throw new Error(
          'ALMACEN_DRIVER=s3 todavía no tiene adaptador; usa "local" por ahora',
        );
    }
  },
};
