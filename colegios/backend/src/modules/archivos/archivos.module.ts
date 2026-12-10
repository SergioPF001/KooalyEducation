import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Archivo } from './infrastructure/entities/archivo.entity';
import { almacenProvider } from './infrastructure/almacen.provider';
import { PoliticaArchivos } from './domain/politica-archivos';
import { ArchivosService } from './application/archivos.service';
import { RegistroGuardianes } from './application/registro-guardianes';
import { BarridoHuerfanos } from './application/barrido-huerfanos';
import { ArchivosController } from './interface/archivos.controller';

/**
 * Composición del módulo de archivos.
 *
 * Solo cableado: qué entidad, qué adaptador, qué controlador. La regla está en
 * `domain`, el caso de uso en `application` y el HTTP en `interface`; aquí no
 * se decide nada más que quién se junta con quién.
 *
 * `DiscoveryModule` es lo que permite al registro encontrar los guardianes que
 * declaran los demás módulos sin que este tenga que importarlos.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Archivo]), DiscoveryModule],
  controllers: [ArchivosController],
  providers: [
    almacenProvider,
    PoliticaArchivos,
    RegistroGuardianes,
    ArchivosService,
    /* Solo se instancia para la orden de mantenimiento; no corre por su
       cuenta, porque borrar trabajos de alumnos se dispara a mano. */
    BarridoHuerfanos,
  ],
  /* `ArchivosService` para que mensajería y entregas validen y resuelvan sus
     adjuntos; el puerto, para quien algún día necesite el almacén en crudo. */
  exports: [ArchivosService, BarridoHuerfanos, almacenProvider],
})
export class ArchivosModule {}
