import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Notificacion,
  PreferenciaNotificacion,
} from './infrastructure/entities/notificacion.entity';
import { RepartoManejador } from './application/reparto.manejador';
import { NotificacionesService } from './application/notificaciones.service';
import { NotificacionesController } from './interface/notificaciones.controller';

/**
 * Composición del módulo de notificaciones.
 *
 * La bandeja del usuario y el reparto. `RepartoManejador` escucha los eventos
 * del resto del sistema —una nota puesta, un cargo vencido— y decide a quién
 * avisar; por eso este módulo no conoce a ninguno de los que lo alimentan.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Notificacion, PreferenciaNotificacion])],
  controllers: [NotificacionesController],
  providers: [NotificacionesService, RepartoManejador],
  exports: [NotificacionesService],
})
export class NotificacionesModule {}
