import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CATALOGO, PLANES_EN_LINEA } from './catalogo';
import { CompraDto } from './compras';

const buena = {
  plan: 'anual',
  institucion: 'Colegio San Martín',
  tipo: 'colegio',
  telefono: '+51 987654321',
  conRuc: false,
  aceptaTerminos: true,
};
const fallos = (datos: object) =>
  validateSync(plainToInstance(CompraDto, datos), { whitelist: true, forbidNonWhitelisted: true }).map(
    (e) => e.property,
  );

describe('compra en línea', () => {
  it('acepta lo mínimo y exige RUC y razón social solo si los pide', () => {
    expect(fallos(buena)).toEqual([]);
    expect(fallos({ ...buena, conRuc: true })).toEqual(expect.arrayContaining(['ruc', 'razonSocial']));
    expect(fallos({ ...buena, conRuc: true, ruc: '20100070970', razonSocial: 'Colegio SAC' })).toEqual([]);
  });

  it('no deja poner el precio ni comprar un plan que no está en el catálogo', () => {
    expect(fallos({ ...buena, monto: 1 })).toEqual(['monto']);
    expect(fallos({ ...buena, plan: 'personalizado' })).toEqual(['plan']);
    expect(fallos({ ...buena, plan: '__proto__' })).toEqual(['plan']);
    expect(fallos({ ...buena, aceptaTerminos: false })).toEqual(['aceptaTerminos']);
  });

  it('la landing anuncia el mismo precio que se cobra', () => {
    const landing = readFileSync(join(__dirname, '../../../landing/src/planes.ts'), 'utf8');
    for (const clave of PLANES_EN_LINEA)
      expect(landing).toContain(`clave: '${clave}', monto: ${CATALOGO[clave].monto},`);
  });
});
