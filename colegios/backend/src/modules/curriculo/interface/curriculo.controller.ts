import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ActorActual,
  Permisos,
  Personal,
} from '../../../shared/autorizacion/decoradores';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Actor } from '../../../shared/autorizacion/actor';
import { Area, Curso } from '../infrastructure/entities/curriculo.entity';
import {
  CurriculoService,
  type AreaAdmin,
  type CompetenciaConCriterios,
  type CursoAdmin,
} from '../application/curriculo.service';
import {
  CodigoSugeridoDto,
  CrearAreaDto,
  CrearCompetenciaDto,
  CrearCriterioDto,
  CrearCursoDto,
  EditarAreaDto,
  EditarCompetenciaDto,
  EditarCriterioDto,
  EditarCursoDto,
  OrdenarAreasDto,
} from './dto/curriculo.dto';

@ApiTags('Currículo')
@Controller('curriculo')
export class CurriculoController {
  constructor(private readonly curriculo: CurriculoService) {}

  @Get('catalogo')
  @Personal()
  @ApiOperation({ summary: 'Áreas con sus cursos' })
  catalogo(
    @ActorActual() actor: Actor,
  ): Promise<(Area & { cursos: Curso[] })[]> {
    return this.curriculo.catalogo(actor.institucionId);
  }

  @Get('cursos')
  @Personal()
  @ApiOperation({ summary: 'Cursos con su grado, docentes y alumnos' })
  cursos(@ActorActual() actor: Actor): Promise<CursoAdmin[]> {
    return this.curriculo.cursosAdministrables(actor.institucionId);
  }

  @Get('cursos/:id/competencias')
  @ApiOperation({ summary: 'Competencias y criterios de un curso' })
  competencias(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CompetenciaConCriterios[]> {
    return this.curriculo.competenciasDe(id);
  }

  @Get('areas')
  @Personal()
  @ApiOperation({ summary: 'Áreas del plan de estudios, para los selectores' })
  areas(@ActorActual() actor: Actor): Promise<AreaAdmin[]> {
    return this.curriculo.areas(actor.institucionId);
  }

  /* El catálogo de áreas es del plan de estudios, como el de cursos: lo
     administra quien administra los cursos. */

  @Post('areas')
  @Permisos('curso:gestionar')
  @ApiOperation({ summary: 'Crea un área del plan de estudios' })
  crearArea(
    @ActorActual() actor: Actor,
    @Body() dto: CrearAreaDto,
  ): Promise<AreaAdmin> {
    return this.curriculo.crearArea(dto, actor.institucionId);
  }

  /** Antes de `areas/:id`: si no, «orden» entraría por el parámetro. */
  @Post('areas/orden')
  @Permisos('curso:gestionar')
  @ApiOperation({ summary: 'Fija el orden de las áreas' })
  ordenarAreas(
    @ActorActual() actor: Actor,
    @Body() dto: OrdenarAreasDto,
  ): Promise<void> {
    return this.curriculo.ordenarAreas(dto.ids, actor.institucionId);
  }

  @Patch('areas/:id')
  @Permisos('curso:gestionar')
  @ApiOperation({ summary: 'Renombra o recolorea un área' })
  editarArea(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarAreaDto,
  ): Promise<void> {
    return this.curriculo.editarArea(id, dto, actor.institucionId);
  }

  @Delete('areas/:id')
  @Permisos('curso:gestionar')
  @ApiOperation({ summary: 'Borra un área sin cursos' })
  borrarArea(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.curriculo.borrarArea(id, actor.institucionId);
  }

  /**
   * Un código libre para un curso que todavía no existe.
   *
   * Va antes de `cursos/:id` en el fichero: si no, «codigo-sugerido» entraría
   * por el parámetro y moriría en el validador de UUID.
   */
  @Get('cursos/codigo-sugerido')
  @Permisos('curso:gestionar')
  @ApiOperation({ summary: 'Propone un código libre con el nombre y el grado' })
  codigoSugerido(
    @ActorActual() actor: Actor,
    @Query() dto: CodigoSugeridoDto,
  ): Promise<{ codigo: string }> {
    return this.curriculo.codigoSugerido(dto, actor.institucionId);
  }

  @Post('cursos')
  @Permisos('curso:gestionar')
  @ApiOperation({ summary: 'Da de alta un curso del plan de estudios' })
  crearCurso(
    @ActorActual() actor: Actor,
    @Body() dto: CrearCursoDto,
  ): Promise<Curso> {
    return this.curriculo.crearCurso(dto, actor.institucionId);
  }

  @Delete('cursos/:id')
  @HttpCode(204)
  @Permisos('curso:gestionar')
  @ApiOperation({ summary: 'Elimina un curso que no se dicta en ningún aula' })
  eliminarCurso(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.curriculo.eliminarCurso(id, actor.institucionId);
  }

  @Patch('cursos/:id')
  @Permisos('curso:gestionar')
  @ApiOperation({
    summary: 'Cambia el nombre, el área o las horas de un curso',
  })
  editarCurso(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarCursoDto,
  ): Promise<Curso> {
    return this.curriculo.editarCurso(id, dto, actor.institucionId);
  }

  @Post('competencias')
  @Permisos('competencia:gestionar')
  @ApiOperation({ summary: 'Abre una competencia nueva en un curso' })
  crearCompetencia(
    @ActorActual() actor: Actor,
    @Body() dto: CrearCompetenciaDto,
  ): Promise<CompetenciaConCriterios> {
    return this.curriculo.crearCompetencia(dto, actor);
  }

  @Patch('competencias/:id')
  @Permisos('competencia:gestionar')
  @ApiOperation({ summary: 'Renombra una competencia' })
  editarCompetencia(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarCompetenciaDto,
  ): Promise<void> {
    return this.curriculo.editarCompetencia(id, dto, actor);
  }

  @Delete('competencias/:id')
  @Permisos('competencia:gestionar')
  @ApiOperation({ summary: 'Da de baja una competencia, con sus criterios' })
  borrarCompetencia(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.curriculo.borrarCompetencia(id, actor);
  }

  @Post('criterios')
  @Permisos('competencia:gestionar')
  @ApiOperation({ summary: 'Abre un criterio nuevo en una competencia' })
  crearCriterio(
    @ActorActual() actor: Actor,
    @Body() dto: CrearCriterioDto,
  ): Promise<{ id: string; descripcion: string; peso: number }> {
    return this.curriculo.crearCriterio(dto, actor);
  }

  @Patch('criterios/:id')
  @Permisos('competencia:gestionar')
  @ApiOperation({ summary: 'Renombra un criterio' })
  editarCriterio(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarCriterioDto,
  ): Promise<void> {
    return this.curriculo.editarCriterio(id, dto, actor);
  }

  @Delete('criterios/:id')
  @Permisos('competencia:gestionar')
  @ApiOperation({ summary: 'Da de baja un criterio' })
  borrarCriterio(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.curriculo.borrarCriterio(id, actor);
  }
}
