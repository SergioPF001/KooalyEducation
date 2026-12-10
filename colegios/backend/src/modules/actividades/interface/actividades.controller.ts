import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import { Actividad } from '../infrastructure/entities/actividad.entity';
import {
  ActividadesService,
  type ActividadDeAlumno,
  type ActividadDeDocente,
  type ActividadDeTablero,
  type ActividadResumen,
  type CuestionarioAlumno,
  type CuestionarioDocente,
} from '../application/actividades.service';
import {
  CrearActividadDto,
  DefinirCuestionarioDto,
  EditarActividadDto,
} from './dto/actividades.dto';

@ApiTags('Actividades')
@Controller('actividades')
export class ActividadesController {
  constructor(private readonly actividades: ActividadesService) {}

  @Post()
  @Permisos('actividad:publicar')
  @ApiOperation({ summary: 'Crea una actividad en borrador' })
  crear(
    @ActorActual() actor: Actor,
    @Body() dto: CrearActividadDto,
  ): Promise<Actividad> {
    return this.actividades.crear(dto, actor);
  }

  @Patch(':id')
  @Permisos('actividad:editar')
  @ApiOperation({
    summary: 'Cambia el enunciado o la ventana de una actividad',
  })
  editar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarActividadDto,
  ): Promise<Actividad> {
    return this.actividades.actualizar(id, dto, actor);
  }

  @Delete(':id')
  @Permisos('actividad:editar')
  @ApiOperation({ summary: 'Elimina una actividad y sus entregas' })
  eliminar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.actividades.eliminar(id, actor);
  }

  @Post(':id/publicar')
  @Permisos('actividad:publicar')
  @ApiOperation({ summary: 'Publica la actividad y avisa a la sección' })
  publicar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Actividad> {
    return this.actividades.publicar(id, actor);
  }

  @Post(':id/despublicar')
  @Permisos('actividad:publicar')
  @ApiOperation({ summary: 'Devuelve la actividad a borrador' })
  despublicar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Actividad> {
    return this.actividades.despublicar(id, actor);
  }

  @Get('asignacion/:id')
  @ApiOperation({ summary: 'Actividades de una asignación' })
  deAsignacion(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Actividad[]> {
    return this.actividades.deAsignacion(id, actor);
  }

  @Get('asignacion/:id/alumnos-para-grupos')
  @Permisos('actividad:editar')
  @ApiOperation({ summary: 'Alumnos de la sección para crear equipos de tarea' })
  alumnosParaGrupos(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ alumnoId: string; nombres: string; apellidos: string; codigo: string }[]> {
    return this.actividades.alumnosParaGrupos(id, actor);
  }

  /**
   * El índice de actividades sin consignas: lo que pinta el temario del
   * alumno. Cada consigna se pide al abrir la tarea, con `GET :id`.
   */
  @Get('asignacion/:id/resumen')
  @ApiOperation({ summary: 'Actividades de una asignación, sin consignas' })
  resumen(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ActividadResumen[]> {
    return this.actividades.resumenDeAsignacion(id, actor);
  }

  @Get('asignacion/:id/tablero')
  @ApiOperation({ summary: 'Actividades de una asignación, con sus conteos' })
  tablero(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ActividadDeTablero[]> {
    return this.actividades.tableroDe(id, actor);
  }

  @Get('mis-clases')
  @ApiOperation({ summary: 'Actividades de todas las clases del docente' })
  misActividades(@ActorActual() actor: Actor): Promise<ActividadDeDocente[]> {
    if (!actor.docenteId) return Promise.resolve([]);
    return this.actividades.deDocente(actor.docenteId);
  }

  /**
   * El cuestionario para rendir.
   *
   * Sin permiso de docente: lo pide el alumno. El caso de uso comprueba que la
   * evaluación esté publicada y abierta, que es lo que impide leer las
   * preguntas de un examen que todavía no empezó.
   */
  @Get(':id/cuestionario')
  @ApiOperation({ summary: 'El cuestionario de una evaluación, para rendirlo' })
  cuestionario(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CuestionarioAlumno> {
    return this.actividades.cuestionarioDe(id, actor);
  }

  @Get(':id/evaluacion')
  @Permisos('actividad:publicar')
  @ApiOperation({ summary: 'El cuestionario con sus respuestas correctas' })
  evaluacion(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CuestionarioDocente | null> {
    return this.actividades.cuestionarioDocente(id, actor);
  }

  @Put(':id/evaluacion')
  @Permisos('actividad:publicar')
  @ApiOperation({ summary: 'Guarda las preguntas de una evaluación' })
  definirEvaluacion(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DefinirCuestionarioDto,
  ): Promise<{ evaluacionId: string; preguntas: number }> {
    return this.actividades.definirCuestionario(id, dto, actor);
  }

  @Get('mis-pendientes')
  @ApiOperation({ summary: 'Lo que el alumno en sesión tiene por entregar' })
  misPendientes(@ActorActual() actor: Actor): Promise<ActividadDeAlumno[]> {
    if (!actor.alumnoId) return Promise.resolve([]);
    return this.actividades.pendientesDe(actor.alumnoId);
  }

  /**
   * Va al final: `:id` casa con cualquier tramo, y declarado antes taparía a
   * `mis-pendientes` y `mis-clases`.
   */
  @Get(':id')
  @ApiOperation({ summary: 'Una actividad con su consigna' })
  detalle(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Actividad> {
    return this.actividades.detalle(id, actor);
  }
}
