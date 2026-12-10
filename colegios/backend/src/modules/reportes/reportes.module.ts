import { Module } from '@nestjs/common';

import {
  ReportesService,
  RefrescoTableroManejador,
} from './application/reportes.service';
import { ReportesController } from './interface/reportes.controller';

/**
 * Composición del módulo de reportes.
 *
 * Sin `TypeOrmModule.forFeature`: los tableros leen vistas materializadas con
 * SQL directo, no entidades. `RefrescoTableroManejador` basta con declararlo:
 * el despachador descubre solo los marcados con `@ManejaEventos()`.
 */
@Module({
  controllers: [ReportesController],
  providers: [ReportesService, RefrescoTableroManejador],
  exports: [ReportesService],
})
export class ReportesModule {}
