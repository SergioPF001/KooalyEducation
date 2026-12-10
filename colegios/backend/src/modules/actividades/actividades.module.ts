import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InstitucionModule } from '../institucion/institucion.module';
import { ArchivosModule } from '../archivos/archivos.module';
import {
  Actividad,
  ActividadCriterio,
  Evaluacion,
  Opcion,
  Pregunta,
  PreguntaArchivo,
} from './infrastructure/entities/actividad.entity';
import { ActividadesService } from './application/actividades.service';
import {
  GuardianMaterialActividad,
  GuardianMaterialPregunta,
} from './application/guardian-actividades';
import { ActividadesController } from './interface/actividades.controller';

/**
 * Composición del módulo de actividades.
 *
 * Lo que el docente encarga: tareas, evaluaciones y su ventana de entrega. No
 * incluye lo que el alumno manda —eso es `entregas`— ni la nota —`calificacion`—:
 * son tres hechos distintos y cada uno tiene su propio ciclo de vida.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Actividad,
      ActividadCriterio,
      Evaluacion,
      Pregunta,
      PreguntaArchivo,
      Opcion,
    ]),
    InstitucionModule,
    ArchivosModule,
  ],
  controllers: [ActividadesController],
  providers: [
    ActividadesService,
    GuardianMaterialActividad,
    GuardianMaterialPregunta,
  ],
  exports: [ActividadesService],
})
export class ActividadesModule {}
