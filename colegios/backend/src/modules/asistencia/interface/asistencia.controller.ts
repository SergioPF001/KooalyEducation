import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
  Roles,
} from '../../../shared/autorizacion/decoradores';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  AsistenciaService,
  type DiaDeAlumno,
  type GrillaAsistencia,
  type AsistenciaDeCurso,
} from '../application/asistencia.service';
import {
  RegistroQrService,
  type RegistroQr,
} from '../application/registro-qr.service';
import {
  CorregirAsistenciaDeAulaDto,
  PasarListaDto,
  RegistrarQrDto,
} from './dto/asistencia.dto';

@ApiTags('Asistencia')
@Controller('asistencia')
export class AsistenciaController {
  constructor(
    private readonly asistencia: AsistenciaService,
    private readonly registroQr: RegistroQrService,
    private readonly alcance: AlcanceService,
  ) {}

  @Get('horario-institucional')
  @Roles('docente')
  @Permisos('asistencia:registrar')
  horarioInstitucional(@ActorActual() actor: Actor) {
    return this.registroQr.horario(actor);
  }

  @Post('registrar-qr')
  @Roles('docente')
  @Permisos('asistencia:registrar')
  @ApiOperation({
    summary:
      'Registra la entrada o salida diaria de un alumno con su credencial QR',
  })
  registrarQr(
    @ActorActual() actor: Actor,
    @Body() dto: RegistrarQrDto,
  ): Promise<RegistroQr> {
    return this.registroQr.registrar(dto.contenido, actor, dto.movimiento);
  }

  @Post('pasar-lista')
  @Permisos('asistencia:registrar')
  @ApiOperation({ summary: 'Registra la asistencia de una sesión completa' })
  pasarLista(
    @ActorActual() actor: Actor,
    @Body() dto: PasarListaDto,
  ): Promise<{ registradas: number }> {
    return this.asistencia.pasarLista(dto, actor);
  }

  @Post('aula/:aulaId/corregir-dia')
  @Permisos('asistencia:registrar')
  @ApiOperation({
    summary: 'Corrige la asistencia de un alumno en todas sus clases de un día',
  })
  corregirDia(
    @ActorActual() actor: Actor,
    @Param('aulaId', ParseUUIDPipe) aulaId: string,
    @Body() dto: CorregirAsistenciaDeAulaDto,
  ): Promise<{ actualizadas: number }> {
    return this.asistencia.corregirDiaDeAula(aulaId, dto, actor);
  }

  @Get('aula/:aulaId')
  @Permisos('asistencia:ver')
  @ApiOperation({ summary: 'Asistencia de un aula, día a día' })
  async grillaDeAula(
    @ActorActual() actor: Actor,
    @Param('aulaId', ParseUUIDPipe) aulaId: string,
    @Query('desde') desde: string,
    @Query('hasta') hasta: string,
  ): Promise<GrillaAsistencia> {
    await this.alcance.exigirConsultaAula(actor, aulaId, [
      'aulas',
      'asistencia',
    ]);
    return this.asistencia.grillaDeAula(aulaId, desde, hasta);
  }

  @Get('dias/:alumnoId')
  @Permisos('asistencia:ver')
  @ApiOperation({ summary: 'Los días de clase de un alumno, con sus horas' })
  async dias(
    @ActorActual() actor: Actor,
    @Param('alumnoId', ParseUUIDPipe) alumnoId: string,
    @Query('desde') desde: string,
    @Query('hasta') hasta: string,
  ): Promise<DiaDeAlumno[]> {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, [
      'aulas',
      'asistencia',
    ]);
    return this.asistencia.diasDe(alumnoId, desde, hasta);
  }

  @Get('resumen/:alumnoId')
  @Permisos('asistencia:ver')
  @ApiOperation({ summary: 'Resumen de asistencia de un alumno en un rango' })
  async resumen(
    @ActorActual() actor: Actor,
    @Param('alumnoId', ParseUUIDPipe) alumnoId: string,
    @Query('desde') desde: string,
    @Query('hasta') hasta: string,
  ): Promise<{
    asistio: number;
    tardanza: number;
    falta: number;
    justificado: number;
    porcentaje: number | null;
  }> {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, [
      'aulas',
      'asistencia',
    ]);
    return this.asistencia.resumenDe(alumnoId, desde, hasta);
  }

  @Get('mis-clases')
  @Permisos('asistencia:ver')
  @ApiOperation({ summary: 'Asistencia de las clases del docente en sesión' })
  misClases(
    @ActorActual() actor: Actor,
    @Query('desde') desde: string,
    @Query('hasta') hasta: string,
  ): Promise<AsistenciaDeCurso[]> {
    if (!actor.docenteId) return Promise.resolve([]);
    return this.asistencia.porCursoDeDocente(actor.docenteId, desde, hasta);
  }

  @Get('por-curso/:alumnoId')
  @Permisos('asistencia:ver')
  @ApiOperation({ summary: 'Asistencia repartida por curso' })
  async porCurso(
    @ActorActual() actor: Actor,
    @Param('alumnoId', ParseUUIDPipe) alumnoId: string,
    @Query('desde') desde: string,
    @Query('hasta') hasta: string,
  ): Promise<AsistenciaDeCurso[]> {
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, [
      'aulas',
      'asistencia',
    ]);
    return this.asistencia.porCursoDe(alumnoId, desde, hasta);
  }
}
