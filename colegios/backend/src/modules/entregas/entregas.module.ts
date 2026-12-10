import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ArchivosModule } from '../archivos/archivos.module';
import {
  Entrega,
  EntregaArchivo,
  EntregaIntento,
  EntregaIntentoArchivo,
  IntentoEvaluacion,
  Respuesta,
  RespuestaArchivo,
} from './infrastructure/entities/entrega.entity';
import { EntregasService } from './application/entregas.service';
import { GuardianArchivosEntrega } from './application/guardian-entregas';
import { EntregasController } from './interface/entregas.controller';

/**
 * Composición del módulo de entregas.
 *
 * `ArchivosModule` entra porque una entrega son, casi siempre, archivos: el
 * servicio comprueba que sean del alumno antes de enlazarlos y los resuelve al
 * devolver la entrega. El guardián responde por ellos cuando alguien pide
 * descargarlos, y lo descubre el registro de archivos sin que haya que
 * importarlo desde allí.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Entrega,
      EntregaArchivo,
      EntregaIntento,
      EntregaIntentoArchivo,
      IntentoEvaluacion,
      Respuesta,
      RespuestaArchivo,
    ]),
    ArchivosModule,
  ],
  controllers: [EntregasController],
  providers: [EntregasService, GuardianArchivosEntrega],
  exports: [EntregasService],
})
export class EntregasModule {}
