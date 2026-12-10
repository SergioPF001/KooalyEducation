import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActorActual } from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  NexaService,
  type ConversacionNexa,
  type MensajeNexa,
  type RespuestaNexa,
} from '../application/nexa.service';
import {
  ArchivarConversacionDto,
  ListarConversacionesDto,
  PreguntaNexaDto,
} from './dto/nexa.dto';

/**
 * Nexa, la asistente. Cada cuenta trabaja solo con sus conversaciones; el
 * servicio lo exige en cada consulta.
 */
@ApiTags('Nexa')
@Controller('nexa')
export class NexaController {
  constructor(private readonly nexa: NexaService) {}

  @Get('conversaciones')
  @ApiOperation({ summary: 'Las conversaciones de la cuenta en un portal' })
  listar(
    @ActorActual() actor: Actor,
    @Query() filtro: ListarConversacionesDto,
  ): Promise<ConversacionNexa[]> {
    return this.nexa.listar(
      actor,
      filtro.portal,
      filtro.estado === 'archivadas',
    );
  }

  @Get('conversaciones/:id/mensajes')
  @ApiOperation({ summary: 'Los mensajes de una conversación' })
  mensajes(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MensajeNexa[]> {
    return this.nexa.mensajes(actor, id);
  }

  @Post('preguntas')
  @ApiOperation({ summary: 'Le pregunta algo a Nexa' })
  preguntar(
    @ActorActual() actor: Actor,
    @Body() dto: PreguntaNexaDto,
  ): Promise<RespuestaNexa> {
    return this.nexa.preguntar(
      actor,
      dto.portal,
      dto.texto,
      dto.conversacionNexaId,
    );
  }

  @Patch('conversaciones/:id')
  @ApiOperation({ summary: 'Archiva o desarchiva una conversación' })
  archivar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ArchivarConversacionDto,
  ): Promise<void> {
    return this.nexa.archivar(actor, id, dto.archivada);
  }

  @Delete('conversaciones/:id')
  @ApiOperation({ summary: 'Elimina una conversación' })
  eliminar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.nexa.eliminar(actor, id);
  }
}
