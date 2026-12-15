import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Allow } from 'class-validator';
import {
  ActorActual,
  Permisos,
  Personal,
} from '../../../shared/autorizacion/decoradores';
import type { Actor } from '../../../shared/autorizacion/actor';
import { CredencialQrService } from '../application/credencial-qr.service';

class GuardarCredencialQrDto {
  /** Validated as a bounded, strict document by the domain before persistence. */
  @Allow() diseno!: unknown;
}

@ApiTags('Institución')
@Controller('institucion/credencial-qr')
export class CredencialQrController {
  constructor(private readonly credenciales: CredencialQrService) {}
  @Personal()
  @Get()
  leer(@ActorActual() actor: Actor) {
    return this.credenciales.leer(actor.institucionId);
  }
  @Put()
  @Permisos('institucion:configurar')
  guardar(@ActorActual() actor: Actor, @Body() dto: GuardarCredencialQrDto) {
    return this.credenciales.guardar(actor, dto.diseno);
  }
}
