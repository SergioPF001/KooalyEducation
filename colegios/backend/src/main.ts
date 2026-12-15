import 'reflect-metadata';
import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';

import { AppModule } from './app.module';
import { AppConfig } from './shared/config/config.module';
import { RedisIoAdapter } from './shared/tiempo-real/redis-io.adapter';
import { middlewareContexto } from './shared/common/middleware/middleware-contexto';
import {
  errorDeEntrada,
  proteccionOrigen,
  validarEntradaHttp,
} from './shared/seguridad/seguridad-http';

async function arrancar(): Promise<void> {
  const log = new Logger('Arranque');
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });
  const config = app.get(AppConfig);

  /* En la red todos entran por proxy.js, en esta misma máquina: sin esto el
     backend veía a cada computadora como 127.0.0.1 y el límite por IP se
     repartía entre todo el colegio. Solo se cree la cabecera X-Forwarded-For
     cuando la manda un proxy local, así nadie de afuera puede inventarse otra
     IP para esquivar el límite. */
  (
    app.getHttpAdapter().getInstance() as {
      set: (k: string, v: unknown) => void;
    }
  ).set('trust proxy', 'loopback');

  /* Lo primero de todo: el identificador de petición tiene que existir antes
     que los guardas, o los 401 y los 404 salen sin nada con que rastrearlos. */
  app.use(middlewareContexto);

  app.use(
    helmet({
      // No fuerza HTTPS en la instalación local; obligatorio en producción.
      strictTransportSecurity: config.esProduccion
        ? { maxAge: 31_536_000, includeSubDomains: true }
        : false,
      contentSecurityPolicy: {
        directives: {
          'upgrade-insecure-requests': config.esProduccion ? [] : null,
        },
      },
    }),
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(proteccionOrigen(config.origenesCors));
  app.use(json({ limit: '1mb', strict: true }));
  // IPN de pagos usa formularios firmados; sin objetos anidados ni parámetros ilimitados.
  app.use(urlencoded({ extended: false, limit: '1mb', parameterLimit: 100 }));
  app.use(errorDeEntrada);
  app.use(validarEntradaHttp);
  app.use(
    (
      _req: unknown,
      res: { setHeader: (name: string, value: string) => void },
      next: () => void,
    ) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
  );

  /* El token de refresco viaja en cookie HttpOnly, así que el navegador tiene
     que poder mandarla: sin `credentials` el origen cruzado la descarta. */
  app.enableCors({
    origin: config.origenesCors,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    /* `Idempotency-Key` la manda el registro de pagos (`POST /tesoreria/pagos`)
       para que un reintento no cobre dos veces. Sin ella en esta lista el
       navegador cortaba la petición en el preflight y el portal lo mostraba
       como «problemas de conexión». */
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Request-Id',
      'Range',
      'If-Range',
      'Idempotency-Key',
    ],
    maxAge: 600,
    /* `Content-Range` es el que dice el tamaño total en una descarga por
       tramos; sin exponerlo, el visor de PDF no sabría cuánto mide el
       documento que está armando. */
    exposedHeaders: [
      'x-request-id',
      'Content-Range',
      'Accept-Ranges',
      /* El cliente lo lee para saber cuánto esperar tras un 429; sin
         exponerlo, en otro origen siempre leía nulo y esperaba 2 s fijos. */
      'Retry-After',
    ],
  });

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.useGlobalPipes(
    new ValidationPipe({
      /* Lo que no está en el DTO no entra: sin esto, un cliente puede colar
         campos que algún día alguien lea sin darse cuenta. */
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      validationError: { target: false, value: false },
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  /* Sin esto, un aviso emitido en una instancia no llega a los sockets
     conectados en las otras. Con varias instancias es obligatorio. */
  const adaptador = new RedisIoAdapter(app, config);
  await adaptador.conectar();
  app.useWebSocketAdapter(adaptador);

  if (!config.esProduccion) {
    const documento = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('API de Kooaly')
        .setDescription(
          'Backend de los portales de alumnos, profesores, padres y administración',
        )
        .setVersion('1.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('api/docs', app, documento);
    log.log('Documentación en /api/docs');
  }

  /* Deja terminar lo que está en vuelo antes de cerrar: sin esto, un despliegue
     corta peticiones a medias y deja transacciones abiertas. */
  app.enableShutdownHooks();

  /* En producción, solo en el propio servidor: el único que le habla es nginx.
     El puerto no existe para nadie de afuera, aunque el firewall falle. */
  const puerto = config.get('PORT');
  const interfaz =
    config.get('API_HOST') ?? (config.esProduccion ? '127.0.0.1' : undefined);
  await (interfaz ? app.listen(puerto, interfaz) : app.listen(puerto));
  log.log(
    `Escuchando en ${interfaz ?? 'todas las interfaces'}:${puerto} · entorno ${config.get('NODE_ENV')}`,
  );
}

void arrancar();
