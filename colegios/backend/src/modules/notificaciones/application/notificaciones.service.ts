import { Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { CacheService } from '../../../shared/cache/cache.service';
import {
  armarPagina,
  decodificarCursor,
  normalizarLimite,
  type PaginaCursor,
} from '../../../shared/common/paginacion/cursor';
import { Notificacion } from '../infrastructure/entities/notificacion.entity';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';

@Injectable()
export class NotificacionesService {
  constructor(
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
  ) {}

  /**
   * Bandeja del usuario, paginada por cursor.
   *
   * Por cursor y no por `OFFSET`: es una de las tablas que más crece, y con
   * desplazamiento la página veinte obliga a recorrer y descartar las
   * diecinueve anteriores.
   */
  async bandeja(
    usuarioId: string,
    opciones: { limite?: number; cursor?: string },
  ): Promise<PaginaCursor<Notificacion>> {
    const limite = normalizarLimite(opciones.limite);
    const cursor = decodificarCursor(opciones.cursor);

    const consulta = this.uow
      .repositorio(Notificacion)
      .createQueryBuilder('n')
      .where('n.usuario_id = :usuarioId', { usuarioId })
      .andWhere('n.eliminado_en IS NULL')
      .orderBy('n.creado_en', 'DESC')
      .addOrderBy('n.id', 'DESC')
      /* Una fila de más: si llega, hay página siguiente, y así se evita la
         consulta de conteo, que aquí cuesta más que la propia lectura. */
      .take(limite + 1);

    if (cursor) {
      consulta.andWhere('(n.creado_en, n.id) < (:fecha, :id)', {
        fecha: cursor.fecha,
        id: cursor.id,
      });
    }

    const filas = await consulta.getMany();
    return armarPagina(filas, limite, (n) => ({ fecha: n.creadoEn, id: n.id }));
  }

  /** Contador de la campana. Sesenta segundos: el evento lo pisa antes. */
  async sinLeer(usuarioId: string): Promise<number> {
    return this.cache.envolver({
      lectura: 'contador:sin-leer',
      de: { usuario: usuarioId },
      cargar: () =>
        this.uow.repositorio(Notificacion).count({
          where: { usuarioId, leidaEn: IsNull(), eliminadoEn: IsNull() },
        }),
    });
  }

  async marcarLeida(usuarioId: string, notificacionId: string): Promise<void> {
    await this.uow
      .repositorio(Notificacion)
      .update(
        { id: notificacionId, usuarioId, leidaEn: IsNull() },
        { leidaEn: new Date() },
      );
    await this.cache.invalidar('notificacion.repartida', {
      usuario: usuarioId,
    });
  }

  async marcarTodasLeidas(usuarioId: string): Promise<void> {
    await this.uow
      .repositorio(Notificacion)
      .update({ usuarioId, leidaEn: IsNull() }, { leidaEn: new Date() });
    await this.cache.invalidar('notificacion.repartida', {
      usuario: usuarioId,
    });
  }
}
