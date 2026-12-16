import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { FormasPagoDto, InformarDto } from './formas-pago';

const validar = (dto: new () => object, datos: object) =>
  validateSync(plainToInstance(dto, datos), { whitelist: true, forbidNonWhitelisted: true });

describe('formas de pago fuera de la pasarela', () => {
  it('acepta números con espacios o guiones y los guarda limpios', () => {
    const datos = {
      yape: { numero: '987 654 321', titular: 'Ana Torres' },
      plin: null,
      cuentas: [
        {
          banco: 'BCP',
          numero: '191-1234567-0-12',
          cci: '002-191-001234567012-55',
          titular: 'Kooaly',
        },
      ],
    };
    expect(validar(FormasPagoDto, datos)).toEqual([]);
    const dto = plainToInstance(FormasPagoDto, datos);
    expect(dto.yape?.numero).toBe('987654321');
    expect(dto.cuentas[0].cci).toBe('00219100123456701255');
  });

  it('rechaza un celular, una cuenta o un CCI mal escritos', () => {
    const cuenta = { banco: 'BCP', numero: '191-1234567-0-12', titular: 'Kooaly' };
    expect(validar(FormasPagoDto, { yape: { numero: '12345', titular: 'Ana' }, cuentas: [] })).not.toEqual(
      [],
    );
    expect(validar(FormasPagoDto, { cuentas: [{ ...cuenta, numero: '<b>1</b>' }] })).not.toEqual([]);
    expect(validar(FormasPagoDto, { cuentas: [{ ...cuenta, cci: '123' }] })).not.toEqual([]);
    expect(validar(FormasPagoDto, { cuentas: [{ ...cuenta, cci: '' }] })).toEqual([]);
  });

  it('el aviso del cliente exige un medio conocido y un número de operación razonable', () => {
    expect(validar(InformarDto, { metodo: 'yape', operacion: ' 0123456 ' })).toEqual([]);
    expect(validar(InformarDto, { metodo: 'izipay', operacion: '0123456' })).not.toEqual([]);
    expect(validar(InformarDto, { metodo: 'yape', operacion: '12' })).not.toEqual([]);
    expect(validar(InformarDto, { metodo: 'yape', operacion: 'a'.repeat(41) })).not.toEqual([]);
  });
});
