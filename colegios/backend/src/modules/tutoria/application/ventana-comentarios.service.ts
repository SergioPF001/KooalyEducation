import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CACHE } from '../../../shared/cache/token';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

/** Cuántos días antes del cierre se abre la ventana, contando el de cierre. */
export const DIAS_DE_VENTANA = 7;

/** El periodo cuya ventana de comentarios está abierta, tal como queda en Redis. */
export interface VentanaAbierta {
  periodoId: string;
  numero: number;
  nombre: string;
  terminaEn: string;
  /** Días que faltan para el cierre, contados a la medianoche del cálculo. */
  diasRestantes: number;
  /** El día —en la zona del colegio— para el que se calculó. */
  calculadoPara: string;
}

/* Las claves. El cliente ya antepone el prefijo del despliegue (`kooaly:`). */
const claveBandera = (periodoId: string) =>
  `bimestre:${periodoId}:comentarios_abiertos`;
const claveVentana = (institucionId: string) =>
  `tutoria:${institucionId}:ventana`;

/**
 * Más que un día y medio: si el trabajo de medianoche falla una vez, el
 * valor de ayer caduca solo en vez de quedar abierto para siempre.
 */
const VIGENCIA_S = 36 * 60 * 60;

const CERRADA = 'cerrada';

/** «Hoy» en la zona horaria del colegio, como `YYYY-MM-DD`. */
function hoyEn(zona: string, ahora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
}

const DIA_MS = 24 * 60 * 60 * 1000;
const diasEntre = (desde: string, hasta: string) =>
  Math.round(
    (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) /
      DIA_MS,
  );

/**
 * La ventana de comentarios de tutoría: los siete días previos al cierre del
 * periodo en curso.
 *
 * ── Por qué en Redis y no en cada petición ──────────────────
 *
 * La pregunta «¿faltan siete días o menos para que cierre el bimestre?»
 * cambia una vez al día, a medianoche, pero la hace cada docente cada vez
 * que abre Calificaciones. Calcularla en la base en cada carga es pagar mil
 * veces por un valor que es el mismo para todos durante veinticuatro horas.
 *
 * Así que la calcula un trabajo de fondo a las 00:00 —ver
 * `ProgramadorVentana`— y deja en Redis:
 *
 *   · `bimestre:<periodoId>:comentarios_abiertos` = `true` | `false`, que es
 *     lo que consulta el guardado antes de escribir; y
 *   · `tutoria:<institucionId>:ventana`, el periodo abierto con sus datos, o
 *     `cerrada`, que es lo que pinta el aviso del docente.
 *
 * Los endpoints solo hacen un `GET` —O(1)—. Si la clave no está —Redis se
 * vació, o es el primer arranque—, se recalcula una vez y se sigue: es la
 * excepción, no el camino de cada petición.
 */
@Injectable()
export class VentanaComentariosService {
  private readonly log = new Logger('VentanaComentarios');

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    @Inject(REDIS_CACHE) private readonly redis: Redis,
  ) {}

  /**
   * Recalcula la ventana de todos los colegios y la deja en Redis.
   *
   * Es el cuerpo del trabajo diario. También corre al arrancar y cuando el
   * colegio cambia las fechas de sus periodos, para no esperar a medianoche.
   */
  async recalcular(
    ahora = new Date(),
  ): Promise<Map<string, VentanaAbierta | null>> {
    const filas = await this.bd.consultar<{
      institucionId: string;
      zona: string;
      periodoId: string | null;
      numero: number | null;
      nombre: string | null;
      terminaEn: string | null;
      cerrado: boolean | null;
    }>(
      `SELECT i.id AS "institucionId", i.zona_horaria AS zona,
              p.id AS "periodoId", p.numero, p.nombre,
              p.termina_en::text AS "terminaEn",
              p.cerrado_en IS NOT NULL AS cerrado
         FROM instituciones i
         LEFT JOIN anios_lectivos a
                ON a.institucion_id = i.id AND a.estado = 'activo' AND a.eliminado_en IS NULL
         LEFT JOIN periodos p
                ON p.anio_lectivo_id = a.id AND p.eliminado_en IS NULL
        WHERE i.eliminado_en IS NULL
        ORDER BY i.id, p.numero`,
    );

    const resultado = new Map<string, VentanaAbierta | null>();
    const lote = this.redis.multi();

    for (const fila of filas) {
      if (!resultado.has(fila.institucionId))
        resultado.set(fila.institucionId, null);
      if (!fila.periodoId || !fila.terminaEn) continue;

      const hoy = hoyEn(fila.zona || 'America/Lima', ahora);
      const dias = diasEntre(hoy, fila.terminaEn);
      const abierta = !fila.cerrado && dias >= 0 && dias <= DIAS_DE_VENTANA;

      lote.set(claveBandera(fila.periodoId), String(abierta), 'EX', VIGENCIA_S);

      /* Dos periodos no se solapan, así que a lo sumo uno está en ventana. */
      if (abierta && !resultado.get(fila.institucionId)) {
        resultado.set(fila.institucionId, {
          periodoId: fila.periodoId,
          numero: fila.numero ?? 0,
          nombre: fila.nombre ?? '',
          terminaEn: fila.terminaEn,
          diasRestantes: dias,
          calculadoPara: hoy,
        });
      }
    }

    for (const [institucionId, ventana] of resultado) {
      lote.set(
        claveVentana(institucionId),
        ventana ? JSON.stringify(ventana) : CERRADA,
        'EX',
        VIGENCIA_S,
      );
    }

    await lote.exec();
    const abiertas = [...resultado.values()].filter(Boolean).length;
    this.log.log(
      `Ventana de comentarios recalculada: ${abiertas} de ${resultado.size} colegios con un periodo por cerrar`,
    );
    return resultado;
  }

  /** El periodo en ventana del colegio, o `null` si no hay ninguno. O(1). */
  async ventanaDe(institucionId: string): Promise<VentanaAbierta | null> {
    let valor = await this.leer(claveVentana(institucionId));
    if (valor === null) {
      await this.recalcularSinFallar();
      valor = await this.leer(claveVentana(institucionId));
    }
    if (!valor || valor === CERRADA) return null;
    return JSON.parse(valor) as VentanaAbierta;
  }

  /** ¿Se pueden escribir comentarios de este periodo hoy? O(1). */
  async estaAbierta(periodoId: string): Promise<boolean> {
    let valor = await this.leer(claveBandera(periodoId));
    if (valor === null) {
      await this.recalcularSinFallar();
      valor = await this.leer(claveBandera(periodoId));
    }
    return valor === 'true';
  }

  /**
   * Con Redis caído no se sabe si la ventana está abierta, y se responde que
   * no: es preferible que un tutor espere a que se escriba un comentario
   * fuera de plazo.
   */
  private async leer(clave: string): Promise<string | null> {
    try {
      return await this.redis.get(clave);
    } catch (problema) {
      this.log.warn(`No se pudo leer ${clave}: ${String(problema)}`);
      return CERRADA;
    }
  }

  private async recalcularSinFallar(): Promise<void> {
    try {
      await this.recalcular();
    } catch (problema) {
      this.log.error('No se pudo recalcular la ventana', String(problema));
    }
  }
}
