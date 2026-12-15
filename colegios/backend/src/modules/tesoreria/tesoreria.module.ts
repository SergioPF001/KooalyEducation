import { Module } from '@nestjs/common';
import { colasActivas } from '../../shared/colas/colas.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Beca,
  BecaAsignada,
  Cargo,
  Comprobante,
  ConceptoCobrable,
  MedioPago,
  Pago,
  PagoAplicacion,
} from './infrastructure/entities/tesoreria.entity';
import { TesoreriaService } from './application/tesoreria.service';
import { ReciboPdfService } from './application/recibo-pdf.service';
import { CronogramaManejador } from './application/cronograma.manejador';
import {
  ProgramadorVencimientos,
  TrabajadorVencimientos,
} from './application/programador-vencimientos';
import { TesoreriaController } from './interface/tesoreria.controller';
import { CobrosEnLineaController } from './interface/cobros-en-linea.controller';
import { AjustesCobroService } from './application/ajustes-cobro.service';
import { IzipayService } from './application/izipay.service';
import { SecretosService } from '../../shared/seguridad/secretos.service';
import { ArchivosModule } from '../archivos/archivos.module';

/**
 * Composición del módulo de tesorería.
 *
 * Conceptos, cargos, pagos y becas. `CronogramaManejador` genera las pensiones
 * al confirmarse una matrícula: `matricula` no conoce a tesorería, publica su
 * evento y aquí se reacciona, que es lo que mantiene los dos módulos
 * independientes.
 */
@Module({
  imports: [
    ArchivosModule,
    TypeOrmModule.forFeature([
      ConceptoCobrable,
      Beca,
      BecaAsignada,
      Cargo,
      MedioPago,
      Pago,
      PagoAplicacion,
      Comprobante,
    ]),
  ],
  controllers: [TesoreriaController, CobrosEnLineaController],
  providers: [
    TesoreriaService,
    ReciboPdfService,
    CronogramaManejador,
    AjustesCobroService,
    IzipayService,
    SecretosService,
    ProgramadorVencimientos,
    /* El trabajador de la cola solo existe si hay colas: sin ellas,
       `ProgramadorVencimientos` corre el marcado con un temporizador. */
    ...(colasActivas() ? [TrabajadorVencimientos] : []),
  ],
  exports: [TesoreriaService],
})
export class TesoreriaModule {}
