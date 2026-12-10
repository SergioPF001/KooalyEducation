import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, Max, Min } from 'class-validator';
import { Roles, SoloEquipo, UsuarioActual, type Usuario } from '../auth/sesion';
import { RecordatoriosService } from './recordatorios.service';

class AjustesDto {
  @IsBoolean() activo!: boolean;
  @IsArray()
  @ArrayMaxSize(10)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(60, { each: true })
  diasAntes!: number[];
  @IsArray()
  @ArrayMaxSize(10)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(90, { each: true })
  diasDespues!: number[];
  @Type(() => Number) @IsInt() @Min(1) @Max(60) diasGeneracion!: number;
}

@Controller('recordatorios')
@SoloEquipo()
export class RecordatoriosController {
  constructor(private readonly recordatorios: RecordatoriosService) {}

  @Get('ajustes')
  ajustes() {
    return this.recordatorios.ajustes();
  }

  @Roles('admin')
  @Put('ajustes')
  guardar(@Body() dto: AjustesDto, @UsuarioActual() usuario: Usuario) {
    return this.recordatorios.guardarAjustes(dto, usuario);
  }

  @Get('historial')
  historial() {
    return this.recordatorios.historial();
  }

  @Get('correos')
  correos() {
    return this.recordatorios.correos();
  }

  /** Corre la ronda ya, sin esperar a la próxima hora. */
  @Roles('admin')
  @HttpCode(200)
  @Post('ejecutar')
  ejecutar() {
    return this.recordatorios.ejecutar();
  }

  @HttpCode(200)
  @Post('cobros/:cobroId')
  recordar(@Param('cobroId') cobroId: string, @UsuarioActual() usuario: Usuario) {
    return this.recordatorios.recordarAhora(cobroId, usuario);
  }
}
