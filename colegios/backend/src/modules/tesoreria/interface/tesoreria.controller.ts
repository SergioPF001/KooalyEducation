import { DatosInvalidos } from '../../../shared/common/errores/errores-dominio';
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
  Roles,
} from '../../../shared/autorizacion/decoradores';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  TesoreriaService,
  type AporteRecaudacion,
  type BecaAsignadaFila,
  type BecaDelCatalogo,
  type CargoAbierto,
  type ComprobanteEmitido,
  type EstadoCuenta,
  type FilaCobranza,
  type PagoDelPanel,
  type PagoRecibido,
} from '../application/tesoreria.service';
import { ReciboPdfService } from '../application/recibo-pdf.service';
import {
  AsignarBecaDto,
  EditarBecaDto,
  AsignarCargoDto,
  AsignarCargoMasivoDto,
  EditarCargoDto,
  CrearBecaDto,
  CrearConceptoDto,
  CrearMedioDto,
  EditarConceptoDto,
  LimiteDto,
  RegistrarPagoDto,
} from './dto/tesoreria.dto';

@ApiTags('Tesorería')
@Controller('tesoreria')
export class TesoreriaController {
  constructor(
    private readonly tesoreria: TesoreriaService,
    private readonly recibos: ReciboPdfService,
    private readonly alcance: AlcanceService,
  ) {}

  @Get('estado-cuenta/:matriculaId')
  @Permisos('pago:ver')
  @ApiOperation({ summary: 'Deuda y cargos de una matrícula' })
  async estadoCuenta(
    @ActorActual() actor: Actor,
    @Param('matriculaId', ParseUUIDPipe) matriculaId: string,
  ): Promise<EstadoCuenta> {
    await this.exigirMatriculaPropia(actor, matriculaId);
    return this.tesoreria.estadoDeCuenta(matriculaId);
  }

  @Get('medios')
  @Permisos('pago:ver')
  @ApiOperation({ summary: 'Medios con que se puede registrar un cobro' })
  medios(
    @ActorActual() actor: Actor,
  ): Promise<{ id: string; codigo: string; nombre: string }[]> {
    return this.tesoreria.mediosDePago(actor.institucionId);
  }

  @Post('medios')
  @Permisos('concepto:gestionar')
  @ApiOperation({ summary: 'Da de alta un medio de pago' })
  crearMedio(
    @ActorActual() actor: Actor,
    @Body() dto: CrearMedioDto,
  ): Promise<{ id: string }> {
    return this.tesoreria.crearMedio(
      dto.nombre,
      actor.usuarioId,
      actor.institucionId,
    );
  }

  @Delete('medios/:id')
  @Permisos('concepto:gestionar')
  @ApiOperation({ summary: 'Retira un medio de pago' })
  async eliminarMedio(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ eliminado: true }> {
    await this.tesoreria.eliminarMedio(
      id,
      actor.usuarioId,
      actor.institucionId,
    );
    return { eliminado: true };
  }

  @Get('conceptos')
  @Permisos('pago:ver')
  @ApiOperation({ summary: 'Conceptos cobrables vigentes' })
  conceptos(
    @ActorActual() actor: Actor,
  ): Promise<
    { id: string; nombre: string; periodicidad: string; montoBase: number }[]
  > {
    return this.tesoreria.conceptos(actor.institucionId);
  }

  @Post('cargos')
  @Permisos('concepto:gestionar')
  @ApiOperation({ summary: 'Carga un concepto a una matrícula' })
  async asignarCargo(
    @ActorActual() actor: Actor,
    @Body() dto: AsignarCargoDto,
  ): Promise<{ id: string }> {
    /* La matrícula tiene que ser de este colegio: el id llega del cliente. */
    await this.tesoreria.alumnoDeMatricula(
      dto.matriculaId,
      actor.institucionId,
    );
    return this.tesoreria.asignarCargo({
      ...dto,
      institucionId: actor.institucionId,
      actorId: actor.usuarioId,
    });
  }

  @Post('cargos/masivo')
  @Permisos('concepto:gestionar')
  @ApiOperation({
    summary: 'Carga un concepto a todos los alumnos matriculados del año',
  })
  asignarCargoMasivo(
    @ActorActual() actor: Actor,
    @Body() dto: AsignarCargoMasivoDto,
  ): Promise<{ asignados: number; omitidos: number }> {
    return this.tesoreria.asignarCargoMasivo({
      ...dto,
      institucionId: actor.institucionId,
      actorId: actor.usuarioId,
    });
  }

  @Patch('cargos/:id')
  @Permisos('concepto:gestionar')
  @ApiOperation({
    summary: 'Corrige el concepto, importe o vencimiento de un cargo abierto',
  })
  editarCargo(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarCargoDto,
  ): Promise<{ id: string }> {
    return this.tesoreria.editarCargo(
      id,
      actor.institucionId,
      dto,
      actor.usuarioId,
    );
  }

  @Post('conceptos')
  @Permisos('concepto:gestionar')
  @ApiOperation({ summary: 'Da de alta un concepto cobrable' })
  crearConcepto(
    @ActorActual() actor: Actor,
    @Body() dto: CrearConceptoDto,
  ): Promise<{ id: string }> {
    return this.tesoreria.crearConcepto(dto, actor.institucionId);
  }

  @Patch('conceptos/:id')
  @Permisos('concepto:gestionar')
  @ApiOperation({
    summary: 'Actualiza el monto vigente de un concepto cobrable',
  })
  editarConcepto(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarConceptoDto,
  ): Promise<{ id: string }> {
    return this.tesoreria.editarConcepto(id, dto, actor.institucionId);
  }

  @Get('cobranza')
  @Permisos('pago:ver')
  @Roles('admin', 'tesoreria', 'admin_pagos', 'admin_reportes')
  @ApiOperation({ summary: 'Estado de cobranza de todas las matrículas' })
  cobranza(@ActorActual() actor: Actor): Promise<FilaCobranza[]> {
    return this.tesoreria.cobranza(actor.institucionId);
  }

  // ── El panel de tesorería ─────────────────────────────────

  @Get('pagos/recientes')
  @Permisos('pago:ver')
  @Roles('admin', 'tesoreria', 'admin_pagos', 'admin_reportes')
  @ApiOperation({ summary: 'Últimos pagos recibidos, con qué saldaron' })
  pagosRecientes(
    @ActorActual() actor: Actor,
    @Query() dto: LimiteDto,
  ): Promise<PagoDelPanel[]> {
    return this.tesoreria.pagosRecientes(actor.institucionId, dto.limite);
  }

  /** Lo que está por vencer: cuotas emitidas que siguen sin cancelarse. */
  @Get('cargos/pendientes')
  @Permisos('pago:ver')
  @Roles('admin', 'tesoreria', 'admin_pagos', 'admin_reportes')
  @ApiOperation({ summary: 'Cargos emitidos que siguen pendientes' })
  pendientes(
    @ActorActual() actor: Actor,
    @Query() dto: LimiteDto,
  ): Promise<CargoAbierto[]> {
    return this.tesoreria.cargosAbiertos(
      actor.institucionId,
      ['pendiente', 'parcial'],
      dto.limite,
    );
  }

  @Get('cargos/vencidos')
  @Permisos('pago:ver')
  @Roles('admin', 'tesoreria', 'admin_pagos', 'admin_reportes')
  @ApiOperation({ summary: 'Cargos con el plazo cumplido' })
  vencidos(
    @ActorActual() actor: Actor,
    @Query() dto: LimiteDto,
  ): Promise<CargoAbierto[]> {
    return this.tesoreria.cargosAbiertos(
      actor.institucionId,
      ['vencido'],
      dto.limite,
    );
  }

  @Get('comprobantes')
  @Permisos('pago:ver')
  @Roles('admin', 'tesoreria', 'admin_pagos', 'admin_reportes')
  @ApiOperation({ summary: 'Comprobantes emitidos' })
  comprobantes(
    @ActorActual() actor: Actor,
    @Query() dto: LimiteDto,
  ): Promise<ComprobanteEmitido[]> {
    return this.tesoreria.comprobantesEmitidos(actor.institucionId, dto.limite);
  }

  @Get('comprobantes/:id/descargar')
  @Permisos('pago:ver')
  @ApiOperation({ summary: 'Descarga el PDF de una boleta o factura emitida' })
  async descargarComprobante(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() respuesta: Response,
  ): Promise<void> {
    const alumnoId = await this.tesoreria.alumnoDeComprobante(
      id,
      actor.institucionId,
    );
    await this.alcance.exigirAccesoAlumno(
      actor,
      alumnoId,
      ['pagos', 'reportes'],
      false,
    );
    const recibo = await this.recibos.crear(id, actor.institucionId);
    respuesta.setHeader('Content-Type', 'application/pdf');
    respuesta.setHeader('X-Content-Type-Options', 'nosniff');
    respuesta.setHeader('Cache-Control', 'private, no-store');
    respuesta.setHeader(
      'Content-Disposition',
      `attachment; filename="${recibo.nombre}"; filename*=UTF-8''${encodeURIComponent(recibo.nombre)}`,
    );
    respuesta.send(Buffer.from(recibo.contenido));
  }

  @Get('resumen/conceptos')
  @Permisos('pago:ver')
  @Roles('admin', 'tesoreria', 'admin_pagos', 'admin_reportes')
  @ApiOperation({ summary: 'Cuánto aporta cada concepto a la recaudación' })
  porConcepto(@ActorActual() actor: Actor): Promise<AporteRecaudacion[]> {
    return this.tesoreria.recaudacionPorConcepto(actor.institucionId);
  }

  @Get('resumen/medios')
  @Permisos('pago:ver')
  @Roles('admin', 'tesoreria', 'admin_pagos', 'admin_reportes')
  @ApiOperation({ summary: 'Cuánto entra por cada medio de pago' })
  porMedio(@ActorActual() actor: Actor): Promise<AporteRecaudacion[]> {
    return this.tesoreria.recaudacionPorMedio(actor.institucionId);
  }

  // ── Becas ─────────────────────────────────────────────────

  @Get('becas')
  @Permisos('pago:ver')
  @ApiOperation({ summary: 'Las becas que ofrece la institución' })
  becas(@ActorActual() actor: Actor): Promise<BecaDelCatalogo[]> {
    return this.tesoreria.becas(actor.institucionId);
  }

  @Post('becas')
  @Permisos('concepto:gestionar')
  @ApiOperation({ summary: 'Da de alta una beca del catálogo' })
  crearBeca(
    @ActorActual() actor: Actor,
    @Body() dto: CrearBecaDto,
  ): Promise<{ id: string }> {
    return this.tesoreria.crearBeca(dto, actor.institucionId);
  }

  @Get('becas/asignadas')
  @Permisos('pago:ver')
  @Roles('admin', 'tesoreria', 'admin_pagos', 'admin_reportes')
  @ApiOperation({ summary: 'Becas asignadas, con lo que llevan exonerado' })
  becasAsignadas(@ActorActual() actor: Actor): Promise<BecaAsignadaFila[]> {
    return this.tesoreria.becasAsignadas(actor.institucionId);
  }

  /**
   * Asignar una beca rehace los cargos de su vigencia que nadie pagó todavía:
   * sin eso, una beca dada a mitad de año no descontaría nada hasta el
   * siguiente, porque el cronograma se emite al matricular.
   */
  @Post('becas/asignadas')
  @Permisos('concepto:gestionar')
  @ApiOperation({ summary: 'Asigna una beca a una matrícula y la aplica' })
  asignarBeca(
    @Body() dto: AsignarBecaDto,
  ): Promise<{ id: string; cargosAjustados: number }> {
    return this.tesoreria.asignarBeca(dto);
  }

  /**
   * Editar rehace los cargos sin cobrar de la vigencia anterior y de la
   * nueva: lo que sale vuelve a su importe y lo que entra toma el descuento.
   */
  @Patch('becas/asignadas/:id')
  @Permisos('concepto:gestionar')
  @ApiOperation({ summary: 'Cambia la beca, la vigencia o la resolución' })
  editarBeca(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarBecaDto,
  ): Promise<{ cargosAjustados: number }> {
    return this.tesoreria.editarBeca(id, dto);
  }

  /**
   * Quita la beca desde hoy: las cuotas sin cobrar de hoy en adelante
   * vuelven a su importe completo y los meses pasados conservan lo exonerado.
   */
  @Post('becas/asignadas/:id/cerrar')
  @Permisos('concepto:gestionar')
  @ApiOperation({ summary: 'Quita una beca asignada desde hoy' })
  quitarBeca(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ eliminada: boolean; cargosAjustados: number }> {
    return this.tesoreria.quitarBeca(id);
  }

  @Get('historial/:matriculaId')
  @Permisos('pago:ver')
  @ApiOperation({ summary: 'Pagos ya recibidos de una matrícula' })
  async historial(
    @ActorActual() actor: Actor,
    @Param('matriculaId', ParseUUIDPipe) matriculaId: string,
  ): Promise<PagoRecibido[]> {
    await this.exigirMatriculaPropia(actor, matriculaId);
    return this.tesoreria.historialDe(matriculaId);
  }

  /** El id de matrícula nunca es una autorización: se resuelve su alumno y
   * se aplica el mismo alcance que en notas y asistencia. */
  private async exigirMatriculaPropia(
    actor: Actor,
    matriculaId: string,
  ): Promise<void> {
    const alumnoId = await this.tesoreria.alumnoDeMatricula(
      matriculaId,
      actor.institucionId,
    );
    await this.alcance.exigirAccesoAlumno(
      actor,
      alumnoId,
      ['pagos', 'reportes'],
      false,
    );
  }

  /**
   * Registrar un pago exige `Idempotency-Key`. Si la red falla tras cobrar
   * pero antes de responder, el reintento con la misma clave devuelve el pago
   * original en vez de cobrar otra vez.
   */
  @Post('pagos')
  @Permisos('pago:registrar')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Evita el cobro doble si el cliente reintenta',
  })
  @ApiOperation({
    summary: 'Registra un pago y lo aplica a los cargos abiertos',
  })
  async registrarPago(
    @ActorActual() actor: Actor,
    @Body() dto: RegistrarPagoDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<{
    id: string;
    monto: number;
    pagadoEn: string;
    /** La boleta recién emitida; todo cobro lleva una. */
    comprobante: {
      id: string;
      serie: string;
      numero: number;
      codigo: string;
    } | null;
  }> {
    const clave = idempotencyKey?.trim();
    if (!clave || clave.length > 100) {
      throw new DatosInvalidos('Falta una llave de idempotencia válida');
    }

    const { pago, comprobante } = await this.tesoreria.registrarPago({
      ...dto,
      registradoPor: actor.usuarioId,
      idempotencyKey: clave,
    });

    /* Se devuelve lo que caja necesita y no la entidad entera: el resumen
       cifrado de nada, pero tampoco las columnas de auditoría. */
    return {
      id: pago.id,
      monto: Number(pago.monto),
      pagadoEn: pago.pagadoEn.toISOString(),
      comprobante: comprobante
        ? {
            id: comprobante.id,
            serie: comprobante.serie,
            numero: comprobante.numero,
            codigo: `${comprobante.serie}-${String(comprobante.numero).padStart(6, '0')}`,
          }
        : null,
    };
  }

  @Post('pagos/:id/anular')
  @Permisos('pago:anular')
  @ApiOperation({ summary: 'Anula un pago y recalcula los cargos' })
  async anular(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ anulado: true }> {
    await this.tesoreria.anularPago(id);
    return { anulado: true };
  }
}
