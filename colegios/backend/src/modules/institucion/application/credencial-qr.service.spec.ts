import { CredencialQrService } from './credencial-qr.service';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import type { Publicador } from '../../../shared/eventos/publicador.service';
import type { Actor } from '../../../shared/autorizacion/actor';
import { CredencialQrController } from '../interface/credencial-qr.controller';
import { CLAVE_PERMISOS } from '../../../shared/autorizacion/decoradores';

describe('persistencia del diseño por institución', () => {
  const actor = { institucionId: 'colegio-a', usuarioId: 'admin-a' } as Actor;
  const uno = jest.fn(),
    query = jest.fn(),
    publicar = jest.fn();
  let servicio: CredencialQrService;
  beforeEach(() => {
    jest.clearAllMocks();
    uno.mockResolvedValue({ diseno: null });
    servicio = new CredencialQrService(
      { uno } as unknown as BaseDeDatos,
      {
        ejecutar: async (fn: (g: unknown) => Promise<unknown>) => fn({ query }),
      } as unknown as UnidadDeTrabajo,
      { publicar } as unknown as Publicador,
    );
  });
  it('consulta únicamente el colegio de la sesión', async () => {
    await servicio.leer(actor.institucionId);
    expect(uno).toHaveBeenCalledWith(
      expect.stringContaining('WHERE id = $1 AND eliminado_en IS NULL'),
      ['colegio-a'],
    );
  });
  it('persiste y notifica la restauración dentro de una transacción', async () => {
    await expect(servicio.guardar(actor, null)).resolves.toEqual({
      diseno: null,
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE id = $1 AND eliminado_en IS NULL'),
      ['colegio-a', null],
    );
    expect(publicar).toHaveBeenCalledTimes(1);
  });
  it('no escribe documentos inválidos ni colegios inexistentes', async () => {
    await expect(servicio.guardar(actor, {})).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
    uno.mockResolvedValue(null);
    await expect(servicio.guardar(actor, null)).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('reservó la escritura al permiso de Configuración', () => {
    expect(
      Reflect.getMetadata(
        CLAVE_PERMISOS,
        Object.getOwnPropertyDescriptor(
          CredencialQrController.prototype,
          'guardar',
        )!.value as object,
      ),
    ).toEqual(['institucion:configurar']);
  });
});
