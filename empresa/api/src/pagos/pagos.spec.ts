import 'reflect-metadata';
import { createHmac } from 'node:crypto';
import { rucValido } from '../solicitudes/solicitud.dto';
import { firmaValida, leerRespuesta } from './pagos.service';

describe('rucValido', () => {
  it('acepta RUC reales y rechaza uno inventado', () => {
    expect(rucValido('20131312955')).toBe(true); // SUNAT
    expect(rucValido('20100047218')).toBe(true); // BCP
    expect(rucValido('10456789011')).toBe(false);
  });

  it('rechaza dígito verificador, prefijo o largo incorrectos', () => {
    expect(rucValido('20131312956')).toBe(false);
    expect(rucValido('30131312955')).toBe(false);
    expect(rucValido('2013131295')).toBe(false);
    expect(rucValido('2013131295a')).toBe(false);
  });
});

describe('firma de Izipay', () => {
  const respuesta = JSON.stringify({
    orderStatus: 'PAID',
    orderDetails: { orderId: 'abc', orderTotalAmount: 40000, orderCurrency: 'PEN' },
  });
  const firmar = (clave: string) => createHmac('sha256', clave).update(respuesta, 'utf8').digest('hex');

  it('valida solo con la clave correcta', () => {
    expect(firmaValida(respuesta, firmar('clave-hmac'), 'clave-hmac')).toBe(true);
    expect(firmaValida(respuesta, firmar('otra'), 'clave-hmac')).toBe(false);
  });

  it('sin clave configurada nunca valida', () => {
    expect(firmaValida(respuesta, firmar(''), '')).toBe(false);
  });

  it('rechaza cuerpos sin firma, con firma mal formada o sin orden', () => {
    expect(() => leerRespuesta({ 'kr-answer': respuesta })).toThrow();
    expect(() => leerRespuesta({ 'kr-answer': respuesta, 'kr-hash': 'xyz' })).toThrow();
    expect(() => leerRespuesta({ 'kr-answer': '{}', 'kr-hash': firmar('k') })).toThrow();
    expect(
      leerRespuesta({ 'kr-answer': respuesta, 'kr-hash': firmar('k') }).respuesta.orderDetails?.orderId,
    ).toBe('abc');
  });
});
