import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Calificacion,
  CalificacionCriterio,
  NotaPeriodo,
} from './infrastructure/entities/calificacion.entity';
import { CalificacionService } from './application/calificacion.service';
import { ConsolidadoManejador } from './application/consolidado.manejador';
import { CalificacionController } from './interface/calificacion.controller';

/**
 * Composición del módulo de calificación.
 *
 * La nota de una entrega y el consolidado por periodo. `ConsolidadoManejador`
 * recalcula la nota del bimestre cuando se califica algo: basta declararlo,
 * porque el despachador descubre solo los marcados con `@ManejaEventos()`.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Calificacion, CalificacionCriterio, NotaPeriodo]),
  ],
  controllers: [CalificacionController],
  providers: [
    CalificacionService,
    /* Basta declararlo: el despachador descubre solo los marcados con
       `@ManejaEventos()`, así la plataforma no conoce a este módulo. */
    ConsolidadoManejador,
  ],
  exports: [CalificacionService],
})
export class CalificacionModule {}
