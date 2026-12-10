import { interpretarRango } from './rango';

/**
 * La cabecera `Range` decide qué bytes salen del disco. Un error aquí no da
 * un fallo visible: da un PDF que el visor no sabe armar, o una descarga que
 * repite o se salta un trozo.
 */
describe('rango de descarga', () => {
  it('sin cabecera sirve el archivo entero', () => {
    expect(interpretarRango(undefined, 1000)).toEqual({ tipo: 'completo' });
  });

  it('lee un tramo cerrado con los dos extremos incluidos', () => {
    expect(interpretarRango('bytes=0-99', 1000)).toEqual({
      tipo: 'tramo',
      tramo: { inicio: 0, fin: 99 },
    });
  });

  it('un tramo abierto llega hasta el último byte', () => {
    expect(interpretarRango('bytes=900-', 1000)).toEqual({
      tipo: 'tramo',
      tramo: { inicio: 900, fin: 999 },
    });
  });

  it('recorta el final que se pasa del archivo', () => {
    // pdf.js pide tramos de tamaño fijo, y el último casi nunca cabe justo.
    expect(interpretarRango('bytes=990-5000', 1000)).toEqual({
      tipo: 'tramo',
      tramo: { inicio: 990, fin: 999 },
    });
  });

  it('«bytes=-100» son los últimos cien', () => {
    expect(interpretarRango('bytes=-100', 1000)).toEqual({
      tipo: 'tramo',
      tramo: { inicio: 900, fin: 999 },
    });
  });

  it('una cola más larga que el archivo lo cubre entero', () => {
    expect(interpretarRango('bytes=-5000', 1000)).toEqual({
      tipo: 'tramo',
      tramo: { inicio: 0, fin: 999 },
    });
  });

  it('empezar después del final no se puede servir', () => {
    expect(interpretarRango('bytes=1000-', 1000)).toEqual({
      tipo: 'insatisfacible',
    });
    expect(interpretarRango('bytes=-0', 1000)).toEqual({
      tipo: 'insatisfacible',
    });
  });

  it('varios tramos, otra unidad o un tramo al revés se ignoran', () => {
    expect(interpretarRango('bytes=0-1,5-6', 1000)).toEqual({
      tipo: 'completo',
    });
    expect(interpretarRango('items=0-1', 1000)).toEqual({ tipo: 'completo' });
    expect(interpretarRango('bytes=50-10', 1000)).toEqual({
      tipo: 'completo',
    });
  });
});
