import { Module } from '@nestjs/common';
import { ActividadesModule } from '../actividades/actividades.module';
import { AsistenciaModule } from '../asistencia/asistencia.module';
import { CalificacionModule } from '../calificacion/calificacion.module';
import { InstitucionModule } from '../institucion/institucion.module';
import { MatriculaModule } from '../matricula/matricula.module';
import { PersonasModule } from '../personas/personas.module';
import { ProgramacionModule } from '../programacion/programacion.module';
import { ReportesModule } from '../reportes/reportes.module';
import { TesoreriaModule } from '../tesoreria/tesoreria.module';
import { ClienteGemini } from './application/cliente-gemini';
import { HerramientasNexa } from './application/herramientas';
import { NexaService } from './application/nexa.service';
import { NexaController } from './interface/nexa.controller';

/**
 * Nexa: la asistente de los cuatro portales. Resuelve dudas, enseña a usar el
 * portal y contesta sobre los datos de quien pregunta, con Gemini y el
 * catálogo de secciones de cada uno. Lee de los servicios de cada módulo,
 * solo para consultar: no escribe nada. Sin `GEMINI_API_KEY` responde que no
 * está configurada, sin romper nada más.
 */
@Module({
  imports: [
    ActividadesModule,
    AsistenciaModule,
    CalificacionModule,
    InstitucionModule,
    MatriculaModule,
    PersonasModule,
    ProgramacionModule,
    ReportesModule,
    TesoreriaModule,
  ],
  controllers: [NexaController],
  providers: [NexaService, ClienteGemini, HerramientasNexa],
})
export class NexaModule {}
