import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ForoCategoria,
  ForoPost,
  ForoPostCategoria,
  ForoRespuesta,
  ForoVoto,
} from './infrastructure/entities/foro.entity';
import { ComunidadService } from './application/comunidad.service';
import { GuardianImagenesForo } from './application/guardian-imagenes-foro';
import { ComunidadController } from './interface/comunidad.controller';

/**
 * Composición del módulo de comunidad.
 *
 * El foro: publicaciones, respuestas y votos. Separado de `mensajeria` porque
 * son dos cosas distintas: el chat es entre participantes concretos y el foro
 * es de un aula —sus alumnos y su tutor, nadie más—, con recuento de votos.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ForoCategoria,
      ForoPost,
      ForoPostCategoria,
      ForoRespuesta,
      ForoVoto,
    ]),
  ],
  controllers: [ComunidadController],
  providers: [ComunidadService, GuardianImagenesForo],
  exports: [ComunidadService],
})
export class ComunidadModule {}
