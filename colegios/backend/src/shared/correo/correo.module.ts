import { Global, Module } from '@nestjs/common';
import { CorreoTransaccionalService } from './correo-transaccional.service';
import { CorreoOtpColaService } from './correo-otp-cola.service';
import { OtpService } from './otp.service';
import { MarcaCorreoService } from './marca-correo.service';

/** Servicios compartidos de entrega y verificación de correo. */
@Global()
@Module({
  providers: [
    CorreoTransaccionalService,
    CorreoOtpColaService,
    OtpService,
    MarcaCorreoService,
  ],
  exports: [CorreoTransaccionalService, CorreoOtpColaService, OtpService],
})
export class CorreoModule {}
