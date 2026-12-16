import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { exigirUuid } from '../comun/comun';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { CONFIG, type Config } from '../config';
import {
  CambioContrasenaDto,
  GoogleDto,
  IngresoDto,
  OlvideDto,
  PerfilDto,
  RegistroDto,
  RestablecerDto,
} from './auth.dto';
import { AuthService } from './auth.service';
import { cookieSesion, Publico, UsuarioActual, type PeticionConUsuario, type Usuario } from './sesion';

/** Pocos intentos por minuto en lo que se presta a fuerza bruta. */
const ESTRICTO = { default: { limit: 8, ttl: 60_000 } };
/** El ingreso cuenta aparte los fallos (`BloqueoIngreso`): este tope es por IP, y detrás de una puede haber una oficina entera. */
const INGRESO = { default: { limit: 40, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  private async entregarSesion(usuario: Usuario, req: Request, res: Response) {
    const token = await this.auth.abrirSesion(usuario.id, req.ip, req.headers['user-agent']);
    res.cookie(cookieSesion(this.config.esProduccion), token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.esProduccion,
      path: '/',
      maxAge: this.auth.diasSesion * 86_400_000,
    });
    return usuario;
  }

  @Publico()
  @Throttle(ESTRICTO)
  @Post('registro')
  async registro(@Body() dto: RegistroDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.entregarSesion(await this.auth.registrar(dto), req, res);
  }

  /** Qué formas de ingreso ofrece esta instalación (público: lo pide la pantalla de acceso). */
  @Publico()
  @Get('opciones')
  opciones() {
    return { google: this.auth.googleClienteId };
  }

  @Publico()
  @Throttle(ESTRICTO)
  @HttpCode(200)
  @Post('google')
  async google(@Body() dto: GoogleDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { usuario, nuevo } = await this.auth.ingresarConGoogle(dto.token);
    return { ...(await this.entregarSesion(usuario, req, res)), nuevo };
  }

  @Publico()
  @Throttle(INGRESO)
  @HttpCode(200)
  @Post('ingresar')
  async ingresar(@Body() dto: IngresoDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.entregarSesion(await this.auth.ingresar(dto.email, dto.contrasena, req.ip), req, res);
  }

  @Publico()
  @HttpCode(204)
  @Post('salir')
  async salir(@Req() req: PeticionConUsuario, @Res({ passthrough: true }) res: Response) {
    if (req.sesionId) await this.auth.cerrarSesion(req.sesionId);
    res.clearCookie(cookieSesion(this.config.esProduccion), {
      path: '/',
      secure: this.config.esProduccion,
      httpOnly: true,
      sameSite: 'lax',
    });
  }

  @Get('yo')
  yo(@UsuarioActual() usuario: Usuario) {
    return usuario;
  }

  @Publico()
  @Throttle(ESTRICTO)
  @HttpCode(204)
  @Post('olvide')
  async olvide(@Body() dto: OlvideDto) {
    await this.auth.olvide(dto.email);
  }

  @Publico()
  @Throttle(ESTRICTO)
  @HttpCode(204)
  @Post('restablecer')
  async restablecer(@Body() dto: RestablecerDto) {
    await this.auth.restablecer(dto.token, dto.contrasena);
  }

  @Get('cuenta')
  cuenta(@UsuarioActual() usuario: Usuario) {
    return this.auth.cuenta(usuario.id);
  }

  @Get('sesiones')
  sesiones(@Req() req: PeticionConUsuario) {
    return this.auth.sesiones(req.usuario!.id, req.sesionId!);
  }

  @HttpCode(200)
  @Post('sesiones/cerrar-otras')
  async cerrarOtras(@Req() req: PeticionConUsuario) {
    return { cerradas: await this.auth.cerrarOtrasSesiones(req.usuario!.id, req.sesionId!) };
  }

  @HttpCode(204)
  @Delete('sesiones/:id')
  async cerrarUna(@Param('id') id: string, @Req() req: PeticionConUsuario) {
    exigirUuid(id, 'la sesión');
    await this.auth.cerrarSesionPropia(req.usuario!.id, id);
  }

  @Patch('perfil')
  perfil(@UsuarioActual() usuario: Usuario, @Body() dto: PerfilDto) {
    return this.auth.actualizarPerfil(usuario.id, dto.nombre, dto.telefono);
  }

  @Throttle(ESTRICTO)
  @HttpCode(204)
  @Post('contrasena')
  async contrasena(@Req() req: PeticionConUsuario, @Body() dto: CambioContrasenaDto) {
    await this.auth.cambiarContrasena(req.usuario!.id, req.sesionId!, dto.actual, dto.nueva);
  }
}
