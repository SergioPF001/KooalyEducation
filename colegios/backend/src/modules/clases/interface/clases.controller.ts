import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  ClasesService,
  type ClaseVigente,
} from '../application/clases.service';

/** Lo que manda el portal del docente al pulsar «Crear clase». */
export class CrearClaseDto {
  @IsUUID() asignacionId!: string;
  @IsOptional() @IsString() @MaxLength(200) titulo?: string;
  @IsOptional() @IsISO8601() iniciaEn?: string;
  @IsOptional() @IsISO8601() terminaEn?: string;
}

@ApiTags('Clases en vivo')
@Controller('clases')
export class ClasesController {
  constructor(private readonly clases: ClasesService) {}

  /**
   * Crea la clase en vivo con su reunión de Google Meet. Solo quien dicta la
   * asignación —o administración—: el permiso de contenido es el del docente
   * sobre su curso, y el servicio comprueba además que la asignación sea suya.
   */
  @Post()
  @Permisos('contenido:gestionar')
  @ApiOperation({ summary: 'Crea una clase en vivo con enlace de Google Meet' })
  crear(
    @ActorActual() actor: Actor,
    @Body() dto: CrearClaseDto,
  ): Promise<ClaseVigente> {
    return this.clases.crear(actor, dto);
  }

  /** Las clases en vivo vigentes de los cursos de quien pregunta. */
  @Get('en-vivo')
  @ApiOperation({ summary: 'Clases en vivo vigentes de mis cursos' })
  enVivo(@ActorActual() actor: Actor): Promise<ClaseVigente[]> {
    return this.clases.vigentes(actor);
  }
}
