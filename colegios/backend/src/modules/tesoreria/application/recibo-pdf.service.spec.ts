import { PDFDocument } from 'pdf-lib';
import { NoEncontrado } from '../../../shared/common/errores/errores-dominio';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { AlmacenArchivos } from '../../archivos/domain/almacen';
import { ReciboPdfService } from './recibo-pdf.service';

const fila = {
  codigo: 'B001-000231',
  tipo: 'boleta',
  emitidoEn: new Date('2026-10-28T15:00:00Z'),
  pagadoEn: new Date('2026-10-28T14:55:00Z'),
  monto: '450.00',
  referencia: 'OP-883421',
  medio: 'Tarjeta',
  alumno: 'Valeria Quispe Rojas',
  alumnoEmail: 'valeria@colegio.test',
  alumnoTelefono: null,
  alumnoDocumento: null,
  alumnoDireccion: null,
  aula: '3.° A',
  ciclo: 2026,
  institucion: 'Colegio San José de Ñaña',
  codigoModular: '0123456',
  ruc: '20123456789',
  direccionFiscal: 'Av. Los Próceres 123, Lima',
  pais: 'Perú',
  correoSoporte: 'tesoreria@colegio.test',
  telefonoSoporte: '+51 999 888 777',
  concepto: 'Pensión de octubre',
  anulado: false,
  logoClave: null,
  logoMime: null,
};

function servicio(resultado: Record<string, unknown> | null) {
  const uno = jest.fn().mockResolvedValue(resultado);
  const leer = jest.fn();
  return {
    uno,
    pdf: new ReciboPdfService(
      { uno } as unknown as BaseDeDatos,
      { leer } as unknown as AlmacenArchivos,
    ),
  };
}

describe('ReciboPdfService', () => {
  it('compone el comprobante en una página A4, con su número', async () => {
    const { pdf, uno } = servicio(fila);
    const { nombre, contenido } = await pdf.crear(
      'id-comprobante',
      'id-colegio',
    );

    expect(nombre).toBe('boleta-B001-000231.pdf');
    const documento = await PDFDocument.load(contenido);
    expect(documento.getPageCount()).toBe(1);
    expect(documento.getTitle()).toBe('Comprobante B001-000231');
    const { width, height } = documento.getPage(0).getSize();
    expect([Math.round(width), Math.round(height)]).toEqual([595, 842]);
    /* La institución va en la consulta: un id de otro colegio no encuentra nada. */
    expect(uno).toHaveBeenCalledWith(expect.any(String), [
      'id-comprobante',
      'id-colegio',
    ]);
  });

  it('compone también el anulado y el que no tiene datos opcionales', async () => {
    const { pdf } = servicio({
      ...fila,
      anulado: true,
      referencia: null,
      ruc: null,
      codigoModular: null,
      correoSoporte: null,
      telefonoSoporte: null,
      concepto: null,
    });
    const { contenido } = await pdf.crear('id-comprobante', 'id-colegio');
    expect((await PDFDocument.load(contenido)).getPageCount()).toBe(1);
  });

  it('no encuentra el comprobante de otro colegio', async () => {
    const { pdf } = servicio(null);
    await expect(
      pdf.crear('id-comprobante', 'otro-colegio'),
    ).rejects.toBeInstanceOf(NoEncontrado);
  });
});
