import { Inject, Injectable } from '@nestjs/common';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  Conflicto,
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import { CacheService } from '../../../shared/cache/cache.service';
import { ID_UNICO } from '../../../shared/cache/claves';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import { asegurarUnidadesPorPeriodo } from '../../contenido/application/unidades-por-periodo';
import { v7 as uuidv7 } from 'uuid';
import type { TipoPeriodo } from '../infrastructure/entities/anio-lectivo.entity';
import { CalendarioService } from './calendario.service';

/** Más periodos no caben en las columnas de notas de la libreta. */
export const MAXIMO_PERIODOS = 8;

const NOMBRE_TIPO: Record<TipoPeriodo, string> = {
  bimestre: 'Bimestre',
  trimestre: 'Trimestre',
  semestre: 'Semestre',
};

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** «II Trimestre»: el nombre que sale en las notas y en la libreta. */
export const nombreDePeriodo = (numero: number, tipo: TipoPeriodo): string =>
  `${ROMANOS[numero - 1] ?? numero} ${NOMBRE_TIPO[tipo]}`;

/** Un periodo como lo ve Configuración: con cuánto cuelga de él. */
export interface PeriodoConfigurable {
  id: string;
  numero: number;
  nombre: string;
  iniciaEn: string;
  terminaEn: string;
  cerradoEn: string | null;
  /** Actividades y notas registradas en él: con alguna, no se puede quitar. */
  registros: number;
}

export interface CalendarioConfigurable {
  anioLectivoId: string;
  anio: number;
  tipo: TipoPeriodo;
  periodos: PeriodoConfigurable[];
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Cómo divide el colegio su año: el tipo de periodo, cuántos y sus fechas.
 *
 * Se guarda la lista entera de una vez y no periodo por periodo: mover las
 * fechas de uno casi siempre obliga a mover las del vecino, y guardarlos por
 * separado pasaría por estados intermedios con dos periodos solapados, que la
 * base rechaza —con razón: una entrega caería en los dos—.
 *
 * Los periodos conservan su identidad: el que llega con `id` es el mismo de
 * antes con otras fechas, y se lleva sus notas. Por eso pasar de bimestres a
 * trimestres no pierde nada: el I Bimestre pasa a ser el I Trimestre con sus
 * notas. Lo que no se puede es quitar un periodo del que ya cuelgan
 * actividades o notas, ni tocar uno cerrado: su acta ya se emitió.
 */
@Injectable()
export class PeriodosService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly publicador: Publicador,
    private readonly calendario: CalendarioService,
  ) {}

  async configuracion(institucionId: string): Promise<CalendarioConfigurable> {
    const anio = await this.calendario.anioActivo(institucionId);
    const tipo = await this.tipoDe(anio.id);

    const periodos = await this.bd.consultar<PeriodoConfigurable>(
      `SELECT p.id, p.numero, p.nombre,
              p.inicia_en::text AS "iniciaEn",
              p.termina_en::text AS "terminaEn",
              p.cerrado_en AS "cerradoEn",
              ((SELECT COUNT(*) FROM actividades a
                 WHERE a.periodo_id = p.id AND a.eliminado_en IS NULL)
             + (SELECT COUNT(*) FROM notas_manuales_criterio n
                 WHERE n.periodo_id = p.id AND n.eliminado_en IS NULL))::int AS registros
         FROM periodos p
        WHERE p.anio_lectivo_id = $1 AND p.eliminado_en IS NULL
        ORDER BY p.numero`,
      [anio.id],
    );

    return { anioLectivoId: anio.id, anio: anio.anio, tipo, periodos };
  }

  async guardar(
    actor: Actor,
    datos: {
      tipo: TipoPeriodo;
      periodos: { id?: string; iniciaEn: string; terminaEn: string }[];
    },
  ): Promise<CalendarioConfigurable> {
    const actual = await this.configuracion(actor.institucionId);
    const { tipo } = datos;
    const nuevos = [...datos.periodos].sort((a, b) =>
      a.iniciaEn.localeCompare(b.iniciaEn),
    );

    this.validarFechas(nuevos, actual.anio);

    const porId = new Map(actual.periodos.map((p) => [p.id, p]));
    const ids = nuevos.flatMap((p) => (p.id ? [p.id] : []));
    if (new Set(ids).size !== ids.length) {
      throw new ReglaViolada('Un mismo periodo aparece dos veces');
    }
    for (const id of ids) {
      if (!porId.has(id)) throw new NoEncontrado('el periodo', id);
    }

    /* Un periodo cerrado ya tiene su acta: ni se quita, ni se mueve, ni
       cambia de nombre. Por lo mismo, con uno cerrado no se cambia el tipo. */
    const cerrados = actual.periodos.filter((p) => p.cerradoEn);
    if (cerrados.length > 0 && tipo !== actual.tipo) {
      throw new Conflicto(
        `El ${cerrados[0].nombre} ya está cerrado: con un periodo cerrado no se puede cambiar el tipo de periodo`,
      );
    }
    for (const cerrado of cerrados) {
      const llega = nuevos.find((p) => p.id === cerrado.id);
      if (
        !llega ||
        llega.iniciaEn !== cerrado.iniciaEn ||
        llega.terminaEn !== cerrado.terminaEn
      ) {
        throw new Conflicto(
          `El ${cerrado.nombre} ya está cerrado: no se puede quitar ni cambiar sus fechas`,
        );
      }
    }

    /* Quitar un periodo con actividades o notas las dejaría sin periodo al
       que contar. Se dice cuál y cuánto tiene, para que se sepa qué mover. */
    const quitados = actual.periodos.filter((p) => !ids.includes(p.id));
    const conDatos = quitados.find((p) => p.registros > 0);
    if (conDatos) {
      throw new Conflicto(
        `El ${conDatos.nombre} tiene ${conDatos.registros} ${conDatos.registros === 1 ? 'registro' : 'registros'} entre actividades y notas: no se puede quitar`,
        { periodoId: conDatos.id, registros: conDatos.registros },
      );
    }

    const anioId = actual.anioLectivoId;
    await this.uow.ejecutar(async (gestor) => {
      if (quitados.length > 0) {
        await gestor.query(
          `UPDATE periodos SET eliminado_en = now(), actualizado_en = now()
            WHERE id = ANY($1::uuid[])`,
          [quitados.map((p) => p.id)],
        );
      }

      /* Primero los que siguen, a un lugar de paso: números y fechas fuera
         de rango. Sin esto, mover el II sobre las fechas viejas del III —o
         darle su número— chocaría con el III antes de moverlo a él. */
      const seguidos = nuevos.filter((p) => p.id);
      for (const [i, p] of seguidos.entries()) {
        await gestor.query(
          `UPDATE periodos
              SET numero = $2, inicia_en = make_date($3, 1, 1),
                  termina_en = make_date($3, 1, 2)
            WHERE id = $1`,
          [p.id, 1000 + i, 1900 + i],
        );
      }

      for (const [i, p] of nuevos.entries()) {
        const numero = i + 1;
        const nombre = nombreDePeriodo(numero, tipo);
        if (p.id) {
          await gestor.query(
            `UPDATE periodos
                SET numero = $2, nombre = $3, inicia_en = $4, termina_en = $5,
                    actualizado_en = now()
              WHERE id = $1`,
            [p.id, numero, nombre, p.iniciaEn, p.terminaEn],
          );
        } else {
          await gestor.query(
            `INSERT INTO periodos (id, anio_lectivo_id, numero, nombre, inicia_en, termina_en, creado_por)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              uuidv7(),
              anioId,
              numero,
              nombre,
              p.iniciaEn,
              p.terminaEn,
              actor.usuarioId,
            ],
          );
        }
      }

      await gestor.query(
        `UPDATE anios_lectivos SET tipo_periodo = $2, actualizado_en = now()
          WHERE id = $1`,
        [anioId, tipo],
      );

      /* Un periodo nuevo le da a cada curso del año su sección en el
         temario. Quitar uno no borra la suya: puede tener clases. */
      const secciones = await asegurarUnidadesPorPeriodo(gestor, {
        anioLectivoId: anioId,
      });
      for (const { unidadId, asignacionId } of secciones) {
        await this.publicador.publicar(
          evento(
            EVENTOS.ContenidoUnidadCreada,
            'unidad',
            unidadId,
            { unidadId, asignacionId },
            actor.usuarioId,
          ),
        );
      }

      await this.publicador.publicar(
        evento(
          EVENTOS.PeriodosActualizados,
          'anio_lectivo',
          anioId,
          { institucionId: actor.institucionId, anioLectivoId: anioId },
          actor.usuarioId,
        ),
      );
    });

    /* El año —con su tipo— cuelga del catálogo, y sus periodos del año. */
    await this.cache.invalidar('periodos.modificados', {
      anio: anioId,
      catalogo: ID_UNICO,
    });

    return this.configuracion(actor.institucionId);
  }

  private validarFechas(
    periodos: { iniciaEn: string; terminaEn: string }[],
    anio: number,
  ): void {
    if (periodos.length === 0) {
      throw new ReglaViolada('El año necesita al menos un periodo');
    }
    if (periodos.length > MAXIMO_PERIODOS) {
      throw new ReglaViolada(
        `El año admite hasta ${MAXIMO_PERIODOS} periodos: más no caben en la libreta`,
      );
    }

    for (const [i, p] of periodos.entries()) {
      const n = i + 1;
      if (!FECHA.test(p.iniciaEn) || !FECHA.test(p.terminaEn)) {
        throw new ReglaViolada(`Las fechas del periodo ${n} no son válidas`);
      }
      if (p.terminaEn <= p.iniciaEn) {
        throw new ReglaViolada(
          `En el periodo ${n} el fin tiene que ser después del inicio`,
        );
      }
      /* Todo dentro del año lectivo: un periodo que cruza al año siguiente
         mezclaría las notas de dos ciclos. */
      if (
        !p.iniciaEn.startsWith(`${anio}-`) ||
        !p.terminaEn.startsWith(`${anio}-`)
      ) {
        throw new ReglaViolada(
          `Las fechas del periodo ${n} tienen que caer dentro de ${anio}`,
        );
      }
      const siguiente = periodos[i + 1];
      if (siguiente && siguiente.iniciaEn <= p.terminaEn) {
        throw new ReglaViolada(
          `El periodo ${i + 1} y el ${i + 2} se solapan: uno tiene que terminar antes de que empiece el otro`,
        );
      }
    }
  }

  private async tipoDe(anioLectivoId: string): Promise<TipoPeriodo> {
    const fila = await this.bd.uno<{ tipo: TipoPeriodo }>(
      `SELECT tipo_periodo AS tipo FROM anios_lectivos WHERE id = $1`,
      [anioLectivoId],
    );
    return fila?.tipo ?? 'bimestre';
  }
}
