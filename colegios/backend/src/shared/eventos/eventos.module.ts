import { Global, Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboxEvento } from './outbox.entity';
import { Publicador } from './publicador.service';
import { Despachador } from './despachador.service';
import { RegistroManejadores } from './registro-manejadores';

/**
 * Bandeja de salida y su despachador.
 *
 * Global porque casi todo caso de uso que escribe publica algo, y obligar a
 * cada módulo a importarlo solo añadiría ruido.
 *
 * Los consumidores no se registran aquí: cada módulo declara el suyo con
 * `@ManejaEventos()` y el registro los descubre al arrancar, de modo que este
 * módulo no conoce a ninguno. Es lo que evita que la plataforma dependa del
 * dominio.
 */
@Global()
@Module({
  imports: [DiscoveryModule, TypeOrmModule.forFeature([OutboxEvento])],
  providers: [Publicador, Despachador, RegistroManejadores],
  exports: [Publicador, Despachador],
})
export class EventosModule {}
