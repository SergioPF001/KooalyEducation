import { Global, Injectable, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { validarEnv, type Env } from './env.schema';

/**
 * Acceso tipado al entorno.
 *
 * Envuelve a `ConfigService` para que el resto del código no tenga que pasar
 * genéricos ni comprobar nulos: si el proceso arrancó, la clave existe y tiene
 * el tipo que dice el esquema.
 */
@Injectable()
export class AppConfig {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get<K extends keyof Env>(clave: K): Env[K] {
    return this.config.get(clave, { infer: true });
  }

  get esProduccion(): boolean {
    return this.get('NODE_ENV') === 'production';
  }

  get esPrueba(): boolean {
    return this.get('NODE_ENV') === 'test';
  }

  /** Orígenes permitidos, ya partidos y sin espacios sueltos. */
  get origenesCors(): string[] {
    return this.get('CORS_ORIGINS')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
  }
}

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validarEnv,
      envFilePath: ['.env.local', '.env'],
    }),
  ],
  providers: [AppConfig],
  exports: [AppConfig],
})
export class ConfiguracionModule {}
