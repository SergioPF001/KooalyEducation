import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  ReportesService,
  type PuntoRecaudacion,
  type TableroAdmin,
} from '../application/reportes.service';

@ApiTags('Reportes')
@Controller('reportes')
export class ReportesController {
  constructor(private readonly reportes: ReportesService) {}

  @Get('recaudacion')
  @Permisos('reporte:ver')
  @ApiOperation({ summary: 'Recaudación mes a mes del año lectivo' })
  recaudacion(@ActorActual() actor: Actor): Promise<PuntoRecaudacion[]> {
    return this.reportes.serieRecaudacion(actor.institucionId);
  }

  @Get('tablero')
  @Permisos('reporte:ver')
  @ApiOperation({ summary: 'Indicadores del tablero de administración' })
  tablero(@ActorActual() actor: Actor): Promise<TableroAdmin> {
    return this.reportes.tablero(actor.institucionId);
  }
}
