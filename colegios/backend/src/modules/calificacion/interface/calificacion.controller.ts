import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import type { Actor } from '../../../shared/autorizacion/actor';
import type { Request } from 'express';
import { Calificacion } from '../infrastructure/entities/calificacion.entity';
import {
  CalificacionService,
  type DetalleCurso,
  type MatrizSeccion,
  type NotaDeActividad,
} from '../application/calificacion.service';
import {
  BorrarNotaManualDto,
  CalificarDto,
  CalificarGrupoDto,
  NotaManualDto,
  TareasEnPromedioDto,
  VerificarConfirmacionNotasDto,
} from './dto/calificacion.dto';

@ApiTags('Calificación')
@Controller('calificacion')
export class CalificacionController {
  constructor(
    private readonly calificacion: CalificacionService,
    private readonly alcance: AlcanceService,
  ) {}

  @Post()
  @Permisos('nota:calificar')
  @ApiOperation({
    summary:
      'Califica una entrega o registra una nota administrativa y dispara el recálculo',
  })
  calificar(
    @ActorActual() actor: Actor,
    @Body() dto: CalificarDto,
  ): Promise<Calificacion> {
    return this.calificacion.calificar(dto, actor);
  }

  @Post('grupo')
  @Permisos('nota:calificar')
  @ApiOperation({ summary: 'Califica a todos los integrantes de una entrega grupal' })
  calificarGrupo(@ActorActual() actor: Actor, @Body() dto: CalificarGrupoDto): Promise<void> {
    return this.calificacion.calificarGrupo(dto, actor);
  }

  @Post('nota-manual')
  @Permisos('nota:calificar')
  notaManual(
    @ActorActual() actor: Actor,
    @Body() dto: NotaManualDto,
  ): Promise<void> {
    return this.calificacion.registrarNotaManual(dto, actor);
  }

  @Post('confirmacion-otp')
  @HttpCode(202)
  @Permisos('nota:calificar')
  solicitarConfirmacionNotas(
    @ActorActual() actor: Actor,
    @Req() peticion: Request,
  ): Promise<void> {
    return this.calificacion.solicitarConfirmacionNotas(
      actor,
      peticion.ip ?? null,
    );
  }

  @Post('confirmacion-otp/verificar')
  @Permisos('nota:calificar')
  verificarConfirmacionNotas(
    @ActorActual() actor: Actor,
    @Body() dto: VerificarConfirmacionNotasDto,
  ): Promise<{ autorizacion: string }> {
    return this.calificacion.verificarConfirmacionNotas(
      actor,
      dto.codigo,
      dto.asignacionId,
      dto.periodoId,
    );
  }

  /**
   * Si las tareas calificadas cuentan para el promedio del curso en esa
   * sección. Lo decide su docente —o administración—, y el promedio de toda
   * la sección se rehace después, por evento.
   */
  @Put('tareas-en-promedio')
  @Permisos('nota:calificar')
  @ApiOperation({
    summary: 'Que las tareas calificadas cuenten o no para el promedio',
  })
  async tareasEnPromedio(
    @ActorActual() actor: Actor,
    @Body() dto: TareasEnPromedioDto,
  ): Promise<{ incluidas: boolean }> {
    await this.alcance.exigirGestionAsignacion(actor, dto.asignacionId);
    return this.calificacion.cambiarTareasEnPromedio(
      dto.asignacionId,
      dto.incluir,
    );
  }

  @Post('nota-manual/borrar')
  @Permisos('nota:calificar')
  borrarNotaManual(
    @ActorActual() actor: Actor,
    @Body() dto: BorrarNotaManualDto,
  ): Promise<void> {
    return this.calificacion.borrarNotaManual(dto, actor);
  }

  /**
   * La libreta de un alumno. Comprueba el alcance: el rol «apoderado» abre el
   * endpoint, pero solo sobre sus propios pupilos.
   */
  @Get('libreta/:alumnoId')
  @Permisos('nota:ver')
  @ApiOperation({ summary: 'Consolidado de un alumno en un periodo' })
  async libreta(
    @ActorActual() actor: Actor,
    @Param('alumnoId', ParseUUIDPipe) alumnoId: string,
    @Query('periodoId', ParseUUIDPipe) periodoId: string,
  ): Promise<{ cursoNombre: string; nota: number; logro: string }[]> {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, [
      'aulas',
      'cursos',
      'notas',
    ]);
    return this.calificacion.libretaDe(alumnoId, periodoId);
  }

  /**
   * La libreta con su desglose por competencias y criterios.
   *
   * Endpoint aparte y no un parámetro de `libreta` porque quien pinta una
   * tarjeta de resumen no debe pagar el coste de una consulta que baja hasta
   * el criterio.
   */
  @Get('matriz/:asignacionId')
  @Permisos('nota:ver')
  @ApiOperation({ summary: 'Matriz alumnos × criterios de una sección' })
  async matriz(
    @ActorActual() actor: Actor,
    @Param('asignacionId', ParseUUIDPipe) asignacionId: string,
    @Query('periodoId', ParseUUIDPipe) periodoId: string,
  ): Promise<MatrizSeccion> {
    await this.alcance.exigirGestionAsignacion(actor, asignacionId);
    return this.calificacion.matrizDe(asignacionId, periodoId);
  }

  @Get('actividades/:alumnoId')
  @Permisos('nota:ver')
  @ApiOperation({ summary: 'Lo que lleva un alumno en cada actividad' })
  async porActividad(
    @ActorActual() actor: Actor,
    @Param('alumnoId', ParseUUIDPipe) alumnoId: string,
    @Query('asignacionId', ParseUUIDPipe) asignacionId: string,
  ): Promise<NotaDeActividad[]> {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, [
      'aulas',
      'cursos',
      'notas',
    ]);
    await this.alcance.exigirAccesoAsignacion(actor, asignacionId);
    return this.calificacion.porActividadDe(alumnoId, asignacionId);
  }

  @Get('detalle/:alumnoId')
  @Permisos('nota:ver')
  @ApiOperation({ summary: 'Notas por competencia y criterio' })
  async detalle(
    @ActorActual() actor: Actor,
    @Param('alumnoId', ParseUUIDPipe) alumnoId: string,
    @Query('periodoId', ParseUUIDPipe) periodoId: string,
  ): Promise<DetalleCurso[]> {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, [
      'aulas',
      'cursos',
      'notas',
    ]);
    return this.calificacion.detalleDe(alumnoId, periodoId);
  }
}
