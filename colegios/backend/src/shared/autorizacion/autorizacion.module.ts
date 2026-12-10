import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppConfig, ConfiguracionModule } from '../config/config.module';
import { AlcanceService } from './alcance.service';
import { GuardiaAutenticacion } from './guardia-autenticacion';
import { GuardiaAlcanceRecursos } from './guardia-alcance-recursos';
import { RecursosInstitucionService } from './recursos-institucion.service';
import { ServicioSesionSegura } from './servicio-sesion-segura';

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfiguracionModule],
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        secret: config.get('JWT_SECRETO'),
        signOptions: { expiresIn: config.get('JWT_EXPIRA_SEGUNDOS') },
      }),
    }),
  ],
  providers: [
    GuardiaAutenticacion,
    AlcanceService,
    GuardiaAlcanceRecursos,
    RecursosInstitucionService,
    ServicioSesionSegura,
  ],
  exports: [
    GuardiaAutenticacion,
    AlcanceService,
    GuardiaAlcanceRecursos,
    RecursosInstitucionService,
    ServicioSesionSegura,
    JwtModule,
  ],
})
export class AutorizacionModule {}
