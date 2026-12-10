import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { AppConfig } from '../config/config.module';
import type { EventoDominio, TipoEvento } from './evento-dominio';
import { RegistroManejadores } from './registro-manejadores';
import { UnidadDeTrabajo } from '../database/unidad-de-trabajo';

/** Fila cruda tal como vuelve del SELECT con bloqueo. */
interface FilaOutbox {
  id: string;
  tipo: TipoEvento;
  agregado_tipo: string;
  agregado_id: string;
  carga: Record<string, unknown>;
  actor_id: string | null;
  ocurrido_en: Date;
  intentos: number;
}

/**
 * Despachador de la bandeja de salida.
 *
 * Corre en todas las instancias a la vez, y eso es seguro por cómo toma el
 * lote: `FOR UPDATE SKIP LOCKED` hace que cada instancia se lleve filas
 * distintas y que las ya tomadas por otra se salten en vez de esperar. No hace
 * falta cerrojo en Redis ni elegir una instancia «líder»; lo resuelve la propia
 * base, dentro de la transacción, que es donde el reparto no puede desincronizarse.
 *
 * La entrega es *al menos una vez*: si el proceso muere después de que un
 * consumidor actúe pero antes de confirmar, el evento se repetirá. Por eso todo
 * consumidor debe ser idempotente.
 */
@Injectable()
export class Despachador implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger('Despachador');
  private temporizador: NodeJS.Timeout | null = null;
  private corriendo = false;
  private parando = false;

  constructor(
    private readonly uow: UnidadDeTrabajo,
    private readonly config: AppConfig,
    private readonly registro: RegistroManejadores,
  ) {}

  onApplicationBootstrap(): void {
    /* En pruebas el barrido se dispara a mano, para que el caso sea
       determinista en vez de depender de un reloj. */
    if (this.config.esPrueba) return;

    const intervalo = this.config.get('OUTBOX_INTERVALO_MS');
    this.temporizador = setInterval(() => void this.barrer(), intervalo);
    this.temporizador.unref();
    this.log.log(
      `Despachador activo · cada ${intervalo} ms · ${this.registro.tiposAtendidos} tipo(s) atendidos`,
    );
  }

  onModuleDestroy(): void {
    this.parando = true;
    if (this.temporizador) clearInterval(this.temporizador);
  }

  /**
   * Toma un lote y lo reparte. Público para poder invocarlo desde las pruebas
   * sin esperar al temporizador.
   */
  async barrer(): Promise<number> {
    /* Un barrido lento no debe solaparse con el siguiente: duplicaría trabajo
       y multiplicaría las conexiones tomadas del pool. */
    if (this.corriendo || this.parando) return 0;
    this.corriendo = true;

    try {
      return await this.procesarLote();
    } catch (error) {
      this.log.error('Fallo al barrer la bandeja de salida', error as Error);
      return 0;
    } finally {
      this.corriendo = false;
    }
  }

  private async procesarLote(): Promise<number> {
    const lote = this.config.get('OUTBOX_LOTE');
    const intentosMax = this.config.get('OUTBOX_INTENTOS_MAX');

    return this.uow.ejecutar(async (gestor) => {
      const filas: FilaOutbox[] = await gestor.query(
        `SELECT id, tipo, agregado_tipo, agregado_id, carga, actor_id, ocurrido_en, intentos
           FROM outbox_eventos
          WHERE publicado_en IS NULL
            AND intentos < $1
            AND (reintentar_en IS NULL OR reintentar_en <= now())
          ORDER BY ocurrido_en
          LIMIT $2
          FOR UPDATE SKIP LOCKED`,
        [intentosMax, lote],
      );

      if (filas.length === 0) return 0;

      const publicados: string[] = [];

      for (const fila of filas) {
        const evento: EventoDominio = {
          tipo: fila.tipo,
          agregadoTipo: fila.agregado_tipo,
          agregadoId: fila.agregado_id,
          carga: fila.carga,
          ocurridoEn: fila.ocurrido_en,
          actorId: fila.actor_id,
        };

        try {
          await this.repartir(evento);
          publicados.push(fila.id);
        } catch (error) {
          await this.marcarFallo(gestor, fila, error, intentosMax);
        }
      }

      if (publicados.length > 0) {
        await gestor.query(
          `UPDATE outbox_eventos SET publicado_en = now(), ultimo_error = NULL WHERE id = ANY($1)`,
          [publicados],
        );
      }

      return publicados.length;
    });
  }

  /**
   * Reparte a los consumidores del tipo.
   *
   * Van en secuencia y no en paralelo a propósito: si uno falla, se reintenta
   * el evento entero, y con ejecución concurrente no habría forma de saber
   * cuáles llegaron a correr.
   */
  private async repartir(evento: EventoDominio): Promise<void> {
    const manejadores = this.registro.para(evento.tipo);
    if (manejadores.length === 0) return;

    for (const manejador of manejadores) {
      await manejador.manejar(evento);
    }
  }

  private async marcarFallo(
    gestor: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
    fila: FilaOutbox,
    error: unknown,
    intentosMax: number,
  ): Promise<void> {
    const intentos = fila.intentos + 1;
    /* Retroceso exponencial con techo: reintentar en bucle cerrado contra un
       servicio caído solo empeora la caída. */
    const esperaSegundos = Math.min(2 ** intentos, 600);
    const mensaje = error instanceof Error ? error.message : String(error);

    await gestor.query(
      `UPDATE outbox_eventos
          SET intentos = $2,
              reintentar_en = now() + ($3 || ' seconds')::interval,
              ultimo_error = $4
        WHERE id = $1`,
      [fila.id, intentos, esperaSegundos, mensaje.slice(0, 2000)],
    );

    if (intentos >= intentosMax) {
      this.log.error(
        `Evento ${fila.tipo} (${fila.id}) agotó ${intentosMax} intentos y queda detenido: ${mensaje}`,
      );
    } else {
      this.log.warn(
        `Evento ${fila.tipo} (${fila.id}) falló, reintento ${intentos} en ${esperaSegundos}s: ${mensaje}`,
      );
    }
  }
}
