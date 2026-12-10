import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ArchivosModule } from '../archivos/archivos.module';
import {
  BloqueContenido,
  Leccion,
  LeccionProgreso,
  Unidad,
} from './infrastructure/entities/contenido.entity';
import {
  AnuncioCurso,
  AnuncioLectura,
} from './infrastructure/entities/anuncio.entity';
import { ContenidoService } from './application/contenido.service';
import { AnunciosService } from './application/anuncios.service';
import { TemarioService } from './application/temario.service';
import { GuardianMaterialContenido } from './application/guardian-contenido';
import { ContenidoController } from './interface/contenido.controller';

/**
 * Composición del módulo de contenido.
 *
 * Dos servicios: `ContenidoService` lee —lo que ve el alumno— y
 * `TemarioService` escribe —lo que arma el docente—. Separados porque son dos
 * públicos con reglas distintas, y juntos daban una clase que crecía por los
 * dos lados a la vez.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Unidad,
      Leccion,
      BloqueContenido,
      LeccionProgreso,
      AnuncioCurso,
      AnuncioLectura,
    ]),
    ArchivosModule,
  ],
  controllers: [ContenidoController],
  providers: [
    ContenidoService,
    TemarioService,
    AnunciosService,
    GuardianMaterialContenido,
  ],
  exports: [ContenidoService, AnunciosService],
})
export class ContenidoModule {}
