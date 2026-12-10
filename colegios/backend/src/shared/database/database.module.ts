import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'node:path';
import { AppConfig, ConfiguracionModule } from '../config/config.module';
import { BASE_DE_DATOS } from './base-de-datos';
import { opcionesDataSource } from './opciones-conexion';
import { BaseDeDatosPostgres } from './postgres.adaptador';
import { UnidadDeTrabajo } from './unidad-de-trabajo';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfiguracionModule],
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        ...opcionesDataSource(
          {
            DB_HOST: config.get('DB_HOST'),
            DB_PORT: config.get('DB_PORT'),
            DB_USER: config.get('DB_USER'),
            DB_PASSWORD: config.get('DB_PASSWORD'),
            DB_NAME: config.get('DB_NAME'),
            DB_POOL_SIZE: config.get('DB_POOL_SIZE'),
            DB_SSL: config.get('DB_SSL'),
            DB_LOGGING: config.get('DB_LOGGING'),
          },
          join(__dirname, '..', '..'),
        ),
        /* Las migraciones se aplican con la CLI, en un paso propio del
           despliegue. Si las corriera la aplicación, cuatro instancias
           arrancando a la vez competirían por aplicar la misma. */
        migrationsRun: false,
        autoLoadEntities: true,
      }),
    }),
  ],
  providers: [
    UnidadDeTrabajo,
    /* La ficha `BASE_DE_DATOS` se resuelve aquí, y solo aquí, con el
       adaptador de Postgres. Los servicios piden la ficha; cambiar de motor
       —o añadir una réplica de solo lectura para los informes— es cambiar
       esta línea. */
    { provide: BASE_DE_DATOS, useClass: BaseDeDatosPostgres },
  ],
  exports: [UnidadDeTrabajo, BASE_DE_DATOS, TypeOrmModule],
})
export class DatabaseModule {}
