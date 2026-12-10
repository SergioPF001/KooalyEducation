import type { Actor } from '../../../shared/autorizacion/actor';
import { ReglaViolada } from '../../../shared/common/errores/errores-dominio';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { GoogleAuthService } from '../infrastructure/google-auth.service';
import type { GoogleCalendarService } from '../infrastructure/google-calendar.service';
import { GoogleWorkspaceService } from './google-workspace.service';

const actor = {
  usuarioId: 'u-admin',
  institucionId: 'colegio-1',
} as unknown as Actor;

const conectado = {
  google_dominio: 'colegio.edu.pe',
  google_verificado_en: new Date('2026-11-01T10:00:00Z'),
  google_error: null,
  google_error_en: null,
};

function armar({
  delegacion = true,
  uno = jest.fn(),
  consultar = jest.fn().mockResolvedValue([]),
  probarDelegacion = jest.fn().mockResolvedValue(undefined),
}: {
  delegacion?: boolean;
  uno?: jest.Mock;
  consultar?: jest.Mock;
  probarDelegacion?: jest.Mock;
} = {}) {
  const servicio = new GoogleWorkspaceService(
    { uno, consultar } as unknown as BaseDeDatos,
    {
      delegacionDisponible: delegacion,
      clienteIdDelegacion: '123456789012345678901',
    } as unknown as GoogleAuthService,
    { probarDelegacion } as unknown as GoogleCalendarService,
  );
  return { servicio, uno, consultar, probarDelegacion };
}

describe('GoogleWorkspaceService', () => {
  describe('guardarDominio', () => {
    it('guarda el dominio normalizado', async () => {
      const { servicio, consultar, uno } = armar();
      uno.mockResolvedValue({ ...conectado, total: '0', con_dominio: '0' });
      await servicio.guardarDominio(actor, '@Colegio.edu.pe');
      expect(consultar).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE instituciones'),
        ['colegio-1', 'colegio.edu.pe'],
      );
    });

    it('un dominio que ya es de otro colegio no se puede tomar', async () => {
      const consultar = jest
        .fn()
        .mockRejectedValue(
          Object.assign(new Error('duplicada'), { code: '23505' }),
        );
      const { servicio } = armar({ consultar });
      await expect(
        servicio.guardarDominio(actor, 'colegio.edu.pe'),
      ).rejects.toBeInstanceOf(ReglaViolada);
    });
  });

  describe('probar', () => {
    it('sin la cuenta de servicio de Kooaly no hay nada que probar', async () => {
      const { servicio } = armar({ delegacion: false });
      await expect(servicio.probar(actor)).rejects.toBeInstanceOf(ReglaViolada);
    });

    it('no prueba con un correo de otro dominio', async () => {
      const { servicio, uno, probarDelegacion } = armar();
      uno.mockResolvedValueOnce(conectado);
      await expect(
        servicio.probar(actor, 'ana@otro.edu.pe'),
      ).rejects.toBeInstanceOf(ReglaViolada);
      expect(probarDelegacion).not.toHaveBeenCalled();
    });

    it('no prueba con un correo del dominio que no es de este colegio en Kooaly', async () => {
      const { servicio, uno, probarDelegacion } = armar();
      uno.mockResolvedValueOnce(conectado).mockResolvedValueOnce(null);
      await expect(
        servicio.probar(actor, 'director@colegio.edu.pe'),
      ).rejects.toBeInstanceOf(ReglaViolada);
      expect(probarDelegacion).not.toHaveBeenCalled();
    });

    it('sin correo, prueba con el propio si es del dominio y marca la conexión verificada', async () => {
      const { servicio, uno, probarDelegacion } = armar();
      uno
        .mockResolvedValueOnce(conectado)
        .mockResolvedValueOnce({ email: 'Admin@Colegio.edu.pe' })
        .mockResolvedValueOnce({
          verificado: new Date('2026-11-05T20:00:00Z'),
        });
      const r = await servicio.probar(actor);
      expect(probarDelegacion).toHaveBeenCalledWith('admin@colegio.edu.pe');
      expect(r).toMatchObject({ ok: true, correo: 'admin@colegio.edu.pe' });
      expect(r.verificadoEn).toBe('2026-11-05T20:00:00.000Z');
    });

    it('si Google rechaza, explica qué falta y deja la conexión sin verificar', async () => {
      const probarDelegacion = jest.fn().mockRejectedValue(
        Object.assign(new Error('fallo'), {
          response: { status: 401, data: { error: 'unauthorized_client' } },
        }),
      );
      const { servicio, uno, consultar } = armar({ probarDelegacion });
      uno
        .mockResolvedValueOnce(conectado)
        .mockResolvedValueOnce({ email: 'admin@gmail.com' })
        .mockResolvedValueOnce({ email: 'ana@colegio.edu.pe' });
      const r = await servicio.probar(actor);
      expect(r).toMatchObject({
        ok: false,
        correo: 'ana@colegio.edu.pe',
        motivo: 'sin-autorizacion',
      });
      expect(consultar).toHaveBeenCalledWith(
        expect.stringContaining('google_verificado_en = NULL'),
        ['colegio-1'],
      );
    });
  });

  describe('organizadorPara', () => {
    it('el docente, si el colegio está conectado y verificado y su correo es del dominio', async () => {
      const { servicio, uno } = armar();
      uno.mockResolvedValue(conectado);
      await expect(
        servicio.organizadorPara('colegio-1', 'Ana@Colegio.edu.pe'),
      ).resolves.toBe('ana@colegio.edu.pe');
    });

    it('la cuenta de Kooaly si falta algo: verificación, dominio o cuenta de servicio', async () => {
      const sinVerificar = armar();
      sinVerificar.uno.mockResolvedValue({
        ...conectado,
        google_verificado_en: null,
      });
      await expect(
        sinVerificar.servicio.organizadorPara(
          'colegio-1',
          'ana@colegio.edu.pe',
        ),
      ).resolves.toBeNull();

      const otroDominio = armar();
      otroDominio.uno.mockResolvedValue(conectado);
      await expect(
        otroDominio.servicio.organizadorPara('colegio-1', 'ana@gmail.com'),
      ).resolves.toBeNull();

      const sinCuenta = armar({ delegacion: false });
      await expect(
        sinCuenta.servicio.organizadorPara('colegio-1', 'ana@colegio.edu.pe'),
      ).resolves.toBeNull();
      expect(sinCuenta.uno).not.toHaveBeenCalled();
    });
  });
});
