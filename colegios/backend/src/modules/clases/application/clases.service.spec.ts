import type { Actor } from '../../../shared/autorizacion/actor';
import type { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { Publicador } from '../../../shared/eventos/publicador.service';
import type { ClaseEnVivo } from '../infrastructure/entities/clase-en-vivo.entity';
import {
  ErrorGoogle,
  type GoogleCalendarService,
} from '../infrastructure/google-calendar.service';
import { ClasesService } from './clases.service';
import type { GoogleWorkspaceService } from './google-workspace.service';

const actor = {
  usuarioId: 'u-docente',
  institucionId: 'colegio-1',
} as unknown as Actor;

function armar(organizador: string | null) {
  const uno = jest
    .fn()
    /* No hay clase vigente. */
    .mockResolvedValueOnce(null)
    /* La asignación. */
    .mockResolvedValueOnce({
      curso: 'Matemática',
      aula: '3.° A',
      termina_bloque: null,
    })
    /* El docente de la asignación. */
    .mockResolvedValueOnce({ email: 'ana@colegio.edu.pe' });
  const guardadas: ClaseEnVivo[] = [];
  const save = jest.fn((c: ClaseEnVivo) => {
    guardadas.push(c);
    return Promise.resolve(c);
  });
  const google = {
    crearReunion: jest.fn(),
    eliminarEvento: jest.fn(),
    respaldoDisponible: true,
  };
  const workspace = {
    organizadorPara: jest.fn().mockResolvedValue(organizador),
    registrarFallo: jest.fn().mockResolvedValue(undefined),
    registrarExito: jest.fn().mockResolvedValue(undefined),
  };
  const servicio = new ClasesService(
    {
      uno,
      consultar: jest.fn().mockResolvedValue([]),
    } as unknown as BaseDeDatos,
    {
      ejecutar: (fn: (g: unknown) => Promise<unknown>) =>
        fn({ getRepository: () => ({ save }) }),
    } as unknown as UnidadDeTrabajo,
    {
      publicar: jest.fn().mockResolvedValue(undefined),
    } as unknown as Publicador,
    {
      exigirAccesoAsignacion: jest.fn().mockResolvedValue(undefined),
    } as unknown as AlcanceService,
    google as unknown as GoogleCalendarService,
    workspace as unknown as GoogleWorkspaceService,
  );
  return { servicio, google, workspace, guardadas };
}

const reunion = {
  eventoId: 'evento-1',
  meetUrl: 'https://meet.google.com/abc-defg-hij',
};

describe('ClasesService.crear con Google Workspace', () => {
  it('con el colegio conectado, la reunión va en el calendario del docente', async () => {
    const { servicio, google, workspace, guardadas } =
      armar('ana@colegio.edu.pe');
    google.crearReunion.mockResolvedValue(reunion);
    await servicio.crear(actor, { asignacionId: 'asig-1' });
    expect(workspace.organizadorPara).toHaveBeenCalledWith(
      'colegio-1',
      'ana@colegio.edu.pe',
    );
    expect(google.crearReunion).toHaveBeenCalledWith(
      expect.any(Object),
      'ana@colegio.edu.pe',
    );
    expect(guardadas[0].googleOrganizador).toBe('ana@colegio.edu.pe');
    expect(workspace.registrarExito).toHaveBeenCalledWith('colegio-1');
  });

  it('sin conectar, va con la cuenta de Kooaly como hasta ahora', async () => {
    const { servicio, google, guardadas } = armar(null);
    google.crearReunion.mockResolvedValue(reunion);
    await servicio.crear(actor, { asignacionId: 'asig-1' });
    expect(google.crearReunion).toHaveBeenCalledTimes(1);
    expect(google.crearReunion.mock.calls[0]).toHaveLength(1);
    expect(guardadas[0].googleOrganizador).toBeNull();
  });

  it('si el Workspace del colegio falla, la clase sale con la cuenta de Kooaly y el colegio ve el aviso', async () => {
    const { servicio, google, workspace, guardadas } =
      armar('ana@colegio.edu.pe');
    google.crearReunion
      .mockRejectedValueOnce(
        new ErrorGoogle(
          'No se pudo crear la reunión en Google Meet.',
          Object.assign(new Error('x'), {
            response: { status: 401, data: { error: 'unauthorized_client' } },
          }),
        ),
      )
      .mockResolvedValueOnce(reunion);
    const clase = await servicio.crear(actor, { asignacionId: 'asig-1' });
    expect(clase.meetUrl).toBe(reunion.meetUrl);
    expect(google.crearReunion).toHaveBeenCalledTimes(2);
    expect(workspace.registrarFallo).toHaveBeenCalledWith(
      'colegio-1',
      expect.stringMatching(/autorización de Kooaly/),
    );
    expect(guardadas[0].googleOrganizador).toBeNull();
  });
});
