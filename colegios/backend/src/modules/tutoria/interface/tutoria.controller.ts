import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActorActual } from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  ComentariosTutoriaService,
  type ComentariosDeTutoria,
  type EstadoTutoria,
} from '../application/comentarios-tutoria.service';
import { GuardarComentarioDto, PeriodoOpcionalDto } from './dto/tutoria.dto';

@ApiTags('Tutoría')
@Controller('tutoria')
export class TutoriaController {
  constructor(private readonly comentarios: ComentariosTutoriaService) {}

  /** Si el docente es tutor y si la ventana de comentarios está abierta. */
  @Get('estado')
  @ApiOperation({
    summary: 'Estado de la tutoría y de la ventana de comentarios',
  })
  estado(@ActorActual() actor: Actor): Promise<EstadoTutoria> {
    return this.comentarios.estado(actor);
  }

  @Get('comentarios')
  @ApiOperation({
    summary: 'Los alumnos de sus aulas con su comentario del periodo',
  })
  listar(
    @ActorActual() actor: Actor,
    @Query() dto: PeriodoOpcionalDto,
  ): Promise<ComentariosDeTutoria> {
    return this.comentarios.listar(actor, dto.periodoId);
  }

  /**
   * Guarda el comentario de un alumno. El autor es el usuario del token; la
   * base rechaza la fila si no es el tutor del aula del alumno.
   */
  @Put('comentarios')
  @ApiOperation({ summary: 'Escribe o corrige el comentario de un alumno' })
  guardar(
    @ActorActual() actor: Actor,
    @Body() dto: GuardarComentarioDto,
  ): Promise<{ actualizadoEn: string }> {
    return this.comentarios.guardar(actor, dto);
  }

  @Get('comentarios/alumno/:alumnoId')
  @ApiOperation({ summary: 'Los comentarios de un alumno, para su libreta' })
  deAlumno(
    @ActorActual() actor: Actor,
    @Param('alumnoId', ParseUUIDPipe) alumnoId: string,
  ): Promise<{ periodoId: string; numero: number; comentario: string }[]> {
    return this.comentarios.deAlumno(actor, alumnoId);
  }
}
