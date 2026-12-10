import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsIn, IsObject, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { SoloEquipo, UsuarioActual, esEquipo, type Usuario } from '../auth/sesion';
import { SuscripcionesService } from './suscripciones.service';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const ESTADOS = new Set([
  'pendiente_pago',
  'en_implementacion',
  'activa',
  'vencida',
  'suspendida',
  'cancelada',
]);

class ImplementacionDto {
  @IsOptional() @IsObject() pasos?: Record<string, boolean>;
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(253) dominio?: string | null;
  @IsOptional() @IsObject() urls?: Record<string, string>;
}

class EstadoDto {
  @IsIn(['suspendida', 'cancelada', 'activa']) estado!: 'suspendida' | 'cancelada' | 'activa';
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(500) motivo?: string;
}

class PagoManualDto {
  @IsIn(['transferencia', 'deposito', 'yape', 'plin', 'efectivo', 'otro']) metodo!: string;
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(120) referencia?: string;
}

class AnularDto {
  @Transform(recortar) @IsString() @Length(3, 500) motivo!: string;
}

@Controller('suscripciones')
export class SuscripcionesController {
  constructor(private readonly suscripciones: SuscripcionesService) {}

  @Get()
  listar(@UsuarioActual() usuario: Usuario, @Query('estado') estado?: string) {
    if (!esEquipo(usuario)) return this.suscripciones.delCliente(usuario.id);
    return this.suscripciones.listar(estado && ESTADOS.has(estado) ? estado : undefined);
  }

  @Get(':id')
  obtener(@Param('id') id: string, @UsuarioActual() usuario: Usuario) {
    return this.suscripciones.obtener(id, usuario);
  }

  @SoloEquipo()
  @Patch(':id/implementacion')
  implementacion(@Param('id') id: string, @Body() dto: ImplementacionDto, @UsuarioActual() usuario: Usuario) {
    return this.suscripciones.actualizarImplementacion(id, dto, usuario);
  }

  @SoloEquipo()
  @HttpCode(204)
  @Post(':id/activar')
  async activar(@Param('id') id: string, @UsuarioActual() usuario: Usuario) {
    await this.suscripciones.activar(id, usuario);
  }

  @SoloEquipo()
  @HttpCode(204)
  @Post(':id/estado')
  async estado(@Param('id') id: string, @Body() dto: EstadoDto, @UsuarioActual() usuario: Usuario) {
    await this.suscripciones.cambiarEstado(id, dto.estado, dto.motivo ?? '', usuario);
  }
}

@Controller('cobros')
@SoloEquipo()
export class CobrosController {
  constructor(private readonly suscripciones: SuscripcionesService) {}

  /** Pagos que llegan fuera de la pasarela (transferencia, depósito…). */
  @HttpCode(204)
  @Post(':id/pago-manual')
  async pagoManual(@Param('id') id: string, @Body() dto: PagoManualDto, @UsuarioActual() usuario: Usuario) {
    await this.suscripciones.pagoManual(id, dto.metodo, dto.referencia, usuario);
  }

  @HttpCode(204)
  @Post(':id/anular')
  async anular(@Param('id') id: string, @Body() dto: AnularDto, @UsuarioActual() usuario: Usuario) {
    await this.suscripciones.anularCobro(id, dto.motivo, usuario);
  }
}
