import {
  armarPagina,
  codificarCursor,
  decodificarCursor,
  normalizarLimite,
} from './cursor';

describe('paginación por cursor', () => {
  describe('normalizarLimite', () => {
    it('aplica el valor por defecto cuando no se pide nada', () => {
      expect(normalizarLimite()).toBe(30);
    });

    it('acota el límite: un límite abierto es una denegación de servicio', () => {
      expect(normalizarLimite(5_000)).toBe(100);
    });

    it('rechaza valores absurdos en vez de propagarlos a la consulta', () => {
      expect(normalizarLimite(0)).toBe(30);
      expect(normalizarLimite(-10)).toBe(30);
      expect(normalizarLimite(Number.NaN)).toBe(30);
    });
  });

  describe('codificar y decodificar', () => {
    it('conserva instante e identificador', () => {
      const cursor = {
        fecha: new Date('2026-08-14T10:30:00.000Z'),
        id: 'abc-123',
      };
      const vuelta = decodificarCursor(codificarCursor(cursor));

      expect(vuelta?.id).toBe('abc-123');
      expect(vuelta?.fecha.toISOString()).toBe('2026-08-14T10:30:00.000Z');
    });

    it('trata un cursor manipulado como ausente, no como error', () => {
      expect(decodificarCursor('no-es-base64-valido!!')).toBeNull();
      expect(
        decodificarCursor(Buffer.from('sin-separador').toString('base64url')),
      ).toBeNull();
      expect(decodificarCursor(undefined)).toBeNull();
    });

    it('rechaza una fecha inválida aunque la forma sea correcta', () => {
      const falso = Buffer.from('no-es-fecha|id-1', 'utf8').toString(
        'base64url',
      );
      expect(decodificarCursor(falso)).toBeNull();
    });
  });

  describe('armarPagina', () => {
    const aCursor = (f: { id: string; fecha: Date }) => ({
      id: f.id,
      fecha: f.fecha,
    });
    const filas = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        id: `id-${i}`,
        fecha: new Date(2026, 0, 1, 0, 0, i),
      }));

    it('devuelve cursor cuando llega la fila de más', () => {
      // Se piden límite+1 filas: si llega la extra, hay página siguiente.
      const pagina = armarPagina(filas(4), 3, aCursor);

      expect(pagina.datos).toHaveLength(3);
      expect(pagina.siguiente).not.toBeNull();
      expect(decodificarCursor(pagina.siguiente!)?.id).toBe('id-2');
    });

    it('no devuelve cursor cuando no hay más páginas', () => {
      const pagina = armarPagina(filas(3), 3, aCursor);

      expect(pagina.datos).toHaveLength(3);
      expect(pagina.siguiente).toBeNull();
    });

    it('soporta la página vacía sin inventar cursor', () => {
      const pagina = armarPagina([], 3, aCursor);

      expect(pagina.datos).toHaveLength(0);
      expect(pagina.siguiente).toBeNull();
    });
  });
});
