import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ActorActual,
  Permisos,
  Roles,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import { administra } from '../../../shared/autorizacion/actor';
import { SinPermiso } from '../../../shared/common/errores/errores-dominio';
import type { PaginaCursor } from '../../../shared/common/paginacion/cursor';
import {
  MensajeriaService,
  type ChatResumen,
  type Contacto,
  type MensajeVista,
} from '../application/mensajeria.service';
import { Conversacion } from '../infrastructure/entities/mensajeria.entity';
import {
  AbrirDirectaDto,
  AjustarChatDto,
  EnviarMensajeDto,
} from './dto/mensajeria.dto';

@ApiTags('Mensajería')
@Controller('mensajeria')
export class MensajeriaController {
  constructor(private readonly mensajeria: MensajeriaService) {}

  @Get('chats')
  @ApiOperation({ summary: 'Conversaciones del usuario en sesión' })
  chats(@ActorActual() actor: Actor): Promise<ChatResumen[]> {
    return this.mensajeria.chatsDe(actor.usuarioId);
  }

  @Get('contactos')
  @ApiOperation({ summary: 'A quién puede escribir el actor' })
  contactos(@ActorActual() actor: Actor): Promise<Contacto[]> {
    return this.mensajeria.contactosDe(actor);
  }

  /** Supervisión institucional: lectura, nunca participación en el hilo. */
  @Get('administracion/cuentas/:usuarioId/chats')
  @Roles('admin', 'admin_mensajeria')
  @ApiOperation({
    summary: 'Chats de una cuenta para auditoría administrativa',
  })
  chatsDeCuenta(
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
  ): Promise<ChatResumen[]> {
    return this.mensajeria.chatsDeCuentaParaAdmin(usuarioId);
  }

  @Get('administracion/chats/:id/mensajes')
  @Roles('admin', 'admin_mensajeria')
  @ApiOperation({
    summary: 'Mensajes de un chat para auditoría administrativa',
  })
  mensajesParaAdmin(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('limite') limite?: string,
    @Query('cursor') cursor?: string,
  ): Promise<PaginaCursor<MensajeVista>> {
    return this.mensajeria.mensajesParaAdmin(id, {
      limite: limite ? Number(limite) : undefined,
      cursor,
    });
  }

  @Get('chats/:id/mensajes')
  @ApiOperation({ summary: 'Mensajes de un hilo, paginados por cursor' })
  mensajes(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('limite') limite?: string,
    @Query('cursor') cursor?: string,
  ): Promise<PaginaCursor<MensajeVista>> {
    return this.mensajeria.mensajesDe(id, actor.usuarioId, {
      limite: limite ? Number(limite) : undefined,
      cursor,
    });
  }

  @Post('mensajes')
  @Permisos('mensaje:enviar')
  @ApiOperation({ summary: 'Envía un mensaje' })
  enviar(
    @ActorActual() actor: Actor,
    @Body() dto: EnviarMensajeDto,
  ): Promise<MensajeVista> {
    return this.mensajeria.enviar(dto, actor);
  }

  @Post('directas')
  @Permisos('mensaje:enviar')
  @ApiOperation({ summary: 'Abre o recupera la conversación con alguien' })
  abrirDirecta(
    @ActorActual() actor: Actor,
    @Body() dto: AbrirDirectaDto,
  ): Promise<Conversacion> {
    if (administra(actor, 'mensajeria')) {
      throw new SinPermiso(
        'Administración solo puede supervisar conversaciones',
      );
    }
    return this.mensajeria.abrirDirecta(actor.usuarioId, dto.usuarioId);
  }

  @Post('chats/:id/preferencias')
  @ApiOperation({ summary: 'Silencia o archiva un chat para quien lo pide' })
  async ajustar(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AjustarChatDto,
  ): Promise<{ ok: true }> {
    await this.mensajeria.ajustarChat(id, actor.usuarioId, {
      ...(dto.silenciada !== undefined && { silenciada: dto.silenciada }),
      ...(dto.archivada !== undefined && { archivada: dto.archivada }),
      ...(dto.bloqueada !== undefined && { bloqueada: dto.bloqueada }),
    });
    return { ok: true };
  }

  @Post('chats/:id/leido')
  @ApiOperation({ summary: 'Marca el hilo como leído' })
  async marcarLeido(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ ok: true }> {
    await this.mensajeria.marcarLeido(id, actor.usuarioId);
    return { ok: true };
  }
}
