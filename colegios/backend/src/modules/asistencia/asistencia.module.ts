import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProgramacionModule } from '../programacion/programacion.module';
import {
  Asistencia,
  Justificacion,
} from './infrastructure/entities/asistencia.entity';
import { AsistenciaService } from './application/asistencia.service';
import { RegistroQrService } from './application/registro-qr.service';
import { AsistenciaController } from './interface/asistencia.controller';

/**
 * Composición del módulo de asistencia.
 *
 * Pasar lista y justificar faltas. Importa `ProgramacionModule` porque una
 * marca de asistencia cuelga de una sesión, y la sesión de un bloque del
 * horario: sin la programación no hay a qué clase referirse.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Asistencia, Justificacion]),
    ProgramacionModule,
  ],
  controllers: [AsistenciaController],
  providers: [AsistenciaService, RegistroQrService],
  exports: [AsistenciaService],
})
export class AsistenciaModule {}
