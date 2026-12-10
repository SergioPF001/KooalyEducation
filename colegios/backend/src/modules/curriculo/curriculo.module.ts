import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Area,
  Competencia,
  Criterio,
  Curso,
} from './infrastructure/entities/curriculo.entity';
import { CurriculoService } from './application/curriculo.service';
import { CurriculoController } from './interface/curriculo.controller';

/**
 * Composición del módulo de currículo.
 *
 * El catálogo: áreas, cursos, competencias y criterios. Es lo más estable del
 * sistema —cambia una vez al año— y por eso es también lo más cacheado.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Area, Curso, Competencia, Criterio])],
  controllers: [CurriculoController],
  providers: [CurriculoService],
  exports: [CurriculoService],
})
export class CurriculoModule {}
