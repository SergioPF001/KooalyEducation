import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, Length, ValidateIf } from 'class-validator';
import { Roles, UsuarioActual, type Usuario } from '../auth/sesion';
import { CATEGORIAS, ESTADOS_TICKET, PRIORIDADES, TicketsService } from './tickets.service';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

class CrearTicketDto {
  @Transform(recortar) @IsString() @Length(4, 160) asunto!: string;
  @IsIn(CATEGORIAS) categoria!: string;
  @IsOptional() @IsIn(PRIORIDADES) prioridad?: string;
  @Transform(recortar) @IsString() @Length(5, 5000) mensaje!: string;
  @IsOptional() @IsUUID() suscripcionId?: string;
}

class MensajeTicketDto {
  @Transform(recortar) @IsString() @Length(1, 5000) texto!: string;
}

class ActualizarTicketDto {
  @IsOptional() @IsIn(ESTADOS_TICKET) estado?: string;
  @IsOptional() @IsIn(PRIORIDADES) prioridad?: string;
  @IsOptional() @ValidateIf((_o, v) => v !== null) @IsUUID() asignadoA?: string | null;
}

@Controller('tickets')
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Get()
  listar(
    @UsuarioActual() usuario: Usuario,
    @Query('estado') estado?: string,
    @Query('abiertos') abiertos?: string,
  ) {
    const valido = (ESTADOS_TICKET as readonly string[]).includes(estado ?? '') ? estado : undefined;
    return this.tickets.listar(usuario, { estado: valido, abiertos: abiertos === '1' });
  }

  // Cada ticket avisa por correo al equipo: sin tope, una cuenta podría inundarlo.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Roles('cliente')
  @Post()
  crear(@UsuarioActual() usuario: Usuario, @Body() dto: CrearTicketDto) {
    return this.tickets.crear(usuario, dto);
  }

  @Get(':id')
  obtener(@Param('id') id: string, @UsuarioActual() usuario: Usuario) {
    return this.tickets.obtener(id, usuario);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(204)
  @Post(':id/mensajes')
  async responder(@Param('id') id: string, @UsuarioActual() usuario: Usuario, @Body() dto: MensajeTicketDto) {
    await this.tickets.responder(id, usuario, dto.texto);
  }

  @Patch(':id')
  actualizar(@Param('id') id: string, @UsuarioActual() usuario: Usuario, @Body() dto: ActualizarTicketDto) {
    return this.tickets.actualizar(id, usuario, dto);
  }
}
