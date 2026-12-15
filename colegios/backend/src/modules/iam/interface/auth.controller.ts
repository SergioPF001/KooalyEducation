import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  ActorActual,
  Permisos,
  Publico,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import { NoAutorizado } from '../../../shared/common/errores/errores-dominio';
import { AppConfig } from '../../../shared/config/config.module';
import {
  AutenticacionService,
  type ResultadoAcceso,
} from '../application/autenticacion.service';
import { RecuperacionService } from '../application/recuperacion.service';
import {
  DesafioHumanoService,
  type Desafio,
} from '../application/desafio-humano.service';
import {
  SeguridadCuentaService,
  type PreferenciasSeguridad,
  type SesionAbierta,
} from '../application/seguridad-cuenta.service';
import {
  CambiarAvisosInicioSesionDto,
  CambiarContrasenaDto,
  CambiarDosPasosDto,
  IniciarSesionDto,
  SolicitarRecuperacionDto,
  RestablecerContrasenaDto,
  RespuestaAccesoDto,
  RespuestaAccesoMovilDto,
  TokenRefrescoMovilDto,
  VerificarCodigoRecuperacionDto,
  VerificarMfaDto,
} from './dto/auth.dto';

/** Cookies de sesión web. Los clientes móviles usan Authorization: Bearer. */
const COOKIE_ACCESO = 'kooaly_at';
const COOKIE_REFRESCO = 'kooaly_rt';
const COOKIE_SESION = /(?:^|;\s*)kooaly_(?:at|rt)=/;

type RespuestaDeAcceso = RespuestaAccesoDto | RespuestaAccesoMovilDto;

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AutenticacionService,
    private readonly recuperacion: RecuperacionService,
    private readonly seguridad: SeguridadCuentaService,
    private readonly config: AppConfig,
    private readonly desafios: DesafioHumanoService,
  ) {}

  /**
   * La prueba de trabajo que piden el acceso y la recuperación. Se pide una
   * por intento: cada una sirve una sola vez.
   */
  @Publico()
  @Get('desafio')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Desafío anti-bots para iniciar sesión o recuperar' })
  desafio(): Desafio | { activo: false } {
    return this.desafios.activo ? this.desafios.emitir() : { activo: false };
  }

  /**
   * Los dos JWT de los portales viajan solo en cookies `HttpOnly`: un guion
   * inyectado no puede leerlos ni copiarlos a otro sitio. La app nativa recibe
   * el mismo par en el cuerpo —ver `esClienteMovil`—, lo guarda en el almacén
   * seguro del sistema operativo y manda el acceso en `Authorization`.
   */
  @Publico()
  @Post('iniciar-sesion')
  @HttpCode(200)
  /* Límite estricto: es el endpoint donde se prueba a adivinar contraseñas. */
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Inicia sesión y emite el par de tokens' })
  async iniciarSesion(
    @Body() dto: IniciarSesionDto,
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<RespuestaDeAcceso | { requiereMfa: true; desafioId: string }> {
    /* Antes de tocar la contraseña: un bot no llega ni a gastar un intento. */
    await this.desafios.exigir(dto.desafio);
    const resultado = await this.auth.iniciarSesion(dto.email, dto.contrasena, {
      ip: peticion.ip ?? null,
      agente: peticion.headers['user-agent'] ?? null,
    });

    if ('requiereMfa' in resultado) {
      respuesta.status(202);
      return resultado;
    }

    return this.entregar(peticion, respuesta, resultado);
  }

  @Publico()
  @Post('verificar-mfa')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Completa el segundo factor de una sesión privilegiada',
  })
  async verificarMfa(
    @Body() dto: VerificarMfaDto,
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<RespuestaDeAcceso> {
    const resultado = await this.auth.verificarMfa(dto.desafioId, dto.codigo, {
      ip: peticion.ip ?? null,
      agente: peticion.headers['user-agent'] ?? null,
    });
    return this.entregar(peticion, respuesta, resultado);
  }

  @Publico()
  @Post('refrescar')
  @HttpCode(200)
  /* Por IP, y un colegio entero sale por una sola: con 30 por minuto, a la hora
     de entrada el portal mandaba al login a quien ya tenía sesión. Subirlo no
     abre nada: el token son 48 bytes al azar, no se adivina probando. */
  @Throttle({ default: { limit: 600, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Rota el token de refresco y emite uno de acceso nuevo',
  })
  async refrescar(
    @Body() dto: TokenRefrescoMovilDto,
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<RespuestaDeAcceso> {
    const token = this.tokenRefresco(peticion, dto);
    if (!token) throw new NoAutorizado('No hay sesión que refrescar');

    try {
      const resultado = await this.auth.refrescar(token, {
        ip: peticion.ip ?? null,
        agente: peticion.headers['user-agent'] ?? null,
      });
      return this.entregar(peticion, respuesta, resultado);
    } catch (error) {
      /* Si el refresco falla, la cookie ya no sirve: se retira para que el
         portal no reintente en bucle con un token muerto. */
      if (!this.esClienteMovil(peticion)) this.quitarCookie(respuesta);
      throw error;
    }
  }

  @Publico()
  @Post('cerrar-sesion')
  @HttpCode(204)
  @ApiOperation({ summary: 'Cierra esta sesión' })
  async cerrarSesion(
    @Body() dto: TokenRefrescoMovilDto,
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<void> {
    const token = this.tokenRefresco(peticion, dto);
    if (token) await this.auth.cerrarSesion(token);
    if (!this.esClienteMovil(peticion)) this.quitarCookie(respuesta);
  }

  @Post('cerrar-todas')
  @HttpCode(204)
  @ApiOperation({ summary: 'Cierra la sesión en todos los dispositivos' })
  async cerrarTodas(
    @ActorActual() actor: Actor,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<void> {
    await this.auth.cerrarTodas(actor.usuarioId);
    this.quitarCookie(respuesta);
  }

  /**
   * «No puedo entrar»: pide una contraseña nueva.
   *
   * Responde 202 siempre, exista o no el correo. Contestar distinto según si
   * está registrado convertiría esta ruta en la forma más cómoda de averiguar
   * quién tiene cuenta en el colegio, y por eso el caso de uso tampoco lanza.
   *
   * El límite es estricto por el mismo motivo que en el inicio de sesión: es
   * una ruta pública contra la que se puede barrer una lista de direcciones.
   */
  @Publico()
  @Post('recuperar')
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Envía un código OTP para restablecer la contraseña',
  })
  async recuperar(
    @Body() dto: SolicitarRecuperacionDto,
    @Req() peticion: Request,
  ): Promise<void> {
    await this.desafios.exigir(dto.desafio);
    await this.recuperacion.solicitar(dto.email, peticion.ip ?? null);
  }

  @Publico()
  @Post('verificar-codigo-recuperacion')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Valida el código OTP antes de elegir la contraseña nueva',
  })
  verificarCodigoRecuperacion(
    @Body() dto: VerificarCodigoRecuperacionDto,
  ): Promise<{ autorizacion: string }> {
    return this.recuperacion.verificarCodigo(dto.email, dto.codigo);
  }

  @Publico()
  @Post('restablecer-contrasena')
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Restablece la contraseña mediante un código OTP' })
  async restablecerContrasena(
    @Body() dto: RestablecerContrasenaDto,
  ): Promise<void> {
    await this.recuperacion.restablecer(dto.autorizacion, dto.nueva);
  }

  /** Lo que administración tiene por atender. */
  @Get('solicitudes-contrasena')
  @Permisos('usuario:gestionar')
  @ApiOperation({ summary: 'Solicitudes de contraseña sin atender' })
  solicitudes(@ActorActual() actor: Actor): Promise<
    {
      id: string;
      email: string;
      nombre: string | null;
      usuarioId: string | null;
      pedidaEn: string;
    }[]
  > {
    return this.recuperacion.pendientes(actor);
  }

  @Post('solicitudes-contrasena/:id/atendida')
  @Permisos('usuario:gestionar')
  @HttpCode(204)
  @ApiOperation({ summary: 'Marca la solicitud como resuelta' })
  atender(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.recuperacion.marcarAtendida(id, actor);
  }

  @Post('cambiar-contrasena')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Cambia la contraseña y cierra el resto de sesiones',
  })
  async cambiarContrasena(
    @ActorActual() actor: Actor,
    @Body() dto: CambiarContrasenaDto,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<void> {
    await this.auth.cambiarContrasena(actor.usuarioId, dto.actual, dto.nueva);
    this.quitarCookie(respuesta);
  }

  /* ── Seguridad de la propia cuenta, desde el perfil ── */

  @Get('seguridad')
  @ApiOperation({
    summary: 'Verificación en dos pasos y avisos de inicio de sesión',
  })
  preferenciasSeguridad(
    @ActorActual() actor: Actor,
  ): Promise<PreferenciasSeguridad> {
    return this.seguridad.preferencias(actor);
  }

  @Put('seguridad/dos-pasos')
  /* Apagarla compara contraseñas: el mismo límite que el inicio de sesión. */
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Enciende o apaga la verificación en dos pasos' })
  cambiarDosPasos(
    @ActorActual() actor: Actor,
    @Body() dto: CambiarDosPasosDto,
    @Req() peticion: Request,
  ): Promise<PreferenciasSeguridad> {
    return this.seguridad.cambiarDosPasos(
      actor,
      dto.activo,
      dto.contrasena,
      peticion.ip ?? null,
    );
  }

  @Put('seguridad/avisos')
  @ApiOperation({ summary: 'Enciende o apaga los avisos de inicio de sesión' })
  cambiarAvisos(
    @ActorActual() actor: Actor,
    @Body() dto: CambiarAvisosInicioSesionDto,
  ): Promise<PreferenciasSeguridad> {
    return this.seguridad.cambiarAvisos(actor, dto.activo);
  }

  @Get('sesiones')
  @ApiOperation({ summary: 'Sesiones abiertas de la cuenta' })
  sesiones(@ActorActual() actor: Actor): Promise<SesionAbierta[]> {
    return this.seguridad.sesiones(actor);
  }

  @Post('sesiones/cerrar-otras')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cierra todas las sesiones menos la actual' })
  async cerrarOtrasSesiones(
    @ActorActual() actor: Actor,
  ): Promise<{ cerradas: number }> {
    return { cerradas: await this.seguridad.cerrarLasDemas(actor) };
  }

  @Delete('sesiones/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Cierra una sesión abierta de la cuenta' })
  async cerrarSesionAbierta(
    @ActorActual() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<void> {
    /* Si era esta misma, sus cookies ya no sirven: se retiran. */
    if (await this.seguridad.cerrarSesion(actor, id)) {
      this.quitarCookie(respuesta);
    }
  }

  /** Quién soy: lo pide el portal al arrancar para pintar la cabecera. */
  @Get('yo')
  @ApiOperation({ summary: 'Devuelve el actor de la sesión en curso' })
  yo(@ActorActual() actor: Actor): {
    usuarioId: string;
    roles: readonly string[];
    permisos: string[];
    alumnoId: string | null;
    docenteId: string | null;
    apoderadoId: string | null;
  } {
    return {
      usuarioId: actor.usuarioId,
      roles: actor.roles,
      permisos: [...actor.permisos],
      alumnoId: actor.alumnoId,
      docenteId: actor.docenteId,
      apoderadoId: actor.apoderadoId,
    };
  }

  /**
   * ¿Es la app nativa? Lo declara con `X-Cliente: movil`, pero la cabecera
   * sola no basta: un navegador siempre manda `Origin` en un POST y lleva las
   * cookies de sesión. Si se aceptara la cabecera desde una página, un guion
   * inyectado podría pedir el refresco «en modo móvil» y leer en el cuerpo el
   * token que la cookie `HttpOnly` le esconde.
   */
  private esClienteMovil(peticion: Request): boolean {
    return (
      peticion.get('x-cliente') === 'movil' &&
      peticion.get('origin') === undefined &&
      !COOKIE_SESION.test(peticion.headers.cookie ?? '')
    );
  }

  /** La app móvil manda el refresco en el cuerpo; el navegador, en su cookie. */
  private tokenRefresco(
    peticion: Request,
    dto: TokenRefrescoMovilDto,
  ): string | undefined {
    if (this.esClienteMovil(peticion)) return dto.tokenRefresco;
    const cookies = peticion.cookies as Record<string, string> | undefined;
    return cookies?.[COOKIE_REFRESCO];
  }

  /** Cookies para el navegador; tokens en el cuerpo para la app nativa. */
  private entregar(
    peticion: Request,
    respuesta: Response,
    resultado: ResultadoAcceso,
  ): RespuestaDeAcceso {
    if (this.esClienteMovil(peticion)) {
      return {
        usuario: resultado.usuario,
        tokenAcceso: resultado.tokenAcceso,
        expiraAccesoEn: this.config.get('JWT_EXPIRA_SEGUNDOS'),
        tokenRefresco: resultado.tokenRefresco,
        expiraRefrescoEn: resultado.expiraRefrescoEn.toISOString(),
      };
    }
    this.ponerCookies(respuesta, resultado);
    return { usuario: resultado.usuario };
  }

  private ponerCookies(respuesta: Response, resultado: ResultadoAcceso): void {
    respuesta.cookie(COOKIE_ACCESO, resultado.tokenAcceso, {
      httpOnly: true,
      secure: this.config.esProduccion,
      sameSite: 'strict',
      /* El acceso no se envía a rutas ajenas a la API. */
      path: '/api',
      maxAge: this.config.get('JWT_EXPIRA_SEGUNDOS') * 1000,
    });
    respuesta.cookie(COOKIE_REFRESCO, resultado.tokenRefresco, {
      httpOnly: true,
      secure: this.config.esProduccion,
      /* `strict` y no `lax`: la cookie no debe viajar en navegaciones desde
         otro sitio, que es por donde entran los ataques de petición cruzada. */
      sameSite: 'strict',
      path: '/api/v1/auth',
      expires: resultado.expiraRefrescoEn,
    });
  }

  private quitarCookie(respuesta: Response): void {
    respuesta.clearCookie(COOKIE_ACCESO, {
      httpOnly: true,
      secure: this.config.esProduccion,
      sameSite: 'strict',
      path: '/api',
    });
    respuesta.clearCookie(COOKIE_REFRESCO, {
      httpOnly: true,
      secure: this.config.esProduccion,
      sameSite: 'strict',
      path: '/api/v1/auth',
    });
  }
}
