import { Inject, Injectable, Logger } from '@nestjs/common';
import { CacheService } from '../../../shared/cache/cache.service';
import { ID_UNICO } from '../../../shared/cache/claves';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import {
  EVENTOS,
  ManejaEventos,
  type EventoDominio,
  type ManejadorEvento,
  type TipoEvento,
} from '../../../shared/eventos/evento-dominio';

export interface PuntoRecaudacion {
  /** «2026-03»; la pantalla lo formatea. */
  mes: string;
  recaudado: number;
  pendiente: number;
  vencido: number;
}

export interface TableroAdmin {
  recaudacionMes: number;
  /** El mismo mes anterior; sin él la variación no se puede calcular. */
  recaudacionMesAnterior: number;
  porCobrar: number;
  vencido: number;
  tasaCobranza: number;
  ocupacionMedia: number;
  alumnosActivos: number;
  docentes: number;
  apoderados: number;
  aulas: number;
  pensionPromedio: number;
}

@Injectable()
export class ReportesService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly cache: CacheService,
  ) {}

  /**
   * Tablero de administración.
   *
   * Lee de vistas materializadas, no de las tablas: agregar sobre miles de
   * cargos en cada carga no aguanta el pico. Cinco minutos de caché encima
   * porque son cifras de gestión, no un saldo que alguien vaya a reclamar.
   */
  async tablero(institucionId: string): Promise<TableroAdmin> {
    return this.cache.envolver({
      lectura: 'tablero:admin',
      de: { tablero: ID_UNICO },
      partes: [institucionId],
      cargar: async () => {
        const [fila]: {
          recaudacion_mes: string | null;
          recaudacion_mes_anterior: string | null;
          por_cobrar: string | null;
          vencido: string | null;
          ocupacion_media: string | null;
          alumnos_activos: string;
          docentes: string;
          apoderados: string;
          aulas: string;
          pension_promedio: string | null;
        }[] = await this.bd.consultar(
          `SELECT
             (SELECT COALESCE(SUM(p.monto), 0) FROM pagos p
                JOIN matriculas m ON m.id = p.matricula_id
                JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
               WHERE an.institucion_id = $1 AND p.estado = 'confirmado' AND p.eliminado_en IS NULL
                 AND p.pagado_en >= date_trunc('month', CURRENT_DATE)) AS recaudacion_mes,
             (SELECT COALESCE(SUM(p.monto), 0) FROM pagos p
                JOIN matriculas m ON m.id = p.matricula_id
                JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
               WHERE an.institucion_id = $1 AND p.estado = 'confirmado' AND p.eliminado_en IS NULL
                 AND p.pagado_en >= date_trunc('month', CURRENT_DATE) - interval '1 month'
                 AND p.pagado_en < date_trunc('month', CURRENT_DATE))
               AS recaudacion_mes_anterior,
             (SELECT COALESCE(SUM(d.deuda), 0) FROM mv_deuda_por_matricula d
                JOIN matriculas m ON m.id = d.matricula_id
                JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
               WHERE an.institucion_id = $1) AS por_cobrar,
             (SELECT COALESCE(SUM(c.monto_neto - COALESCE((
                       SELECT SUM(pa.monto) FROM pago_aplicaciones pa
                        WHERE pa.cargo_id = c.id AND pa.eliminado_en IS NULL), 0)), 0) FROM cargos c
                JOIN matriculas m ON m.id = c.matricula_id
                JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
               WHERE an.institucion_id = $1 AND c.estado = 'vencido' AND c.eliminado_en IS NULL) AS vencido,
             (SELECT ROUND(AVG(o.ocupacion_pct), 1) FROM mv_ocupacion_aulas o
                JOIN aulas au ON au.id = o.aula_id
                JOIN anios_lectivos an ON an.id = au.anio_lectivo_id
               WHERE an.institucion_id = $1) AS ocupacion_media,
             (SELECT COUNT(*) FROM matriculas m JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
               WHERE an.institucion_id = $1 AND m.estado = 'activa' AND m.eliminado_en IS NULL)
               AS alumnos_activos,
             (SELECT COUNT(*) FROM docentes d JOIN usuarios u ON u.id = d.usuario_id
               WHERE u.institucion_id = $1 AND d.eliminado_en IS NULL AND u.eliminado_en IS NULL) AS docentes,
             (SELECT COUNT(*) FROM apoderados ap JOIN usuarios u ON u.id = ap.usuario_id
               WHERE u.institucion_id = $1 AND ap.eliminado_en IS NULL AND u.eliminado_en IS NULL) AS apoderados,
             (SELECT COUNT(*) FROM aulas au JOIN anios_lectivos an ON an.id = au.anio_lectivo_id
               WHERE an.institucion_id = $1 AND au.eliminado_en IS NULL) AS aulas,
             (SELECT ROUND(AVG(monto_base), 0) FROM conceptos_cobrables
               WHERE periodicidad = 'mensual' AND eliminado_en IS NULL
                 AND (institucion_id = $1 OR institucion_id IS NULL)) AS pension_promedio`,
          [institucionId],
        );

        const recaudacionMes = Number(fila?.recaudacion_mes ?? 0);
        const porCobrar = Number(fila?.por_cobrar ?? 0);
        const total = recaudacionMes + porCobrar;

        return {
          recaudacionMes,
          recaudacionMesAnterior: Number(fila?.recaudacion_mes_anterior ?? 0),
          porCobrar,
          vencido: Number(fila?.vencido ?? 0),
          /* Sin nada facturado la tasa no existe; devolver 0 % diría que no se
             cobró nada, que es distinto. */
          tasaCobranza:
            total === 0
              ? 0
              : Number(((recaudacionMes / total) * 100).toFixed(1)),
          ocupacionMedia: Number(fila?.ocupacion_media ?? 0),
          alumnosActivos: Number(fila?.alumnos_activos ?? 0),
          docentes: Number(fila?.docentes ?? 0),
          apoderados: Number(fila?.apoderados ?? 0),
          aulas: Number(fila?.aulas ?? 0),
          pensionPromedio: Number(fila?.pension_promedio ?? 0),
        };
      },
    });
  }

  /**
   * Recaudación mes a mes del año lectivo, con lo pendiente y lo vencido.
   *
   * Sale de la vista materializada de recaudación más dos agregados de cargos:
   * es el gráfico de la pantalla de tesorería, y recalcularlo sobre la tabla
   * de pagos en cada carga es justo lo que la vista evita.
   */
  async serieRecaudacion(institucionId: string): Promise<PuntoRecaudacion[]> {
    return this.bd.consultar<PuntoRecaudacion>(
      `WITH meses AS (
         SELECT generate_series(
           date_trunc('month', (SELECT MIN(inicia_en) FROM anios_lectivos WHERE estado = 'activo' AND institucion_id = $1)),
           date_trunc('month', CURRENT_DATE),
           interval '1 month')::date AS mes
       ), recaudacion AS (
         SELECT date_trunc('month', p.pagado_en)::date AS mes, SUM(p.monto) AS recaudado
           FROM pagos p JOIN matriculas mat ON mat.id = p.matricula_id
           JOIN anios_lectivos an ON an.id = mat.anio_lectivo_id
          WHERE an.institucion_id = $1 AND p.estado = 'confirmado' AND p.eliminado_en IS NULL
          GROUP BY date_trunc('month', p.pagado_en)::date
       )
       SELECT to_char(m.mes, 'YYYY-MM') AS mes,
              COALESCE(r.recaudado, 0)::float AS recaudado,
              /* Lo que falta cobrar, no el importe del cargo: de uno pagado en
                 parte solo queda su saldo. */
              COALESCE((
                SELECT SUM(c.monto_neto - COALESCE((
                         SELECT SUM(pa.monto) FROM pago_aplicaciones pa
                          WHERE pa.cargo_id = c.id AND pa.eliminado_en IS NULL), 0)) FROM cargos c
                 JOIN matriculas mat ON mat.id = c.matricula_id
                 JOIN anios_lectivos an ON an.id = mat.anio_lectivo_id
                 WHERE date_trunc('month', c.vence_en)::date = m.mes
                   AND an.institucion_id = $1
                   AND c.estado IN ('pendiente', 'parcial')
                   AND c.eliminado_en IS NULL), 0)::float AS pendiente,
              COALESCE((
                SELECT SUM(c.monto_neto - COALESCE((
                         SELECT SUM(pa.monto) FROM pago_aplicaciones pa
                          WHERE pa.cargo_id = c.id AND pa.eliminado_en IS NULL), 0)) FROM cargos c
                 JOIN matriculas mat ON mat.id = c.matricula_id
                 JOIN anios_lectivos an ON an.id = mat.anio_lectivo_id
                 WHERE date_trunc('month', c.vence_en)::date = m.mes
                   AND an.institucion_id = $1
                   AND c.estado = 'vencido'
                   AND c.eliminado_en IS NULL), 0)::float AS vencido
         FROM meses m
         LEFT JOIN recaudacion r ON r.mes = m.mes
        ORDER BY m.mes`,
      [institucionId],
    );
  }

  /**
   * Refresca las vistas.
   *
   * `CONCURRENTLY` para no bloquear la lectura: sin eso, el tablero se quedaría
   * en blanco cada vez que alguien registra un pago.
   */
  async refrescarVistas(): Promise<void> {
    for (const vista of [
      'mv_recaudacion_mensual',
      'mv_deuda_por_matricula',
      'mv_ocupacion_aulas',
    ]) {
      await this.bd.consultar(
        `REFRESH MATERIALIZED VIEW CONCURRENTLY ${vista}`,
      );
    }
  }
}

/**
 * Refresca los tableros cuando cambia algo que muestran.
 *
 * Por evento y no por temporizador: así el tablero refleja el pago recién
 * registrado en lugar de esperar al siguiente barrido, y no se gasta trabajo
 * refrescando vistas que nadie ha invalidado.
 */
@Injectable()
@ManejaEventos()
export class RefrescoTableroManejador implements ManejadorEvento {
  private readonly log = new Logger('Tableros');

  readonly atiende: readonly TipoEvento[] = [
    EVENTOS.PagoRegistrado,
    EVENTOS.PagoAnulado,
    EVENTOS.CargoGenerado,
    EVENTOS.CargoActualizado,
    EVENTOS.BecaAsignada,
    EVENTOS.BecaCerrada,
    EVENTOS.BecaActualizada,
    EVENTOS.CargosVencidosMarcados,
    EVENTOS.MatriculaConfirmada,
  ];

  constructor(
    private readonly reportes: ReportesService,
    private readonly cache: CacheService,
    private readonly uow: UnidadDeTrabajo,
  ) {}

  async manejar(evento: EventoDominio): Promise<void> {
    try {
      /* Corre dentro de la transacción del despachador: con su propio punto
         de guardado, un fallo del refresco no la deja abortada y el evento se
         publica igual. Atrapar el error no bastaba para eso. */
      await this.uow.aislarFallo(() => this.reportes.refrescarVistas());
      await this.cache.invalidar('cifras.movidas', { tablero: ID_UNICO });
    } catch (error) {
      /* Un tablero desactualizado no debe atascar la cola ni impedir que los
         demás consumidores del evento hagan su trabajo. */
      this.log.warn(
        `No se pudo refrescar tras ${evento.tipo}: ${(error as Error).message}`,
      );
    }
  }
}
