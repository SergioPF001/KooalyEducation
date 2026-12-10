import { Module } from '@nestjs/common';
import { colasActivas } from '../../shared/colas/colas.module';
import { ComentariosTutoriaService } from './application/comentarios-tutoria.service';
import { VentanaComentariosService } from './application/ventana-comentarios.service';
import {
  ProgramadorVentana,
  RecalculoPorPeriodos,
  TrabajadorVentana,
} from './application/programador-ventana';
import { TutoriaController } from './interface/tutoria.controller';

/**
 * Tutoría: los comentarios del tutor para la libreta.
 *
 * La ventana de plazo la calcula un trabajo de fondo una vez al día y la deja
 * en Redis; los endpoints solo la leen. El trabajador de la cola se registra
 * solo si hay colas: sin ellas, `ProgramadorVentana` corre el mismo cálculo
 * con un temporizador propio.
 */
@Module({
  controllers: [TutoriaController],
  providers: [
    VentanaComentariosService,
    ComentariosTutoriaService,
    ProgramadorVentana,
    RecalculoPorPeriodos,
    ...(colasActivas() ? [TrabajadorVentana] : []),
  ],
})
export class TutoriaModule {}
