import { Inject, Injectable } from '@nestjs/common';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import type { PlanInstitucion } from '../infrastructure/entities/catalogo.entity';

/** Un pago del colegio a Kooaly, con lo que hace falta para listarlo. */
export interface ComprobantePlan {
  id: string;
  /** Número del comprobante: `KO-000001`. */
  codigo: string;
  plan: PlanInstitucion;
  concepto: string;
  /** Fechas sin hora (`AAAA-MM-DD`): el periodo que cubre el pago. */
  periodoDesde: string;
  periodoHasta: string;
  /** Decimal como texto, igual que los montos de tesorería. */
  monto: string;
  moneda: string;
  medio: string;
  referencia: string | null;
  pagadoEn: string;
  anulado: boolean;
}

export interface ResumenFacturacion {
  /** Hasta cuándo cubre el último pago vigente; nulo si no hay ninguno. */
  vigenteHasta: string | null;
  /** Del más reciente al más antiguo. */
  comprobantes: ComprobantePlan[];
}

/** Lo que se lista: un colegio paga una vez al mes como mucho. */
const LIMITE = 36;

/** El código que se imprime, armado del correlativo de la tabla. */
export const CODIGO_PAGO_PLAN = `'KO-' || lpad(numero::text, 6, '0')`;

/**
 * Los pagos del colegio a Kooaly por su plan.
 *
 * Solo lectura: los registra Kooaly con `npm run facturacion`. El colegio
 * los consulta y descarga en Facturación.
 */
@Injectable()
export class FacturacionService {
  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  async resumen(institucionId: string): Promise<ResumenFacturacion> {
    const comprobantes = await this.bd.consultar<ComprobantePlan>(
      `SELECT id, ${CODIGO_PAGO_PLAN} AS codigo, plan, concepto,
              to_char(periodo_desde, 'YYYY-MM-DD') AS "periodoDesde",
              to_char(periodo_hasta, 'YYYY-MM-DD') AS "periodoHasta",
              monto::text AS monto, moneda, medio, referencia,
              pagado_en AS "pagadoEn", anulado_en IS NOT NULL AS anulado
         FROM pagos_plan
        WHERE institucion_id = $1 AND eliminado_en IS NULL
        ORDER BY pagado_en DESC, numero DESC
        LIMIT ${LIMITE}`,
      [institucionId],
    );
    const vigente = await this.bd.uno<{ hasta: string | null }>(
      `SELECT to_char(max(periodo_hasta), 'YYYY-MM-DD') AS hasta
         FROM pagos_plan
        WHERE institucion_id = $1 AND anulado_en IS NULL AND eliminado_en IS NULL`,
      [institucionId],
    );
    return { vigenteHasta: vigente?.hasta ?? null, comprobantes };
  }
}
