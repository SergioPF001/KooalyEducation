import { RecuperacionService } from './recuperacion.service';
import type { Actor } from '../../../shared/autorizacion/actor';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { OtpService } from '../../../shared/correo/otp.service';
import type { AutenticacionService } from './autenticacion.service';
import {
  NoEncontrado,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';

describe('RecuperacionService: aislamiento de solicitudes', () => {
  const actor: Actor = {
    usuarioId: 'admin-a',
    institucionId: 'colegio-a',
    permisos: new Set(['usuario:gestionar']),
    roles: ['admin'],
    alumnoId: null,
    docenteId: null,
    apoderadoId: null,
    superAdmin: false,
  };
  const consultar = jest.fn();
  const ejecutar = jest.fn();
  const servicio = new RecuperacionService(
    { consultar, ejecutar } as unknown as BaseDeDatos,
    {} as UnidadDeTrabajo,
    {} as OtpService,
    {} as AutenticacionService,
  );

  beforeEach(() => {
    consultar.mockReset().mockResolvedValue([]);
    ejecutar.mockReset().mockResolvedValue(1);
  });

  it('lista únicamente solicitudes de usuarios vinculados a la institución del actor', async () => {
    await expect(servicio.pendientes(actor)).resolves.toEqual([]);
    expect(consultar).toHaveBeenCalledWith(
      expect.stringContaining('u.institucion_id = $1'),
      ['colegio-a'],
    );
    expect(consultar).toHaveBeenCalledWith(
      expect.stringContaining('JOIN usuarios u ON u.id = s.usuario_id'),
      ['colegio-a'],
    );
  });

  it('la actualización verifica institución y administrador dentro de la misma consulta', async () => {
    await servicio.marcarAtendida('solicitud-a', actor);
    expect(ejecutar).toHaveBeenCalledWith(
      expect.stringContaining('u.institucion_id = $2'),
      ['solicitud-a', 'colegio-a', 'admin-a'],
    );
  });

  it('una solicitud de otra institución, inexistente o sin usuario se trata como no encontrada', async () => {
    ejecutar.mockResolvedValue(0);
    await expect(
      servicio.marcarAtendida('solicitud-ajena', actor),
    ).rejects.toBeInstanceOf(NoEncontrado);
  });

  it('no consulta ni modifica sin el permiso de gestión de usuarios', async () => {
    const sinPermiso = { ...actor, permisos: new Set<string>() };
    await expect(servicio.pendientes(sinPermiso)).rejects.toBeInstanceOf(
      SinPermiso,
    );
    await expect(
      servicio.marcarAtendida('solicitud-a', sinPermiso),
    ).rejects.toBeInstanceOf(SinPermiso);
    expect(consultar).not.toHaveBeenCalled();
    expect(ejecutar).not.toHaveBeenCalled();
  });
});
