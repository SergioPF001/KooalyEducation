import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { BloqueoIngreso } from './auth/bloqueo';
import { GuardiaSesion } from './auth/guardia';
import { Publico } from './auth/sesion';
import { Bd } from './bd/bd.service';
import { InterceptorContexto } from './bd/contexto';
import { ComprasController, ComprasService } from './compras/compras';
import { CONFIG, leerConfig } from './config';
import { CorreoService } from './correo/correo.service';
import { EquipoController } from './equipo/equipo.controller';
import { FacturasController } from './facturas/facturas';
import { NotificacionesController } from './notificaciones/notificaciones';
import { FormasPagoController, FormasPagoService } from './pagos/formas-pago';
import { MetodosPagoController, MetodosPagoService } from './pagos/metodos-pago';
import { PagosController } from './pagos/pagos.controller';
import { PagosService } from './pagos/pagos.service';
import { RecordatoriosController } from './recordatorios/recordatorios.controller';
import { RecordatoriosService } from './recordatorios/recordatorios.service';
import { SolicitudesController } from './solicitudes/solicitudes.controller';
import { SolicitudesService } from './solicitudes/solicitudes.service';
import { CobrosController, SuscripcionesController } from './suscripciones/suscripciones.controller';
import { SuscripcionesService } from './suscripciones/suscripciones.service';
import { TicketsController } from './tickets/tickets.controller';
import { TicketsService } from './tickets/tickets.service';

@Controller('salud')
class SaludController {
  constructor(private readonly bd: Bd) {}

  @Publico()
  @Get()
  async salud() {
    await this.bd.uno('SELECT 1');
    return { ok: true, servicio: 'empresa-api' };
  }
}

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 240 }])],
  controllers: [
    SaludController,
    AuthController,
    SolicitudesController,
    SuscripcionesController,
    CobrosController,
    PagosController,
    TicketsController,
    RecordatoriosController,
    EquipoController,
    NotificacionesController,
    FacturasController,
    MetodosPagoController,
    FormasPagoController,
    ComprasController,
  ],
  providers: [
    { provide: CONFIG, useFactory: leerConfig },
    Bd,
    CorreoService,
    AuthService,
    BloqueoIngreso,
    SolicitudesService,
    SuscripcionesService,
    PagosService,
    MetodosPagoService,
    FormasPagoService,
    ComprasService,
    TicketsService,
    RecordatoriosService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: GuardiaSesion },
    { provide: APP_INTERCEPTOR, useClass: InterceptorContexto },
  ],
})
export class AppModule {}
