import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActorActual } from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import { type PaginaCursor } from '../../../shared/common/paginacion/cursor';
import { Notificacion } from '../infrastructure/entities/notificacion.entity';
import { NotificacionesService } from '../application/notificaciones.service';

@ApiTags('Notificaciones')
@Controller('notificaciones')
export class NotificacionesController {
  constructor(private readonly notificaciones: NotificacionesService) {}

  @Get()
  @ApiOperation({ summary: 'Bandeja del usuario en sesión' })
  bandeja(
    @ActorActual() actor: Actor,
    @Query('limite') limite?: string,
    @Query('cursor') cursor?: string,
  ): Promise<PaginaCursor<Notificacion>> {
    return this.notificaciones.bandeja(actor.usuarioId, {
      limite: limite ? Number(limite) : undefined,
      cursor,
    });
  }

  @Get('sin-leer')
  @ApiOperation({ summary: 'Cuántas notificaciones sin leer' })
  async sinLeer(@ActorActual() actor: Actor): Promise<{ total: number }> {
    return { total: await this.notificaciones.sinLeer(actor.usuarioId) };
  }

  @Post(':id/leida')
  @ApiOperation({ summary: 'Marca una notificación como leída' })
  async marcarLeida(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ ok: true }> {
    await this.notificaciones.marcarLeida(actor.usuarioId, id);
    return { ok: true };
  }

  @Post('leer-todas')
  @ApiOperation({ summary: 'Marca toda la bandeja como leída' })
  async marcarTodas(@ActorActual() actor: Actor): Promise<{ ok: true }> {
    await this.notificaciones.marcarTodasLeidas(actor.usuarioId);
    return { ok: true };
  }
}
