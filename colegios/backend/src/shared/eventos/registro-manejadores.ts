import { Injectable, Logger } from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import {
  MANEJADOR_EVENTO,
  type ManejadorEvento,
  type TipoEvento,
} from './evento-dominio';

/**
 * Descubre los consumidores de eventos repartidos por los módulos.
 *
 * Se recorren los proveedores al arrancar buscando los marcados con
 * `@ManejaEventos()`. La alternativa —una lista central en la plataforma— la
 * obligaría a importar cada módulo de dominio, que es justo la dependencia que
 * el diseño evita: `eventos` no debe conocer a `calificacion`.
 */
@Injectable()
export class RegistroManejadores {
  private readonly log = new Logger('Manejadores');
  private readonly porTipo = new Map<TipoEvento, ManejadorEvento[]>();
  private construido = false;

  constructor(private readonly discovery: DiscoveryService) {}

  /** Consumidores de un tipo; vacío si nadie lo atiende. */
  para(tipo: TipoEvento): readonly ManejadorEvento[] {
    if (!this.construido) this.construir();
    return this.porTipo.get(tipo) ?? [];
  }

  get tiposAtendidos(): number {
    if (!this.construido) this.construir();
    return this.porTipo.size;
  }

  private construir(): void {
    this.construido = true;

    for (const envoltorio of this.discovery.getProviders()) {
      const instancia: unknown = envoltorio.instance;
      if (!instancia || typeof instancia !== 'object') continue;

      const clase = instancia.constructor;
      if (!Reflect.getMetadata(MANEJADOR_EVENTO, clase)) continue;

      const manejador = instancia as ManejadorEvento;
      if (
        !Array.isArray(manejador.atiende) ||
        typeof manejador.manejar !== 'function'
      ) {
        this.log.warn(
          `${clase.name} está marcado como manejador pero no cumple la interfaz`,
        );
        continue;
      }

      /* `atiende` llega de un descubrimiento en tiempo de ejecución, donde el
         tipo no se puede comprobar. Se acota aquí, en el único punto de
         entrada, en lugar de arrastrar la incertidumbre al resto. */
      const tipos: readonly TipoEvento[] = manejador.atiende;

      for (const tipo of tipos) {
        const lista = this.porTipo.get(tipo) ?? [];
        lista.push(manejador);
        this.porTipo.set(tipo, lista);
      }
    }

    this.log.log(`${this.porTipo.size} tipo(s) de evento con consumidor`);
  }
}
