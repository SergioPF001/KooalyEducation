import { resumirDia } from './asistencia.service';

/**
 * La asistencia se toma por clase y el panel la mira por día, así que hay una
 * regla que decide qué significa un día entero. Vale la pena fijarla: es la
 * que separa «faltó» de «se perdió una clase», y de ella salen los partes que
 * ve la familia.
 */
describe('resumirDia', () => {
  it('sin marcas, nadie pasó lista', () => {
    expect(resumirDia([])).toBe('sin-registro');
  });

  it('presente si estuvo en todas', () => {
    expect(resumirDia(['asistio', 'asistio', 'asistio'])).toBe('asistio');
  });

  it('falta si no apareció en ninguna', () => {
    expect(resumirDia(['falta', 'falta'])).toBe('falta');
  });

  it('tardanza si llegó tarde a alguna y no faltó a ninguna', () => {
    expect(resumirDia(['asistio', 'tardanza', 'asistio'])).toBe('tardanza');
  });

  /*
   * El caso que motiva que exista `parcial`: vino al colegio pero se perdió
   * clases. Darlo por asistido taparía la ausencia y darlo por falta seria
   * falso, y las dos cosas aparecen en el parte que lee el apoderado.
   */
  it('parcial si vino pero se perdió alguna clase', () => {
    expect(resumirDia(['asistio', 'falta', 'asistio'])).toBe('parcial');
  });

  it('la falta pesa más que la tardanza en el mismo día', () => {
    expect(resumirDia(['tardanza', 'falta'])).toBe('parcial');
  });

  it('justificado solo si lo está el día entero', () => {
    expect(resumirDia(['justificado', 'justificado'])).toBe('justificado');
    /* Con una falta sin justificar, el día sigue contando como falta. */
    expect(resumirDia(['justificado', 'falta'])).toBe('falta');
  });
});
