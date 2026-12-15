import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { IsUUID } from 'class-validator';
import { SkipThrottle } from '@nestjs/throttler';
import { Publico, Roles, UsuarioActual, type Usuario } from '../auth/sesion';
import { PagosService } from './pagos.service';

class ConTarjetaDto {
  @IsUUID() metodoPagoId!: string;
}

@Controller('pagos')
export class PagosController {
  constructor(private readonly pagos: PagosService) {}

  @Roles('cliente')
  @HttpCode(200)
  @Post('cobros/:cobroId/orden')
  orden(@Param('cobroId') cobroId: string, @UsuarioActual() usuario: Usuario) {
    return this.pagos.crearOrden(cobroId, usuario);
  }

  /** Pagar con una tarjeta guardada. */
  @Roles('cliente')
  @HttpCode(200)
  @Post('cobros/:cobroId/con-tarjeta')
  conTarjeta(
    @Param('cobroId') cobroId: string,
    @Body() dto: ConTarjetaDto,
    @UsuarioActual() usuario: Usuario,
  ) {
    return this.pagos.pagarConTarjeta(cobroId, usuario, dto.metodoPagoId);
  }

  @Roles('cliente')
  @HttpCode(200)
  @Post('cobros/:cobroId/simular')
  simular(@Param('cobroId') cobroId: string, @UsuarioActual() usuario: Usuario) {
    return this.pagos.simular(cobroId, usuario);
  }

  @Roles('cliente')
  @HttpCode(200)
  @Post('izipay/retorno')
  retorno(@Body() cuerpo: Record<string, unknown>, @UsuarioActual() usuario: Usuario) {
    return this.pagos.retorno(cuerpo, usuario);
  }

  /** Izipay llama aquí desde sus servidores; la firma la autentica. */
  @Publico()
  @SkipThrottle()
  @HttpCode(200)
  @Post('izipay/ipn')
  async ipn(@Body() cuerpo: Record<string, unknown>) {
    await this.pagos.ipn(cuerpo);
    return 'OK';
  }

  @Get('ordenes/:ordenId')
  estado(@Param('ordenId') ordenId: string, @UsuarioActual() usuario: Usuario) {
    return this.pagos.estado(ordenId, usuario);
  }
}
