jest.mock('sanitize-html', () => {
  const { createRequire } = process.getBuiltinModule('node:module');
  return createRequire(__filename)('sanitize-html');
});

import { ConfiguracionInstitucionalService } from './configuracion.service';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { Publicador } from '../../../shared/eventos/publicador.service';
import type { Actor } from '../../../shared/autorizacion/actor';

describe('validación del logo para modo oscuro', () => {
  const actor = { usuarioId: 'admin', institucionId: 'colegio' } as Actor;
  const actual = { logoArchivoId: 'claro', logoOscuroArchivoId: null };
  let uno: jest.Mock;
  let ejecutar: jest.Mock;
  let servicio: ConfiguracionInstitucionalService;

  beforeEach(() => {
    uno = jest.fn().mockResolvedValueOnce(actual);
    ejecutar = jest.fn();
    servicio = new ConfiguracionInstitucionalService(
      { uno } as unknown as BaseDeDatos,
      { ejecutar } as unknown as UnidadDeTrabajo,
      {} as Publicador,
    );
  });

  it('impide publicar como logo oscuro el archivo privado de otra persona', async () => {
    uno.mockResolvedValueOnce({ mime: 'image/png', subidoPor: 'otro-usuario' });
    await expect(servicio.editar(actor, { logoOscuroArchivoId: 'privado' })).rejects.toThrow();
    expect(ejecutar).not.toHaveBeenCalled();
  });

  it('rechaza archivos que no sean imágenes admitidas antes de guardar cambios', async () => {
    uno.mockResolvedValueOnce({ mime: 'application/pdf', subidoPor: actor.usuarioId });
    await expect(servicio.editar(actor, { logoOscuroArchivoId: 'documento' })).rejects.toThrow('PNG o JPG');
    expect(ejecutar).not.toHaveBeenCalled();
  });

  it('permite restaurar el blanco automático sin exigir otro archivo', async () => {
    uno.mockResolvedValueOnce(actual);
    await expect(servicio.editar(actor, { logoOscuroArchivoId: null })).resolves.toEqual(actual);
    expect(uno).toHaveBeenCalledTimes(2);
    expect(ejecutar).toHaveBeenCalledTimes(1);
  });

  it.each([
    { horaEntrada: '08:00' },
    { horaEntrada: '25:00', horaSalida: '15:00' },
    { horaEntrada: '08:00', horaSalida: '08:00' },
    { horaEntrada: '08:00', horaSalida: '07:00' },
    { horaEntrada: null, horaSalida: '15:00' },
  ])('rechaza horarios incompletos o inválidos: %j', async (horario) => {
    await expect(servicio.editar(actor, horario)).rejects.toThrow('ambas horas');
    expect(ejecutar).not.toHaveBeenCalled();
  });

  it('acepta guardar las dos horas de la jornada juntas', async () => {
    uno.mockResolvedValueOnce(actual);
    await expect(servicio.editar(actor, { horaEntrada: '07:45', horaSalida: '15:00' })).resolves.toEqual(actual);
    expect(ejecutar).toHaveBeenCalledTimes(1);
  });
});
