import { Module } from '@nestjs/common';
import { CarteleraService } from './application/cartelera.service';
import { GuardianImagenCartelera } from './application/guardian-cartelera';
import { CarteleraController } from './interface/cartelera.controller';

/**
 * La cartelera: anuncios publicitarios del colegio en los portales de alumnos
 * y docentes, con imagen, vigencia y orden de carrusel.
 */
@Module({
  controllers: [CarteleraController],
  providers: [
    CarteleraService,
    /* Lo descubre el módulo de archivos: deja ver las imágenes al colegio. */
    GuardianImagenCartelera,
  ],
})
export class CarteleraModule {}
