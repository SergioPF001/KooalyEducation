import {
  DatosInvalidos,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import {
  clasificarErrorGoogle,
  esDelDominio,
  normalizarDominio,
} from './google-workspace.reglas';

describe('normalizarDominio', () => {
  it('limpia lo que se suele pegar: mayúsculas, @, un correo o una URL', () => {
    expect(normalizarDominio('  Colegio.EDU.pe ')).toBe('colegio.edu.pe');
    expect(normalizarDominio('@colegio.edu.pe')).toBe('colegio.edu.pe');
    expect(normalizarDominio('ana.torres@colegio.edu.pe')).toBe(
      'colegio.edu.pe',
    );
    expect(normalizarDominio('https://colegio.edu.pe/inicio')).toBe(
      'colegio.edu.pe',
    );
  });

  it('rechaza lo que no es un dominio', () => {
    expect(() => normalizarDominio('colegio')).toThrow(DatosInvalidos);
    expect(() => normalizarDominio('mi colegio.pe')).toThrow(DatosInvalidos);
  });

  it('rechaza los correos gratuitos: no son un Workspace', () => {
    expect(() => normalizarDominio('gmail.com')).toThrow(ReglaViolada);
    expect(() => normalizarDominio('docente@outlook.com')).toThrow(
      ReglaViolada,
    );
  });
});

describe('esDelDominio', () => {
  it('solo el dominio exacto, sin subdominios ni parecidos', () => {
    expect(esDelDominio('Ana@Colegio.edu.pe', 'colegio.edu.pe')).toBe(true);
    expect(esDelDominio('ana@alumnos.colegio.edu.pe', 'colegio.edu.pe')).toBe(
      false,
    );
    expect(esDelDominio('ana@otrocolegio.edu.pe', 'colegio.edu.pe')).toBe(
      false,
    );
  });
});

describe('clasificarErrorGoogle', () => {
  const deGoogle = (status: number, data: unknown) =>
    Object.assign(new Error('Request failed'), { response: { status, data } });

  it('la delegación sin autorizar en la consola del colegio', () => {
    const r = clasificarErrorGoogle(
      deGoogle(401, {
        error: 'unauthorized_client',
        error_description:
          'Client is unauthorized to retrieve access tokens using this method, or client not authorized for any of the scopes requested.',
      }),
    );
    expect(r.motivo).toBe('sin-autorizacion');
    expect(r.mensaje).toMatch(/ID de cliente/);
  });

  it('un correo que no existe en el dominio', () => {
    const r = clasificarErrorGoogle(
      deGoogle(400, {
        error: 'invalid_grant',
        error_description: 'Invalid email or User ID',
      }),
    );
    expect(r.motivo).toBe('usuario-no-existe');
  });

  it('la API apagada en el proyecto de Kooaly', () => {
    const r = clasificarErrorGoogle(
      deGoogle(403, {
        error: {
          status: 'PERMISSION_DENIED',
          message:
            'Google Calendar API has not been used in project 123 before or it is disabled.',
        },
      }),
    );
    expect(r.motivo).toBe('api-deshabilitada');
  });

  it('el evento sin enlace de Meet', () => {
    expect(
      clasificarErrorGoogle(new Error('SIN_MEET: sin enlace')).motivo,
    ).toBe('sin-meet');
  });

  it('lo demás, con el detalle recortado', () => {
    const r = clasificarErrorGoogle(new Error('algo raro'));
    expect(r.motivo).toBe('desconocido');
    expect(r.mensaje).toContain('algo raro');
  });
});
