import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActorActual } from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  ForoCategoria,
  ForoPost,
  ForoRespuesta,
} from '../infrastructure/entities/foro.entity';
import {
  ComunidadService,
  type PostDetalle,
  type PostResumen,
} from '../application/comunidad.service';
import {
  FijarDto,
  PublicarDto,
  ResponderDto,
  VotarDto,
} from './dto/comunidad.dto';

@ApiTags('Comunidad')
@Controller('comunidad')
export class ComunidadController {
  constructor(private readonly comunidad: ComunidadService) {}

  @Get('posts')
  @ApiOperation({ summary: 'Listado del foro' })
  listar(
    @ActorActual() actor: Actor,
    @Query('aulaId') aulaId?: string,
    @Query('categoriaId') categoriaId?: string,
    @Query('orden') orden?: 'reciente' | 'votados',
    @Query('limite') limite?: string,
  ): Promise<PostResumen[]> {
    return this.comunidad.listar(actor, {
      aulaId,
      categoriaId,
      orden,
      limite: limite ? Number(limite) : undefined,
    });
  }

  @Get('mi-aula')
  @ApiOperation({ summary: 'Las aulas del actor, para el foro' })
  miAula(
    @ActorActual() actor: Actor,
  ): Promise<{ aulaId: string; nombre: string }[]> {
    return this.comunidad.misAulas(actor);
  }

  @Get('categorias')
  @ApiOperation({ summary: 'Categorías del foro' })
  categorias(): Promise<ForoCategoria[]> {
    return this.comunidad.categorias();
  }

  @Get('posts/:id')
  @ApiOperation({ summary: 'Un hilo con sus respuestas' })
  detalle(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PostDetalle> {
    return this.comunidad.detalle(actor, id);
  }

  @Post('posts')
  @ApiOperation({ summary: 'Crea una publicación' })
  publicar(
    @ActorActual() actor: Actor,
    @Body() dto: PublicarDto,
  ): Promise<ForoPost> {
    return this.comunidad.publicar(dto, actor);
  }

  @Post('posts/:id/respuestas')
  @ApiOperation({ summary: 'Responde a una publicación' })
  responder(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResponderDto,
  ): Promise<ForoRespuesta> {
    return this.comunidad.responder(
      id,
      dto.cuerpo,
      actor,
      dto.respondeAId ?? null,
    );
  }

  /* ── Moderación: solo el tutor del aula ─────────────────────
     El servicio lo comprueba contra el aula del post; acá no hay permiso
     de rol que valga, porque ser docente no alcanza: hay que ser el tutor
     de esa aula. */

  @Post('posts/:id/fijar')
  @ApiOperation({ summary: 'Fija o suelta un tema del foro' })
  fijar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FijarDto,
  ): Promise<{ fijado: boolean }> {
    return this.comunidad.fijar(id, dto.fijado, actor);
  }

  @Delete('posts/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Borra un tema con todo su hilo' })
  eliminarPost(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.comunidad.eliminarPost(id, actor);
  }

  @Delete('respuestas/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Borra una respuesta y lo que cuelga de ella' })
  eliminarRespuesta(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.comunidad.eliminarRespuesta(id, actor);
  }

  @Post('votos')
  @ApiOperation({ summary: 'Vota una publicación o respuesta' })
  votar(
    @ActorActual() actor: Actor,
    @Body() dto: VotarDto,
  ): Promise<{ votos: number }> {
    return this.comunidad.votar(dto, actor);
  }
}
