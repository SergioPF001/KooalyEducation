import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import { administra, type Actor } from '../../../shared/autorizacion/actor';
import { SinPermiso } from '../../../shared/common/errores/errores-dominio';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import {
  Asignacion,
  BloqueHorario,
} from '../infrastructure/entities/programacion.entity';
import {
  ProgramacionService,
  type AsignacionDeAula,
  type BloqueVista,
} from '../application/programacion.service';
import {
  AsignarDto,
  BloqueDto,
  EditarBloqueDto,
  ReasignarDocenteDto,
} from './dto/programacion.dto';

@ApiTags('Programación')
@Controller('programacion')
export class ProgramacionController {
  constructor(
    private readonly programacion: ProgramacionService,
    private readonly alcance: AlcanceService,
  ) {}

  @Get('horario/aula/:id')
  @ApiOperation({ summary: 'Horario semanal de una sección' })
  async horarioAula(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BloqueVista[]> {
    await this.alcance.exigirConsultaAula(actor, id, ['aulas', 'cursos'], true);
    return this.programacion.horarioDeAula(id);
  }

  /**
   * Horario de quien pregunta, resuelto por su perfil.
   *
   * Antes solo atendía a docentes y un alumno recibía una lista vacía —sin
   * error, que es lo peor: la pantalla se pintaba correcta y en blanco—. El
   * mismo endpoint sirve a los dos porque la pregunta es la misma; lo que
   * cambia es de dónde sale la respuesta.
   */
  @Get('horario/mio')
  @ApiOperation({ summary: 'Horario del docente o alumno en sesión' })
  miHorario(@ActorActual() actor: Actor): Promise<BloqueVista[]> {
    if (actor.docenteId) {
      return this.programacion.horarioDeDocente(actor.docenteId);
    }
    if (actor.alumnoId) {
      return this.programacion.horarioDeAlumno(actor.alumnoId);
    }
    return Promise.resolve([]);
  }

  /** Horario de un pupilo; lo pide el portal de padres. */
  @Get('horario/alumno/:id')
  @ApiOperation({ summary: 'Horario de un alumno, si hay alcance sobre él' })
  async horarioDeAlumno(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BloqueVista[]> {
    await this.alcance.exigirAccesoAlumno(actor, id, ['aulas', 'cursos']);
    return this.programacion.horarioDeAlumno(id);
  }

  @Get('mis-clases')
  @ApiOperation({ summary: 'Asignaciones del docente en sesión' })
  misClases(@ActorActual() actor: Actor): Promise<
    {
      id: string;
      cursoId: string;
      cursoNombre: string;
      aula: string;
      alumnos: number;
    }[]
  > {
    if (!actor.docenteId) return Promise.resolve([]);
    return this.programacion.asignacionesDeDocente(actor.docenteId);
  }

  @Get('asignaciones')
  @ApiOperation({ summary: 'Asignaciones de un docente' })
  asignaciones(
    @ActorActual() actor: Actor,
    @Query('docenteId', ParseUUIDPipe) docenteId: string,
  ): Promise<
    {
      id: string;
      cursoId: string;
      cursoNombre: string;
      aula: string;
      alumnos: number;
    }[]
  > {
    if (
      actor.docenteId !== docenteId &&
      !administra(actor, 'aulas', 'cursos', 'resenas')
    ) {
      throw new SinPermiso(
        'No tienes acceso a las asignaciones de ese docente',
      );
    }
    return this.programacion.asignacionesDeDocente(docenteId);
  }

  @Post('asignaciones')
  @Permisos('horario:gestionar')
  @ApiOperation({ summary: 'Asigna un docente a un curso de una sección' })
  asignar(@Body() dto: AsignarDto): Promise<Asignacion> {
    return this.programacion.asignar(dto);
  }

  @Post('bloques')
  @Permisos('horario:gestionar')
  @ApiOperation({ summary: 'Añade un bloque al horario' })
  agregarBloque(@Body() dto: BloqueDto): Promise<BloqueHorario> {
    return this.programacion.agregarBloque({
      asignacionId: dto.asignacionId ?? null,
      aulaId: dto.aulaId,
      diaSemana: dto.diaSemana,
      horaInicio: dto.horaInicio,
      horaFin: dto.horaFin,
      tipo: dto.tipo,
      modalidad: dto.modalidad,
      ambiente: dto.ambiente,
    });
  }

  @Patch('bloques/:id')
  @Permisos('horario:gestionar')
  @ApiOperation({ summary: 'Mueve o cambia un bloque del horario' })
  editarBloque(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarBloqueDto,
  ): Promise<BloqueHorario> {
    return this.programacion.editarBloque(id, dto);
  }

  @Delete('bloques/:id')
  @Permisos('horario:gestionar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Quita un bloque del horario' })
  eliminarBloque(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.programacion.eliminarBloque(id);
  }

  @Get('asignaciones/aula/:aulaId')
  @ApiOperation({ summary: 'Cursos que se dictan en un aula, con su docente' })
  async asignacionesDeAula(
    @ActorActual() actor: Actor,
    @Param('aulaId', ParseUUIDPipe) aulaId: string,
  ): Promise<AsignacionDeAula[]> {
    await this.alcance.exigirConsultaAula(
      actor,
      aulaId,
      ['aulas', 'cursos', 'notas', 'asistencia', 'anuncios'],
      true,
    );
    return this.programacion.asignacionesDeAula(aulaId);
  }

  @Patch('asignaciones/:id')
  @Permisos('horario:gestionar')
  @ApiOperation({ summary: 'Cambia el docente de un curso ya asignado' })
  reasignarDocente(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasignarDocenteDto,
  ): Promise<Asignacion> {
    return this.programacion.reasignarDocente(id, dto.docenteId);
  }

  @Delete('asignaciones/:id')
  @Permisos('horario:gestionar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Retira un curso de un aula' })
  retirarAsignacion(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.programacion.retirarAsignacion(id);
  }

  /**
   * Los cursos del alumno en sesión.
   *
   * Sin permiso: cada quien pide los suyos, y el caso de uso los resuelve
   * contra su perfil, no contra un identificador que venga del cliente.
   */
  @Get('mis-cursos')
  @ApiOperation({ summary: 'Cursos del alumno en sesión, con su docente' })
  misCursos(@ActorActual() actor: Actor): Promise<AsignacionDeAula[]> {
    if (!actor.alumnoId) return Promise.resolve([]);
    return this.programacion.cursosDeAlumno(actor.alumnoId);
  }

  /** Los cursos de un pupilo; lo pide el portal de padres. */
  @Get('cursos/alumno/:id')
  @ApiOperation({ summary: 'Cursos de un alumno, si hay alcance sobre él' })
  async cursosDeAlumno(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AsignacionDeAula[]> {
    await this.alcance.exigirAccesoAlumno(actor, id, ['aulas', 'cursos']);
    return this.programacion.cursosDeAlumno(id);
  }
}
