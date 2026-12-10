import { Module } from '@nestjs/common';
import { ProgramacionModule } from '../programacion/programacion.module';
import { BienvenidaAlumnoService } from './application/bienvenida.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Alumno,
  Apoderado,
  ApoderadoAlumno,
  Docente,
} from './infrastructure/entities/personas.entity';
import { PersonasService } from './application/personas.service';
import { GuardianAvatares } from './application/guardian-avatares';
import { CuentasService } from './application/cuentas.service';
import { AccesosAdministrativosService } from './application/accesos-administrativos.service';
import { PerfilService } from './application/perfil.service';
import { IamModule } from '../iam/iam.module';
import { ArchivosModule } from '../archivos/archivos.module';
import { PersonasController } from './interface/personas.controller';

/**
 * Composición del módulo de personas.
 *
 * Los perfiles —alumno, docente, apoderado— y el vínculo entre apoderado y
 * pupilo. Es el módulo del que dependen casi todos los demás para resolver
 * «de quién estamos hablando», y por eso solo expone su servicio: nadie
 * escribe en sus tablas desde fuera.
 */
@Module({
  imports: [
    ProgramacionModule,
    TypeOrmModule.forFeature([Alumno, Docente, Apoderado, ApoderadoAlumno]),
    /* `IamModule` por el servicio de contraseñas: el alta de una cuenta
       necesita cifrar la que se le da. La dependencia va en un solo sentido
       —personas conoce a iam, nunca al revés—. */
    IamModule,
    ArchivosModule,
  ],
  controllers: [PersonasController],
  providers: [
    BienvenidaAlumnoService,
    PersonasService,
    GuardianAvatares,
    CuentasService,
    AccesosAdministrativosService,
    PerfilService,
  ],
  exports: [PersonasService, CuentasService],
})
export class PersonasModule {}
