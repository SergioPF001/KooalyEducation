import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  ResenasService,
  type DocenteParaResenar,
  type EstadoEncuesta,
  type ResenaAnonima,
  type ResumenDocente,
} from '../application/resenas.service';
import { GuardarResenaDto, ModoEncuestaDto } from './dto/resenas.dto';

@ApiTags('Reseñas')
@Controller('resenas')
export class ResenasController {
  constructor(private readonly resenas: ResenasService) {}

  @Get('estado')
  @ApiOperation({ summary: 'Si la encuesta a los docentes está abierta' })
  estado(@ActorActual() actor: Actor): Promise<EstadoEncuesta> {
    return this.resenas.estado(actor);
  }

  @Get('mis-docentes')
  @ApiOperation({ summary: 'Los docentes que el alumno puede reseñar' })
  misDocentes(@ActorActual() actor: Actor): Promise<DocenteParaResenar[]> {
    return this.resenas.docentesDelAlumno(actor);
  }

  @Post()
  @HttpCode(204)
  @ApiOperation({ summary: 'Guarda o corrige la reseña del alumno a un curso' })
  guardar(
    @ActorActual() actor: Actor,
    @Body() dto: GuardarResenaDto,
  ): Promise<void> {
    return this.resenas.guardar(actor, dto);
  }

  @Get('docentes')
  @Permisos('resena:gestionar')
  @ApiOperation({ summary: 'Satisfacción y promedios de cada docente' })
  docentes(@ActorActual() actor: Actor): Promise<ResumenDocente[]> {
    return this.resenas.resumenPorDocente(actor);
  }

  @Get('docentes/:id')
  @Permisos('resena:gestionar')
  @ApiOperation({ summary: 'Las reseñas de un docente, sin nombres' })
  resenasDe(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ResenaAnonima[]> {
    return this.resenas.resenasDe(actor, id);
  }

  @Patch('encuesta')
  @Permisos('resena:gestionar')
  @ApiOperation({ summary: 'Abre, cierra o deja automática la encuesta' })
  cambiarModo(
    @ActorActual() actor: Actor,
    @Body() dto: ModoEncuestaDto,
  ): Promise<EstadoEncuesta> {
    return this.resenas.cambiarModo(actor, dto.modo);
  }
}
