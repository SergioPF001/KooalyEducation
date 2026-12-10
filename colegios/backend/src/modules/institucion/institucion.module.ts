import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnioLectivo } from './infrastructure/entities/anio-lectivo.entity';
import { Periodo } from './infrastructure/entities/periodo.entity';
import {
  Grado,
  Institucion,
  Nivel,
  Sede,
} from './infrastructure/entities/catalogo.entity';
import { CalendarioService } from './application/calendario.service';
import { ConfiguracionInstitucionalService } from './application/configuracion.service';
import { GuardianLogoInstitucional } from './application/guardian-logo';
import { PeriodosService } from './application/periodos.service';
import { FacturacionService } from './application/facturacion.service';
import { ComprobantePlanPdfService } from './application/comprobante-plan-pdf.service';
import { InstitucionController } from './interface/institucion.controller';
import { CredencialQrController } from './interface/credencial-qr.controller';
import { CredencialQrService } from './application/credencial-qr.service';

/**
 * Composición del módulo de institución.
 *
 * El colegio y su calendario: sedes, niveles, grados, años lectivos y
 * bimestres. Todo lo académico se fecha contra este calendario, así que es de
 * los primeros que tienen que estar en pie.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Institucion,
      Sede,
      Nivel,
      Grado,
      AnioLectivo,
      Periodo,
    ]),
  ],
  controllers: [InstitucionController, CredencialQrController],
  providers: [
    CredencialQrService,
    CalendarioService,
    ConfiguracionInstitucionalService,
    PeriodosService,
    FacturacionService,
    ComprobantePlanPdfService,
    /* Lo descubre el módulo de archivos al arrancar: deja ver el logo a todo
       el colegio. */
    GuardianLogoInstitucional,
  ],
  /* El calendario lo consultan matrícula, actividades y calificación para
     resolver a qué periodo cuenta cada cosa. Es la fachada del módulo. */
  exports: [CalendarioService],
})
export class InstitucionModule {}
