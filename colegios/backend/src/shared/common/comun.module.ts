import { Global, Module } from '@nestjs/common';
import { Reloj, RelojDelSistema } from './reloj';

/**
 * Lo transversal que no es base de datos, caché ni eventos.
 *
 * Global porque el reloj lo pide medio sistema y no tiene sentido que cada
 * módulo lo vuelva a declarar: sería la clase de repetición que acaba con dos
 * relojes distintos registrados y nadie sabiendo cuál resuelve.
 */
@Global()
@Module({
  providers: [
    /* La ficha es la clase abstracta y el valor, la implementación. Es el
       mismo trato que `BASE_DE_DATOS`: quien la pide recibe el contrato, y
       cambiar de reloj —uno fijo en pruebas, uno con desfase para reproducir
       una incidencia— es cambiar esta línea. */
    { provide: Reloj, useClass: RelojDelSistema },
  ],
  exports: [Reloj],
})
export class ComunModule {}
