import { Body, Controller, Get, HttpCode, Inject, Patch, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { CONFIG, type Config } from '../config';
import {
  CambioContrasenaDto,
  IngresoDto,
  OlvideDto,
  PerfilDto,
  RegistroDto,
  RestablecerDto,
} from './auth.dto';
import { AuthService } from './auth.service';
import { COOKIE_SESION, Publico, UsuarioActual, type PeticionConUsuario, type Usuario } from './sesion';

/** Pocos intentos por minuto en lo que se presta a fuerza bruta. */
const ESTRICTO = { default: { limit: 8, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  private async entregarSesion(usuario: Usuario, req: Request, res: Response) {
    const token = await this.auth.abrirSesion(usuario.id, req.ip, req.headers['user-agent']);
    res.cookie(COOKIE_SESION, token, {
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

  @Publico()
  @Throttle(ESTRICTO)
  @HttpCode(200)
  @Post('ingresar')
  async ingresar(@Body() dto: IngresoDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.entregarSesion(await this.auth.ingresar(dto.email, dto.contrasena), req, res);
  }

  @Publico()
  @HttpCode(204)
  @Post('salir')
  async salir(@Req() req: PeticionConUsuario, @Res({ passthrough: true }) res: Response) {
    if (req.sesionId) await this.auth.cerrarSesion(req.sesionId);
    res.clearCookie(COOKIE_SESION, { path: '/' });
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
