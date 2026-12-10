import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InstitucionModule } from '../institucion/institucion.module';
import { Aula, Matricula } from './infrastructure/entities/matricula.entity';
import { MatriculaService } from './application/matricula.service';
import { MatriculaController } from './interface/matricula.controller';

/**
 * Composición del módulo de matrícula.
 *
 * Aulas y matrículas: quién está en qué sección este año. La ocupación se
 * calcula aquí y no en administración porque el cupo es una regla de la
 * matrícula, no de la pantalla que la muestra.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Aula, Matricula]), InstitucionModule],
  controllers: [MatriculaController],
  providers: [MatriculaService],
  exports: [MatriculaService],
})
export class MatriculaModule {}
