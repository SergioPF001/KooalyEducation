import {
  validarDisenoCredencialQr,
  type DisenoCredencialQr,
} from './diseno-credencial-qr';
import { entradaEstructuralValida } from '../../../shared/seguridad/seguridad-http';

const ejemplo = (): DisenoCredencialQr => ({
  version: 1,
  ancho: 90,
  alto: 125,
  fondo: '#ffffff',
  radio: 4,
  piezas: [
    {
      id: 'qr',
      tipo: 'qr',
      nombre: 'QR de asistencia',
      x: 15,
      y: 30,
      ancho: 60,
      alto: 60,
      visible: true,
      bloqueada: false,
      opacidad: 1,
      color: '#102b46',
      radio: 0,
      campo: 'libre',
      texto: '',
      fuente: 'sans',
      tamano: 10,
      negrita: false,
      alineacion: 'centro',
      imagen: null,
      ajuste: 'contener',
      logoCentro: false,
    },
  ],
});

describe('diseño imprimible de credenciales', () => {
  it('acepta un diseño y permite restaurar el predeterminado', () => {
    expect(validarDisenoCredencialQr(ejemplo())).toEqual(ejemplo());
    expect(validarDisenoCredencialQr(null)).toBeNull();
  });
  it('conserva los diseños anteriores y admite un QR claro sin fondo', () => {
    const d = ejemplo();
    expect(
      validarDisenoCredencialQr(d)?.piezas[0].fondoTransparente,
    ).toBeUndefined();
    Object.assign(d.piezas[0], { fondoTransparente: true, color: '#ffffff' });
    expect(validarDisenoCredencialQr(d)?.piezas[0]).toMatchObject({
      fondoTransparente: true,
      color: '#ffffff',
    });
    d.piezas[0].fondoTransparente = false;
    expect(() => validarDisenoCredencialQr(d)).toThrow('contraste');
  });
  it('valida que la opción de transparencia sea booleana', () => {
    const d = ejemplo();
    Object.assign(d.piezas[0], { fondoTransparente: 'sí' });
    expect(() => validarDisenoCredencialQr(d)).toThrow('inválidos');
  });
  it.each([
    { ancho: 23, alto: 23 },
    { ancho: 60, alto: 30 },
    { visible: false },
    { opacidad: 0.5 },
    { color: '#ffffff' },
    { x: 80 },
  ])('rechaza un QR que no se puede imprimir y escanear: %j', (cambio) => {
    const d = ejemplo();
    Object.assign(d.piezas[0], cambio);
    expect(() => validarDisenoCredencialQr(d)).toThrow();
  });
  it('exige exactamente un QR y limita el documento', () => {
    const d = ejemplo();
    d.piezas.push({ ...d.piezas[0], id: 'otro' });
    expect(() => validarDisenoCredencialQr(d)).toThrow('un QR');
    expect(() =>
      validarDisenoCredencialQr({ ...ejemplo(), contenido: '<script>' }),
    ).toThrow('inválidos');
    expect(() => validarDisenoCredencialQr(undefined)).toThrow();
  });
  it('impide imágenes externas, SVG activo e imágenes falsas', () => {
    for (const imagen of [
      'https://otro.example/foto.png',
      'data:image/svg+xml;base64,PHN2Zy8+',
      'data:image/png;base64,ZmFsc28=',
    ]) {
      const d = ejemplo();
      d.piezas[0].imagen = imagen;
      expect(() => validarDisenoCredencialQr(d)).toThrow('inválidos');
    }
  });
  it('mantiene las imágenes aceptadas dentro del límite estructural HTTP', () => {
    const d = ejemplo();
    const bytes = Buffer.alloc(142_482);
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
    d.piezas.push({
      ...d.piezas[0],
      id: 'imagen',
      tipo: 'imagen',
      imagen: `data:image/png;base64,${bytes.toString('base64')}`,
    });
    const validado = validarDisenoCredencialQr(d);
    expect(entradaEstructuralValida({ diseno: validado })).toBe(true);
    d.piezas[1].imagen += 'AAAA';
    expect(() => validarDisenoCredencialQr(d)).toThrow('inválidos');
  });
  it('rechaza elementos repetidos y fuera del área imprimible', () => {
    const d = ejemplo();
    d.piezas.push({ ...d.piezas[0], tipo: 'texto' });
    expect(() => validarDisenoCredencialQr(d)).toThrow('repetidos');
    d.piezas[1].id = 'texto';
    d.piezas[1].y = 120;
    expect(() => validarDisenoCredencialQr(d)).toThrow('dentro');
  });
});
