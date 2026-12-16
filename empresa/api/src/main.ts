import 'reflect-metadata';
import {
  BadRequestException,
  Logger,
  ValidationPipe,
  VersioningType,
  type ValidationError,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { crearPoolDueno } from './bd/bd.service';
import { migrar, prepararRolApi } from './bd/migraciones';
import { leerConfig } from './config';

/**
 * Los errores de validación, listos para mostrarse: sin la ruta del campo
 * delante («datos.ruc.…») y en castellano. Los mensajes propios de los DTO ya
 * vienen redactados; los genéricos de class-validator (en inglés) se cambian
 * por uno que nombra el campo.
 */
function mensajesLegibles(errores: ValidationError[], ruta: string[] = []): string[] {
  return errores.flatMap((e) => {
    const aqui = [...ruta, e.property];
    const propios = Object.entries(e.constraints ?? {}).map(([regla, texto]) => {
      if (regla === 'whitelistValidation') return `El campo «${aqui.join('.')}» no está permitido`;
      return /\b(must|should)\b/.test(texto)
        ? `Revisa el campo «${aqui.filter((p) => !/^\d+$/.test(p)).at(-1)}»`
        : texto;
    });
    return [...propios, ...mensajesLegibles(e.children ?? [], aqui)];
  });
}

const SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** Izipay llama a la IPN desde sus servidores: no trae Origin y la firma la protege. */
const SIN_ORIGEN = '/api/v1/pagos/izipay/ipn';

async function arrancar() {
  const config = leerConfig();
  const log = new Logger('Arranque');
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // El dueño de las tablas solo se usa aquí; la API atiende con un rol sin privilegios.
  const dueno = crearPoolDueno(config);
  try {
    await migrar(dueno, (m) => log.log(m));
    await prepararRolApi(dueno, config, (m) => log.warn(m));
  } finally {
    await dueno.end();
  }

  /* La IP real llega en X-Forwarded-For, que escribe nginx. Solo se le cree a
     quien habla desde este servidor; en un contenedor, nginx aparece con la
     dirección privada de la red de Docker. */
  (app.getHttpAdapter().getInstance() as { set: (k: string, v: unknown) => void }).set(
    'trust proxy',
    config.EN_CONTENEDOR ? ['loopback', 'uniquelocal'] : 'loopback',
  );

  app.use(helmet({ strictTransportSecurity: config.esProduccion ? undefined : false }));
  app.use(cookieParser());

  /* La sesión viaja en una cookie SameSite=Lax; además, todo lo que cambia
     datos tiene que venir de un origen permitido. Es la defensa contra CSRF. */
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (SEGUROS.has(req.method) || req.path === SIN_ORIGEN) return next();
    const origen = req.headers.origin;
    if (!origen || !config.origenes.includes(origen.replace(/\/$/, ''))) {
      res.status(403).json({ statusCode: 403, message: 'Origen no permitido' });
      return;
    }
    next();
  });
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.enableCors({ origin: config.origenes, credentials: true });
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      validationError: { target: false, value: false },
      exceptionFactory: (errores) => new BadRequestException([...new Set(mensajesLegibles(errores))]),
    }),
  );
  app.enableShutdownHooks();

  // En producción solo le habla nginx, desde este mismo servidor: el puerto no existe hacia afuera.
  const interfaz =
    config.API_HOST ?? (config.esProduccion && !config.EN_CONTENEDOR ? '127.0.0.1' : undefined);
  await (interfaz ? app.listen(config.PUERTO, interfaz) : app.listen(config.PUERTO));
  log.log(`empresa-api en http://localhost:${config.PUERTO}/api/v1 (pagos: ${config.PAGOS_MODO})`);
}

void arrancar();
