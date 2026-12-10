import { Module } from '@nestjs/common';
import { ResenasService } from './application/resenas.service';
import { ResenasController } from './interface/resenas.controller';

/**
 * Reseñas de los alumnos a sus docentes: la encuesta de fin de año y el
 * panel de satisfacción de administración.
 */
@Module({
  controllers: [ResenasController],
  providers: [ResenasService],
})
export class ResenasModule {}
