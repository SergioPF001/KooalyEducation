import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const MINUTO = 60_000;
const VENTANA = 15 * MINUTO;
const BLOQUEO = 15 * MINUTO;
/** Fallos seguidos de una cuenta desde una misma IP antes de frenar esa pareja. */
export const FALLOS_POR_CUENTA = 5;
/** Fallos de una IP contra cualquier cuenta: solo lo alcanza quien prueba en serie. */
export const FALLOS_POR_IP = 50;
const ENTRADAS_MAXIMAS = 20_000;

interface Contador {
  fallos: number;
  /** Cuándo se olvida el contador, o termina el bloqueo si ya se llegó al límite. */
  hasta: number;
  bloqueado: boolean;
}

/**
 * Freno a los intentos de contraseña.
 *
 * Se bloquea la pareja IP + cuenta, nunca la cuenta entera: quien falla desde
 * su conexión no deja fuera a la dueña de la cuenta, que entra desde otra, ni a
 * los demás que comparten su red. El tope por IP es mucho más alto y solo está
 * para cortar a quien recorre una lista de correos.
 *
 * Vive en memoria porque la API es un solo proceso; con varias instancias
 * habría que llevarlo a un almacén común.
 */
@Injectable()
export class BloqueoIngreso {
  private readonly contadores = new Map<string, Contador>();

  private claves(ip: string | undefined, email: string) {
    const origen = (ip ?? 'sin-ip').replace(/^::ffff:/, '');
    return { pareja: `${origen}|${email.trim().toLowerCase()}`, ip: `ip:${origen}` };
  }

  private vigente(clave: string): Contador | undefined {
    const c = this.contadores.get(clave);
    if (c && c.hasta <= Date.now()) {
      this.contadores.delete(clave);
      return undefined;
    }
    return c;
  }

  /** Corta antes de calcular el hash si esta pareja o esta IP están frenadas. */
  exigirLibre(ip: string | undefined, email: string): void {
    const claves = this.claves(ip, email);
    const restante = Math.max(
      ...[claves.pareja, claves.ip].map((clave) => {
        const c = this.vigente(clave);
        return c?.bloqueado ? c.hasta - Date.now() : 0;
      }),
    );
    if (restante <= 0) return;
    const minutos = Math.ceil(restante / MINUTO);
    throw new HttpException(
      `Demasiados intentos fallidos. Vuelve a intentarlo en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  registrarFallo(ip: string | undefined, email: string): void {
    const claves = this.claves(ip, email);
    this.sumar(claves.pareja, FALLOS_POR_CUENTA);
    this.sumar(claves.ip, FALLOS_POR_IP);
  }

  /** Entrar bien borra los fallos de esa cuenta desde esa IP, no los de la IP contra otras. */
  limpiar(ip: string | undefined, email: string): void {
    this.contadores.delete(this.claves(ip, email).pareja);
  }

  private sumar(clave: string, limite: number): void {
    const c = this.vigente(clave);
    if (c?.bloqueado) return;
    if (!c) this.hacerSitio();
    const actual = c ?? { fallos: 0, hasta: Date.now() + VENTANA, bloqueado: false };
    actual.fallos++;
    if (actual.fallos >= limite) {
      actual.bloqueado = true;
      actual.hasta = Date.now() + BLOQUEO;
    }
    this.contadores.set(clave, actual);
  }

  /** La memoria tiene techo: primero se va lo vencido y, si no alcanza, lo más antiguo sin bloquear. */
  private hacerSitio(): void {
    if (this.contadores.size < ENTRADAS_MAXIMAS) return;
    const ahora = Date.now();
    for (const [clave, c] of this.contadores) if (c.hasta <= ahora) this.contadores.delete(clave);
    if (this.contadores.size < ENTRADAS_MAXIMAS) return;
    for (const [clave, c] of this.contadores) {
      if (c.bloqueado || clave.startsWith('ip:')) continue;
      this.contadores.delete(clave);
      if (this.contadores.size < ENTRADAS_MAXIMAS * 0.9) return;
    }
  }
}
