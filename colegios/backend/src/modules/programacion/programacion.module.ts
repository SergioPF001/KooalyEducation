import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Asignacion,
  BloqueHorario,
  Sesion,
} from './infrastructure/entities/programacion.entity';
import { ProgramacionService } from './application/programacion.service';
import { ProgramacionController } from './interface/programacion.controller';

/**
 * Composición del módulo de programación.
 *
 * Asignaciones —qué docente dicta qué curso en qué aula— y el horario que sale
 * de ellas. El horario es la fuente de la que los portales derivan «mis
 * cursos», así que aquí viven las dos caras: el bloque y la asignación.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Asignacion, BloqueHorario, Sesion])],
  controllers: [ProgramacionController],
  providers: [ProgramacionService],
  exports: [ProgramacionService],
})
export class ProgramacionModule {}
