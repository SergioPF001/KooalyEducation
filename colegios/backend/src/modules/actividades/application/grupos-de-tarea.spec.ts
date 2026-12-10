import { grupoDeAlumno, gruposDeTarea, validarGrupos } from './grupos-de-tarea';

const grupos = [
  { id: 'g1', nombre: 'Equipo 1', liderAlumnoId: 'a1', alumnoIds: ['a1', 'a2'] },
  { id: 'g2', nombre: 'Equipo 2', liderAlumnoId: 'a3', alumnoIds: ['a3'] },
];

describe('grupos de una tarea', () => {
  it('lee los equipos y encuentra al integrante sin confundir grupos', () => {
    const definidos = gruposDeTarea([{ configuracion: { grupal: true, grupos } }]);
    expect(definidos).toEqual(grupos);
    expect(grupoDeAlumno(definidos, 'a2')?.id).toBe('g1');
    expect(grupoDeAlumno(definidos, 'a3')?.id).toBe('g2');
    expect(grupoDeAlumno(definidos, 'a4')).toBeNull();
  });

  it('mantiene legibles las tareas antiguas cuya marca grupal no tenía equipos', () => {
    expect(gruposDeTarea([{ configuracion: { grupal: true } }])).toBeNull();
    expect(gruposDeTarea([{ configuracion: { grupal: false, grupos } }])).toBeNull();
  });

  it('exige cubrir la matrícula exactamente una vez y elegir un líder del grupo', () => {
    expect(() => validarGrupos(grupos, ['a1', 'a2', 'a3'])).not.toThrow();
    expect(() => validarGrupos(grupos, ['a1', 'a2', 'a3', 'a4'])).toThrow('Asigna a todos');
    expect(() => validarGrupos([{ ...grupos[0], alumnoIds: ['a1', 'a2', 'a3'] }, grupos[1]], ['a1', 'a2', 'a3'])).toThrow('solo grupo');
    expect(() => validarGrupos([{ ...grupos[0], liderAlumnoId: 'a3' }, grupos[1]], ['a1', 'a2', 'a3'])).toThrow('líder');
  });
});
