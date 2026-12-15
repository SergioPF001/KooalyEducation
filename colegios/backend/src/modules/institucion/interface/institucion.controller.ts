import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
  Personal,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import { AnioLectivo } from '../infrastructure/entities/anio-lectivo.entity';
import { Periodo } from '../infrastructure/entities/periodo.entity';
import { Grado, Nivel } from '../infrastructure/entities/catalogo.entity';
import { CalendarioService } from '../application/calendario.service';
import {
  ConfiguracionInstitucionalService,
  type DatosInstitucionales,
} from '../application/configuracion.service';
import {
  PeriodosService,
  type CalendarioConfigurable,
} from '../application/periodos.service';
import {
  FacturacionService,
  type ResumenFacturacion,
} from '../application/facturacion.service';
import { ComprobantePlanPdfService } from '../application/comprobante-plan-pdf.service';
import {
  EditarInstitucionDto,
  GuardarPeriodosDto,
} from './dto/institucion.dto';

@ApiTags('Institución')
@Controller('institucion')
export class InstitucionController {
  constructor(
    private readonly calendario: CalendarioService,
    private readonly configuracion: ConfiguracionInstitucionalService,
    private readonly periodos: PeriodosService,
    private readonly facturacion: FacturacionService,
    private readonly comprobantesPlan: ComprobantePlanPdfService,
  ) {}

  /** Lo que el colegio le pagó a Kooaly por su plan, con sus comprobantes. */
  @Get('facturacion')
  @Permisos('institucion:configurar')
  @ApiOperation({ summary: 'Pagos del plan y sus comprobantes' })
  resumenFacturacion(@ActorActual() actor: Actor): Promise<ResumenFacturacion> {
    return this.facturacion.resumen(actor.institucionId);
  }

  @Get('facturacion/:id/pdf')
  @Permisos('institucion:configurar')
  @ApiOperation({
    summary: 'Descarga el comprobante en PDF de un pago del plan',
  })
  async descargarComprobantePlan(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() respuesta: Response,
  ): Promise<void> {
    const pdf = await this.comprobantesPlan.crear(id, actor.institucionId);
    respuesta.setHeader('Content-Type', 'application/pdf');
    respuesta.setHeader('X-Content-Type-Options', 'nosniff');
    respuesta.setHeader('Cache-Control', 'private, no-store');
    respuesta.setHeader(
      'Content-Disposition',
      `attachment; filename="${pdf.nombre}"; filename*=UTF-8''${encodeURIComponent(pdf.nombre)}`,
    );
    respuesta.send(Buffer.from(pdf.contenido));
  }

  /** El tipo de periodo del año en curso y sus periodos, con lo que cuelga de cada uno. */
  @Get('periodos')
  @Permisos('institucion:configurar')
  @ApiOperation({ summary: 'Periodos del año en curso, para configurarlos' })
  configuracionPeriodos(
    @ActorActual() actor: Actor,
  ): Promise<CalendarioConfigurable> {
    return this.periodos.configuracion(actor.institucionId);
  }

  @Put('periodos')
  @Permisos('institucion:configurar')
  @ApiOperation({
    summary: 'Fija el tipo de periodo, cuántos hay y las fechas de cada uno',
  })
  guardarPeriodos(
    @ActorActual() actor: Actor,
    @Body() dto: GuardarPeriodosDto,
  ): Promise<CalendarioConfigurable> {
    return this.periodos.guardar(actor, dto);
  }

  /** Nombre, logo y plantilla de libreta: la identidad del colegio. */
  @Get()
  @ApiOperation({ summary: 'Datos institucionales del colegio' })
  datos(@ActorActual() actor: Actor): Promise<DatosInstitucionales> {
    return this.configuracion.datos(actor.institucionId);
  }

  @Patch()
  @Permisos('institucion:configurar')
  @ApiOperation({
    summary: 'Cambia el nombre, el logo o la plantilla de libreta',
  })
  editar(
    @ActorActual() actor: Actor,
    @Body() dto: EditarInstitucionDto,
  ): Promise<DatosInstitucionales> {
    return this.configuracion.editar(actor, dto);
  }

  /** El año en curso y sus bimestres: lo pide cada portal al arrancar. */
  @Get('anio-activo')
  @ApiOperation({ summary: 'Año lectivo en curso con sus periodos' })
  async anioActivo(
    @ActorActual() actor: Actor,
  ): Promise<{ anio: AnioLectivo; periodos: Periodo[] }> {
    const anio = await this.calendario.anioActivo(actor.institucionId);
    return { anio, periodos: await this.calendario.periodosDe(anio.id) };
  }

  @Get('anios')
  @Personal()
  @ApiOperation({ summary: 'Ciclos (años lectivos) de la institución' })
  anios(
    @ActorActual() actor: Actor,
  ): Promise<{ id: string; anio: number; estado: string }[]> {
    return this.calendario.aniosDe(actor.institucionId);
  }

  @Get('catalogo/niveles')
  @Personal()
  @ApiOperation({ summary: 'Niveles con sus grados' })
  catalogoNiveles(): Promise<(Nivel & { grados: Grado[] })[]> {
    return this.calendario.catalogoNiveles();
  }

  @Post('periodos/:id/cerrar')
  @Permisos('periodo:cerrar')
  @ApiOperation({ summary: 'Cierra el periodo y congela sus notas' })
  cerrarPeriodo(@Param('id', ParseUUIDPipe) id: string): Promise<Periodo> {
    return this.calendario.cerrarPeriodo(id);
  }
}
