import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ActorActual,
  Permisos,
  Publico,
} from '../../../shared/autorizacion/decoradores';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  AjustesCobroService,
  type AjustesCobro,
  type FormasDePago,
} from '../application/ajustes-cobro.service';
import { IzipayService, type OrdenIzipay } from '../application/izipay.service';
import { TesoreriaService } from '../application/tesoreria.service';
import {
  CrearOrdenIzipayDto,
  GuardarAjustesCobroDto,
} from './dto/cobros-en-linea.dto';

/**
 * A dónde pagan las familias y el pago en línea con Izipay.
 *
 * Administración configura cuentas, billeteras y credenciales; la familia ve
 * solo lo público y abre órdenes para sus propios hijos. La IPN es la única
 * ruta sin sesión: la autentica la firma de Izipay.
 */
@ApiTags('Tesorería')
@Controller('tesoreria')
export class CobrosEnLineaController {
  constructor(
    private readonly ajustes: AjustesCobroService,
    private readonly izipay: IzipayService,
    private readonly tesoreria: TesoreriaService,
    private readonly alcance: AlcanceService,
  ) {}

  @Get('ajustes-cobro')
  @Permisos('institucion:configurar')
  @ApiOperation({ summary: 'Cuentas, billeteras y pasarela del colegio' })
  ajustesCobro(@ActorActual() actor: Actor): Promise<AjustesCobro> {
    return this.ajustes.deAdministracion(actor.institucionId);
  }

  @Put('ajustes-cobro')
  @Permisos('institucion:configurar')
  @ApiOperation({
    summary: 'Guarda cuentas, billeteras y pasarela del colegio',
  })
  guardarAjustesCobro(
    @ActorActual() actor: Actor,
    @Body() dto: GuardarAjustesCobroDto,
  ): Promise<AjustesCobro> {
    return this.ajustes.guardar(actor.institucionId, dto, actor.usuarioId);
  }

  @Get('formas-de-pago')
  @Permisos('pago:ver')
  @ApiOperation({ summary: 'A dónde puede pagar una familia' })
  formasDePago(@ActorActual() actor: Actor): Promise<FormasDePago> {
    return this.ajustes.paraFamilias(actor.institucionId);
  }

  @Post('pasarela/izipay/orden')
  @Permisos('pago:ver')
  @ApiOperation({ summary: 'Abre una orden de pago en línea para un cargo' })
  async crearOrden(
    @ActorActual() actor: Actor,
    @Body() dto: CrearOrdenIzipayDto,
  ): Promise<OrdenIzipay> {
    await this.exigirMatriculaPropia(actor, dto.matriculaId);
    return this.izipay.crearOrden({
      institucionId: actor.institucionId,
      matriculaId: dto.matriculaId,
      cargoId: dto.cargoId,
      usuarioId: actor.usuarioId,
    });
  }

  @Post('pasarela/izipay/retorno')
  @Permisos('pago:ver')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Resultado firmado que el navegador trae del formulario',
  })
  retorno(
    @ActorActual() actor: Actor,
    @Body() cuerpo: Record<string, unknown>,
  ): Promise<{ estado: 'pagado' | 'rechazado' | 'pendiente' }> {
    return this.izipay.retorno(cuerpo, (matriculaId) =>
      this.exigirMatriculaPropia(actor, matriculaId),
    );
  }

  @Get('pasarela/izipay/orden/:ordenId/estado')
  @Permisos('pago:ver')
  @ApiOperation({ summary: 'Consulta el estado local de una orden Izipay' })
  estado(
    @ActorActual() actor: Actor,
    @Param('ordenId', new ParseUUIDPipe()) ordenId: string,
  ): Promise<{ estado: 'pagado' | 'rechazado' | 'pendiente' }> {
    return this.izipay.estado(ordenId, (matriculaId) =>
      this.exigirMatriculaPropia(actor, matriculaId),
    );
  }

  /**
   * URL de notificación (IPN) que se configura en el Back Office de Izipay:
   * Configuración → Reglas de notificación → URL de notificación al final
   * del pago. Izipay reintenta si no recibe un 200, así que se responde 200
   * en cuanto el pago quedó registrado.
   */
  @Post('pasarela/izipay/ipn')
  @Publico()
  @SkipThrottle()
  @HttpCode(200)
  @ApiOperation({ summary: 'Notificación de Izipay al final del pago (IPN)' })
  async ipn(@Body() cuerpo: Record<string, unknown>): Promise<string> {
    await this.izipay.notificacion(cuerpo);
    return 'OK';
  }

  private async exigirMatriculaPropia(
    actor: Actor,
    matriculaId: string,
  ): Promise<void> {
    const alumnoId = await this.tesoreria.alumnoDeMatricula(
      matriculaId,
      actor.institucionId,
    );
    await this.alcance.exigirAccesoAlumno(actor, alumnoId, ['pagos'], false);
  }
}
