import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Roles, SoloEquipo, UsuarioActual, esEquipo, type Usuario } from '../auth/sesion';
import { AprobarDto, AsignarDto, BorradorDto, EnviarDto, MensajeDto, NotaDto } from './solicitud.dto';
import { SolicitudesService } from './solicitudes.service';

const ESTADOS = new Set(['borrador', 'en_revision', 'observada', 'aprobada', 'rechazada']);

@Controller('solicitudes')
export class SolicitudesController {
  constructor(private readonly solicitudes: SolicitudesService) {}

  /** El cliente ve las suyas; el equipo, todas (o las de un estado). */
  @Get()
  listar(@UsuarioActual() usuario: Usuario, @Query('estado') estado?: string) {
    if (!esEquipo(usuario)) return this.solicitudes.delCliente(usuario.id);
    return this.solicitudes.listar(estado && ESTADOS.has(estado) ? estado : undefined);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Roles('cliente')
  @Post()
  crear(@UsuarioActual() usuario: Usuario) {
    return this.solicitudes.crear(usuario);
  }

  @Get(':id')
  obtener(@Param('id') id: string, @UsuarioActual() usuario: Usuario) {
    return this.solicitudes.obtener(id, usuario);
  }

  @Roles('cliente')
  @Put(':id/borrador')
  borrador(@Param('id') id: string, @UsuarioActual() usuario: Usuario, @Body() dto: BorradorDto) {
    return this.solicitudes.guardarBorrador(id, usuario, dto.datos);
  }

  // Cada envío avisa por correo al equipo.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Roles('cliente')
  @HttpCode(200)
  @Post(':id/enviar')
  enviar(@Param('id') id: string, @UsuarioActual() usuario: Usuario, @Body() dto: EnviarDto) {
    return this.solicitudes.enviar(id, usuario, dto.datos);
  }

  @Roles('cliente')
  @HttpCode(204)
  @Delete(':id')
  async eliminar(@Param('id') id: string, @UsuarioActual() usuario: Usuario) {
    await this.solicitudes.eliminarBorrador(id, usuario);
  }

  @SoloEquipo()
  @HttpCode(204)
  @Post(':id/asignar')
  async asignar(@Param('id') id: string, @Body() dto: AsignarDto, @UsuarioActual() usuario: Usuario) {
    await this.solicitudes.asignar(id, dto.asesorId ?? null, usuario);
  }

  @SoloEquipo()
  @HttpCode(204)
  @Post(':id/notas')
  async nota(@Param('id') id: string, @Body() dto: NotaDto, @UsuarioActual() usuario: Usuario) {
    await this.solicitudes.nota(id, dto.texto, usuario);
  }

  @SoloEquipo()
  @HttpCode(204)
  @Post(':id/observar')
  async observar(@Param('id') id: string, @Body() dto: MensajeDto, @UsuarioActual() usuario: Usuario) {
    await this.solicitudes.observar(id, dto.mensaje, usuario);
  }

  @SoloEquipo()
  @HttpCode(204)
  @Post(':id/rechazar')
  async rechazar(@Param('id') id: string, @Body() dto: MensajeDto, @UsuarioActual() usuario: Usuario) {
    await this.solicitudes.rechazar(id, dto.mensaje, usuario);
  }

  @SoloEquipo()
  @HttpCode(200)
  @Post(':id/aprobar')
  aprobar(@Param('id') id: string, @Body() dto: AprobarDto, @UsuarioActual() usuario: Usuario) {
    return this.solicitudes.aprobar(id, dto, usuario);
  }
}
