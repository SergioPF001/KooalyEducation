import { Global, Module } from '@nestjs/common';
import { ConfiguracionModule } from '../config/config.module';
import { TiempoRealService } from './tiempo-real.service';
import { CambiosMaterialManejador } from './cambios-material.manejador';
import { CambiosForoManejador } from './cambios-foro.manejador';
import { CambiosAcademicosManejador } from './cambios-academicos.manejador';

@Global()
@Module({
  imports: [ConfiguracionModule],
  providers: [
    TiempoRealService,
    CambiosMaterialManejador,
    CambiosForoManejador,
    CambiosAcademicosManejador,
  ],
  exports: [TiempoRealService],
})
export class TiempoRealModule {}
