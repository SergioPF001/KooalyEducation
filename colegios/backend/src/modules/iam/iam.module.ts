import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Usuario } from './infrastructure/entities/usuario.entity';
import { Permiso, Rol, RolPermiso } from './infrastructure/entities/rol.entity';
import { UsuarioRol } from './infrastructure/entities/usuario-rol.entity';
import { SesionAcceso } from './infrastructure/entities/sesion-acceso.entity';
import { SolicitudContrasena } from './infrastructure/entities/solicitud-contrasena.entity';
import { ServicioContrasenas } from './application/servicio-contrasenas';
import { AutenticacionService } from './application/autenticacion.service';
import { RecuperacionService } from './application/recuperacion.service';
import { ProteccionInicioSesionService } from './application/proteccion-inicio-sesion.service';
import { DesafioHumanoService } from './application/desafio-humano.service';
import { MfaIpConfiableService } from './application/mfa-ip-confiable.service';
import { SeguridadCuentaService } from './application/seguridad-cuenta.service';
import { AuthController } from './interface/auth.controller';

/**
 * Identidad y acceso.
 *
 * Exporta solo lo que otros módulos necesitan de verdad: el servicio de
 * contraseñas, que usa `matricula` al dar de alta cuentas al confirmar una
 * matrícula, y las IP verificadas, que `personas` olvida cuando
 * administración le cambia la contraseña a una cuenta. Las entidades y los
 * repositorios no salen de aquí.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Usuario,
      Rol,
      Permiso,
      RolPermiso,
      UsuarioRol,
      SesionAcceso,
      SolicitudContrasena,
    ]),
  ],
  controllers: [AuthController],
  providers: [
    ServicioContrasenas,
    ProteccionInicioSesionService,
    DesafioHumanoService,
    MfaIpConfiableService,
    SeguridadCuentaService,
    AutenticacionService,
    RecuperacionService,
  ],
  exports: [ServicioContrasenas, MfaIpConfiableService],
})
export class IamModule {}
