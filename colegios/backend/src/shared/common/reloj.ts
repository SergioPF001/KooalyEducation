import { Injectable } from '@nestjs/common';

/**
 * El puerto del reloj.
 *
 * `new Date()` dentro de un caso de uso es una dependencia escondida: no
 * aparece en el constructor, no se puede sustituir y hace que la regla que la
 * usa solo sea comprobable esperando. Este sistema tiene unas cuantas de esas
 * reglas y ninguna es menor:
 *
 *  · una entrega llega a tiempo o llega tarde;
 *  · un intento de evaluación se pasó del límite o no;
 *  · una sesión sigue viva o expiró;
 *  · un cargo está vencido o al día.
 *
 * Con el reloj inyectado, comprobar «se acepta un segundo antes del cierre y
 * se rechaza un segundo después» es pasar dos relojes fijos. Sin él, hay que
 * mover el reloj de la máquina o montar una actividad que cierre dentro de
 * dos segundos y dormir, que es la clase de prueba que falla sola los
 * viernes.
 *
 * No cubre los sellos de auditoría —`creado_en`, `actualizado_en`—, que los
 * pone la base con `now()` y deben venir de una sola fuente: el reloj del
 * servidor de base, no el de cada instancia de la aplicación.
 */
export abstract class Reloj {
  /** El instante de ahora. */
  abstract ahora(): Date;

  /** Milisegundos desde la época; atajo de `ahora().getTime()`. */
  milisegundos(): number {
    return this.ahora().getTime();
  }
}

/**
 * El reloj de verdad. Es el que se registra en la aplicación.
 *
 * Clase abstracta y no símbolo de inyección: `Reloj` existe en tiempo de
 * ejecución, así que sirve de ficha por sí misma —`constructor(private readonly
 * reloj: Reloj)`— sin `@Inject`. Para un contrato de un método es más liviano
 * que un símbolo, y Nest lo resuelve igual.
 */
@Injectable()
export class RelojDelSistema extends Reloj {
  ahora(): Date {
    return new Date();
  }
}

/**
 * Un reloj parado, para las pruebas.
 *
 * Vive junto al puerto y no en la carpeta de pruebas a propósito: es parte
 * del contrato —lo que el puerto promete es justamente poder sustituirlo— y
 * tenerlo aquí evita que cada prueba escriba el suyo con un matiz distinto.
 */
export class RelojFijo extends Reloj {
  constructor(private instante: Date) {
    super();
  }

  ahora(): Date {
    return this.instante;
  }

  /** Mueve el reloj; sirve para comprobar los dos lados de un plazo. */
  mover(a: Date): void {
    this.instante = a;
  }
}
