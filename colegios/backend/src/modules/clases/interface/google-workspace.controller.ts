import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  ActorActual,
  Permisos,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  GoogleWorkspaceService,
  type EstadoGoogleWorkspace,
  type ResultadoPruebaGoogle,
} from '../application/google-workspace.service';

export class GuardarDominioGoogleDto {
  /** `colegio.edu.pe`; también acepta un correo de ese dominio. */
  @IsString() @MaxLength(260) dominio!: string;
}

export class ProbarGoogleDto {
  /** La cuenta con que probar; sin ella, la de quien prueba o un docente. */
  @IsOptional() @IsEmail() @MaxLength(254) correo?: string;
}

/**
 * El Google Workspace del colegio, desde Configuración del panel: su dominio
 * y la prueba de que autorizó a Kooaly en su consola de Google. Solo quien
 * configura el colegio.
 */
@ApiTags('Clases en vivo')
@Controller('clases/google-workspace')
export class GoogleWorkspaceController {
  constructor(private readonly workspace: GoogleWorkspaceService) {}

  @Get()
  @Permisos('institucion:configurar')
  @ApiOperation({
    summary: 'Estado de la conexión con el Google Workspace del colegio',
  })
  estado(@ActorActual() actor: Actor): Promise<EstadoGoogleWorkspace> {
    return this.workspace.estado(actor.institucionId);
  }

  @Put()
  @Permisos('institucion:configurar')
  @ApiOperation({
    summary: 'Guarda el dominio del Google Workspace del colegio',
  })
  guardar(
    @ActorActual() actor: Actor,
    @Body() dto: GuardarDominioGoogleDto,
  ): Promise<EstadoGoogleWorkspace> {
    return this.workspace.guardarDominio(actor, dto.dominio);
  }

  @Delete()
  @Permisos('institucion:configurar')
  @ApiOperation({ summary: 'Desconecta el Google Workspace del colegio' })
  quitar(@ActorActual() actor: Actor): Promise<EstadoGoogleWorkspace> {
    return this.workspace.quitar(actor);
  }

  @Post('probar')
  @HttpCode(200)
  @Permisos('institucion:configurar')
  @ApiOperation({
    summary:
      'Prueba la conexión: crea y borra una reunión en el calendario de una cuenta del colegio',
  })
  probar(
    @ActorActual() actor: Actor,
    @Body() dto: ProbarGoogleDto,
  ): Promise<ResultadoPruebaGoogle> {
    return this.workspace.probar(actor, dto.correo);
  }
}
