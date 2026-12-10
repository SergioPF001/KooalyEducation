import { Injectable, Logger } from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  GUARDIAN_ARCHIVOS,
  type GuardianDeArchivos,
} from '../domain/guardian-archivos';

/**
 * Reúne los guardianes repartidos por los módulos.
 *
 * Mismo mecanismo que el registro de consumidores de eventos: se recorren los
 * proveedores al arrancar buscando los marcados. Una lista central obligaría a
 * `archivos` a importar `mensajeria`, `entregas` y `contenido`, y esos tres ya
 * importan `archivos` —el ciclo que el diseño evita—.
 */
@Injectable()
export class RegistroGuardianes {
  private readonly log = new Logger('GuardianesArchivo');
  private guardianes: GuardianDeArchivos[] | null = null;

  constructor(private readonly discovery: DiscoveryService) {}

  /**
   * ¿Alguno reconoce a este actor como autorizado?
   *
   * Se pregunta en serie y se corta en el primer sí. En serie y no en paralelo
   * porque cada guardián es una consulta a la base: en el caso corriente —el
   * adjunto de un mensaje— responde el primero, y lanzar las tres consultas a
   * la vez para descartar dos sería pagar el triple por lo mismo.
   */
  async alguienPermite(archivoId: string, actor: Actor): Promise<boolean> {
    for (const guardian of this.todos()) {
      try {
        if (await guardian.puedeVer(archivoId, actor)) return true;
      } catch (problema) {
        /* Un guardián que revienta no debe abrir la puerta ni cerrar las de
           los demás: se registra y se sigue preguntando. */
        this.log.error(
          `${guardian.nombre} falló al decidir sobre ${archivoId}`,
          problema instanceof Error ? problema.stack : undefined,
        );
      }
    }
    return false;
  }

  private todos(): readonly GuardianDeArchivos[] {
    if (this.guardianes) return this.guardianes;

    const encontrados: GuardianDeArchivos[] = [];

    for (const envoltorio of this.discovery.getProviders()) {
      const instancia: unknown = envoltorio.instance;
      if (!instancia || typeof instancia !== 'object') continue;

      const clase = instancia.constructor;
      if (!Reflect.getMetadata(GUARDIAN_ARCHIVOS, clase)) continue;

      const guardian = instancia as GuardianDeArchivos;
      if (typeof guardian.puedeVer !== 'function') {
        this.log.warn(`${clase.name} está marcado pero no cumple la interfaz`);
        continue;
      }

      encontrados.push(guardian);
    }

    this.guardianes = encontrados;
    this.log.log(`${encontrados.length} guardián(es) de archivos`);
    return encontrados;
  }
}
