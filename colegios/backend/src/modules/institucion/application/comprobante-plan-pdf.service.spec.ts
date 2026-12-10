import { PDFDocument } from 'pdf-lib';
import { NoEncontrado } from '../../../shared/common/errores/errores-dominio';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import { ComprobantePlanPdfService } from './comprobante-plan-pdf.service';

const fila = {
  codigo: 'KO-000001',
  plan: 'anual',
  concepto: 'Suscripción a Kooaly · Plan Anual',
  periodoDesde: '01/03/2026',
  periodoHasta: '28/02/2027',
  monto: '4000.00',
  moneda: 'PEN',
  medio: 'Transferencia',
  referencia: 'OP-1234',
  pagadoEn: new Date('2026-03-02T17:00:00Z'),
  anulado: false,
  colegio: 'Colegio San José de Ñaña',
  ruc: '20123456789',
  direccionFiscal: 'Av. Los Próceres 123, Lima',
  pais: 'Perú',
};

function servicio(resultado: Record<string, unknown> | null) {
  const uno = jest.fn().mockResolvedValue(resultado);
  return {
    uno,
    pdf: new ComprobantePlanPdfService({ uno } as unknown as BaseDeDatos),
  };
}

describe('ComprobantePlanPdfService', () => {
  it('compone un PDF de una página con el número del comprobante', async () => {
    const { pdf, uno } = servicio(fila);
    const { nombre, contenido } = await pdf.crear('id-pago', 'id-colegio');

    expect(nombre).toBe('comprobante-KO-000001.pdf');
    const documento = await PDFDocument.load(contenido);
    expect(documento.getPageCount()).toBe(1);
    expect(documento.getTitle()).toBe('Comprobante KO-000001');
    /* El colegio va en la consulta: un id de otro colegio no encuentra nada. */
    expect(uno).toHaveBeenCalledWith(expect.any(String), [
      'id-pago',
      'id-colegio',
    ]);
  });

  it('sigue componiendo el comprobante anulado, con su sello', async () => {
    const { pdf } = servicio({
      ...fila,
      anulado: true,
      referencia: null,
      ruc: null,
    });
    const { contenido } = await pdf.crear('id-pago', 'id-colegio');
    expect((await PDFDocument.load(contenido)).getPageCount()).toBe(1);
  });

  it('no encuentra el pago de otro colegio', async () => {
    const { pdf } = servicio(null);
    await expect(pdf.crear('id-pago', 'otro-colegio')).rejects.toBeInstanceOf(
      NoEncontrado,
    );
  });
});
