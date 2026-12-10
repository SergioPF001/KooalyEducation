import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ArchivosModule } from '../archivos/archivos.module';
import {
  Conversacion,
  ConversacionParticipante,
  Mensaje,
  MensajeAdjunto,
} from './infrastructure/entities/mensajeria.entity';
import { MensajeriaService } from './application/mensajeria.service';
import { GuardianAdjuntosMensaje } from './application/guardian-adjuntos';
import { GuardianAvataresChat } from './application/guardian-avatares-chat';
import { GruposDeAulaManejador } from './application/grupos-de-aula.manejador';
import { MensajeriaController } from './interface/mensajeria.controller';

/**
 * Composición del módulo de mensajería.
 *
 * `ArchivosModule` entra porque el servicio comprueba y resuelve los adjuntos;
 * la dependencia va en un solo sentido —mensajería conoce a archivos, nunca al
 * revés— y el guardián cierra el círculo sin invertirla, porque lo descubre el
 * registro y no un `import`.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Conversacion,
      ConversacionParticipante,
      Mensaje,
      MensajeAdjunto,
    ]),
    ArchivosModule,
  ],
  controllers: [MensajeriaController],
  providers: [
    MensajeriaService,
    GuardianAdjuntosMensaje,
    GuardianAvataresChat,
    GruposDeAulaManejador,
  ],
  exports: [MensajeriaService],
})
export class MensajeriaModule {}
