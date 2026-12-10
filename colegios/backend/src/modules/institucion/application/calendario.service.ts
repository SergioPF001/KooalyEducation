import { Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { CacheService } from '../../../shared/cache/cache.service';
import { ID_UNICO } from '../../../shared/cache/claves';
import {
  Conflicto,
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import { AnioLectivo } from '../infrastructure/entities/anio-lectivo.entity';
import { Periodo } from '../infrastructure/entities/periodo.entity';
import { Grado, Nivel } from '../infrastructure/entities/catalogo.entity';

/**
 * Calendario escolar.
 *
 * Casi todo lo que hay aquí se lee en cada carga de página y cambia dos o tres
 * veces al año, así que es el caso donde la caché rinde más: el año en curso y
 * sus periodos los piden los dos mil usuarios y responden todos con el mismo
 * valor.
 */
@Injectable()
export class CalendarioService {
  constructor(
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
  ) {}

  /**
   * El año en curso. Es la pregunta más repetida del sistema: sin año activo,
   * ni la matrícula ni el horario ni las notas saben a qué se refieren.
   */
  async anioActivo(institucionId: string): Promise<AnioLectivo> {
    const anio = await this.cache.envolver<AnioLectivo | null, 'anio:activo'>({
      lectura: 'anio:activo',
      de: { catalogo: ID_UNICO },
      partes: [institucionId],
      cargar: () =>
        this.uow.repositorio(AnioLectivo).findOne({
          where: { institucionId, estado: 'activo', eliminadoEn: IsNull() },
        }),
    });

    if (!anio) {
      throw new NoEncontrado('un año lectivo activo para esta institución');
    }
    return anio;
  }

  /** Los periodos del año —bimestres, trimestres o semestres—, ordenados. */
  async periodosDe(anioLectivoId: string): Promise<Periodo[]> {
    return this.cache.envolver({
      lectura: 'anio:periodos',
      de: { anio: anioLectivoId },
      cargar: () =>
        this.uow.repositorio(Periodo).find({
          where: { anioLectivoId, eliminadoEn: IsNull() },
          order: { numero: 'ASC' },
        }),
    });
  }

  /** El periodo que contiene una fecha; null fuera del calendario lectivo. */
  async periodoEnFecha(
    anioLectivoId: string,
    fecha: Date,
  ): Promise<Periodo | null> {
    const dia = fecha.toISOString().slice(0, 10);
    const periodos = await this.periodosDe(anioLectivoId);
    return (
      periodos.find((p) => p.iniciaEn <= dia && p.terminaEn >= dia) ?? null
    );
  }

  /**
   * Niveles y grados. Catálogo puro: cambia cuando el colegio abre un nivel
   * nuevo, o sea casi nunca, así que aguanta veinticuatro horas en caché.
   */
  /**
   * Los ciclos de la institución, del más nuevo al más viejo. Los usa la
   * ficha del aula para moverla de año; los cerrados vienen igual, marcados,
   * para que el selector diga por qué no se pueden elegir.
   */
  async aniosDe(
    institucionId: string,
  ): Promise<{ id: string; anio: number; estado: string }[]> {
    const anios = await this.uow.repositorio(AnioLectivo).find({
      where: { institucionId, eliminadoEn: IsNull() },
      order: { anio: 'DESC' },
    });
    return anios.map((a) => ({ id: a.id, anio: a.anio, estado: a.estado }));
  }

  async catalogoNiveles(): Promise<(Nivel & { grados: Grado[] })[]> {
    return this.cache.envolver({
      lectura: 'catalogo:niveles',
      de: { catalogo: ID_UNICO },
      cargar: async () => {
        const niveles = await this.uow
          .repositorio(Nivel)
          .find({ where: { eliminadoEn: IsNull() }, order: { orden: 'ASC' } });
        const grados = await this.uow
          .repositorio(Grado)
          .find({ where: { eliminadoEn: IsNull() }, order: { numero: 'ASC' } });

        return niveles.map((n) => ({
          ...n,
          grados: grados.filter((g) => g.nivelId === n.id),
        })) as (Nivel & { grados: Grado[] })[];
      },
    });
  }

  /**
   * Cierra un periodo y congela sus notas.
   *
   * A partir de aquí el consolidado no se recalcula aunque se corrija una
   * entrega: lo que va al acta debe ser estable. Una nota que cambia sola
   * después del cierre es un problema con la familia y con el ministerio.
   */
  async cerrarPeriodo(periodoId: string): Promise<Periodo> {
    return this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Periodo);
      const periodo = await repo.findOne({ where: { id: periodoId } });

      if (!periodo) throw new NoEncontrado('el periodo', periodoId);
      if (periodo.cerradoEn)
        throw new Conflicto('Este periodo ya estaba cerrado');

      /* No se puede cerrar el segundo bimestre dejando el primero abierto: las
         actas se emiten en orden y un hueco rompería la secuencia. */
      const anteriores = await repo.find({
        where: { anioLectivoId: periodo.anioLectivoId, eliminadoEn: IsNull() },
        order: { numero: 'ASC' },
      });
      const abiertoAntes = anteriores.find(
        (p) => p.numero < periodo.numero && !p.cerradoEn,
      );
      if (abiertoAntes) {
        throw new ReglaViolada(
          `No se puede cerrar el ${periodo.nombre} con el ${abiertoAntes.nombre} todavía abierto`,
          { periodoAbierto: abiertoAntes.id },
        );
      }

      periodo.cerradoEn = new Date();
      await repo.save(periodo);

      await this.cache.invalidar('periodo.cerrado', {
        anio: periodo.anioLectivoId,
      });
      return periodo;
    });
  }
}
