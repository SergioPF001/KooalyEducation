import { portalMovilDe } from './roles';

describe('portalMovilDe', () => {
  it.each([
    [['alumno'], 'alumno'],
    [['apoderado'], 'apoderado'],
    [['docente'], 'docente'],
  ] as const)('%j entra como %s', (roles, portal) => {
    expect(portalMovilDe(roles)).toBe(portal);
  });

  it('la cuenta de trabajo gana: docente que además es apoderado entra como docente', () => {
    expect(portalMovilDe(['apoderado', 'docente'])).toBe('docente');
  });

  it('apoderado que además es alumno entra como apoderado', () => {
    expect(portalMovilDe(['alumno', 'apoderado'])).toBe('apoderado');
  });

  it('el subdirector que dicta entra como docente y nunca ve el panel', () => {
    expect(portalMovilDe(['admin', 'docente'])).toBe('docente');
  });

  it.each([[['admin']], [['superadmin', 'secretaria']], [[]]])('%j no tiene app', (roles) => {
    expect(portalMovilDe(roles)).toBeNull();
  });

  it('distingue mayúsculas: un rol mal escrito no da acceso', () => {
    expect(portalMovilDe(['Docente'])).toBeNull();
  });
});
