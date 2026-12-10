import { BienvenidaAlumnoService, type RespuestasBienvenida } from './bienvenida.service';
import type { Actor } from '../../../shared/autorizacion/actor';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { ProgramacionService } from '../../programacion/application/programacion.service';

describe('bienvenida única del alumno, compartida por web y móvil', () => {
  const actor = { usuarioId: 'cuenta', institucionId: 'colegio', alumnoId: 'alumno', roles: ['alumno'] } as Actor;
  const completas: RespuestasBienvenida = { nivel: 'intermedio', horasSemanales: 8, formaAprender: 'practica', rama: 'ingenieria', cursoFavoritoId: 'curso-propio', perfilEstudio: 'curioso' };
  let fila: { respuestas: Partial<RespuestasBienvenida>; paso: number; completadoEn: string | null } | null;
  let query: jest.Mock;
  let cursos: jest.Mock;
  let servicio: BienvenidaAlumnoService;

  beforeEach(() => {
    fila = null;
    cursos = jest.fn().mockResolvedValue([{ cursoId: 'curso-propio', curso: 'Matemática', area: 'Ciencias' }]);
    query = jest.fn(async (sql: string, args: unknown[]) => {
      if (sql.includes('SELECT u.id')) return [{ id: actor.usuarioId }];
      fila = { respuestas: JSON.parse(args[3] as string), paso: args[4] as number, completadoEn: args[5] ? '2026-11-05T12:00:00Z' : null };
      return [];
    });
    servicio = new BienvenidaAlumnoService(
      { uno: jest.fn(async () => fila) } as unknown as BaseDeDatos,
      { ejecutar: async (fn: (gestor: { query: jest.Mock }) => unknown) => fn({ query }) } as unknown as UnidadDeTrabajo,
      { cursosDeAlumno: cursos } as unknown as ProgramacionService,
    );
  });

  it('solo permite responder a la cuenta de estudiante autenticada', async () => {
    await expect(servicio.estado({ ...actor, alumnoId: null, roles: ['docente'] })).rejects.toThrow();
    await expect(servicio.guardar({ ...actor, roles: ['admin'] }, { respuestas: {}, paso: 0 })).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('ofrece seis preguntas y solo los cursos realmente matriculados', async () => {
    const estado = await servicio.estado(actor);
    expect(estado.completada).toBe(false);
    expect(estado.preguntas).toHaveLength(6);
    expect(estado.preguntas[4].opciones).toEqual([{ valor: 'curso-propio', etiqueta: 'Matemática', detalle: 'Ciencias' }]);
    expect(cursos).toHaveBeenCalledWith(actor.alumnoId);
  });
  it('retoma en otro dispositivo las respuestas y el paso guardados', async () => {
    await servicio.guardar(actor, { respuestas: { nivel: 'basico' }, paso: 2 });
    await servicio.guardar(actor, { respuestas: { horasSemanales: 10 }, paso: 3 });
    const enOtroDispositivo = await servicio.estado(actor);
    expect(enOtroDispositivo).toMatchObject({ completada: false, paso: 3, respuestas: { nivel: 'basico', horasSemanales: 10 } });
  });
  it('no marca la encuesta como completada cuando faltan respuestas', async () => {
    await expect(servicio.guardar(actor, { respuestas: { nivel: 'avanzado' }, paso: 6, finalizar: true })).rejects.toThrow('seis preguntas');
    expect(fila).toBeNull();
  });
  it('rechaza cursos de otros alumnos y horas fuera del rango', async () => {
    await expect(servicio.guardar(actor, { respuestas: { cursoFavoritoId: 'otro-curso' }, paso: 6 })).rejects.toThrow();
    await expect(servicio.guardar(actor, { respuestas: { horasSemanales: 99 }, paso: 3 })).rejects.toThrow();
    expect(fila).toBeNull();
  });
  it('finaliza una vez y los envíos posteriores no sobrescriben la respuesta original', async () => {
    const primera = await servicio.guardar(actor, { respuestas: completas, paso: 6, finalizar: true });
    expect(primera.completada).toBe(true);
    const repetida = await servicio.guardar(actor, { respuestas: { nivel: 'basico' }, paso: 1 });
    expect(repetida.completada).toBe(true);
    expect(repetida.respuestas).toEqual(completas);
    expect(repetida.preguntas).toEqual([]);
    expect(query.mock.calls.filter(([sql]) => sql.includes('INSERT INTO'))).toHaveLength(1);
  });
  it('permite terminar sin inventar cursos si el colegio todavía no matriculó al alumno', async () => {
    cursos.mockResolvedValue([]);
    const resultado = await servicio.guardar(actor, { respuestas: { ...completas, cursoFavoritoId: null }, paso: 6, finalizar: true });
    expect(resultado.completada).toBe(true);
    expect(resultado.respuestas.cursoFavoritoId).toBeNull();
  });
});
