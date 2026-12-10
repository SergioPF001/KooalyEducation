import type { BaseDeDatos } from '../database/base-de-datos';
import { EVENTOS, evento } from '../eventos/evento-dominio';
import { CambiosAcademicosManejador } from './cambios-academicos.manejador';
import type { TiempoRealService } from './tiempo-real.service';

describe('CambiosAcademicosManejador: la sesión de una cuenta', () => {
  const usuarioId = '00000000-0000-4000-8000-000000000001';
  const emitir = jest.fn();
  const manejador = new CambiosAcademicosManejador(
    {
      consultar: jest.fn().mockResolvedValue([]),
      uno: jest.fn().mockResolvedValue(null),
    } as unknown as BaseDeDatos,
    { emitir, emitirAVarias: jest.fn() } as unknown as TiempoRealService,
  );
  const sesionesEmitidas = () =>
    (emitir.mock.calls as [string, string, unknown][])
      .filter(([, nombre]) => nombre.startsWith('sesion:'))
      .map(([sala, nombre]) => `${sala} ${nombre}`);

  beforeEach(() => emitir.mockClear());

  it.each(['contrasena', 'suspension'])(
    'con las sesiones revocadas (%s), el portal abierto se cierra en el acto',
    async (motivo) => {
      expect(manejador.atiende).toContain(EVENTOS.SesionesRevocadas);
      await manejador.manejar(
        evento(EVENTOS.SesionesRevocadas, 'usuario', usuarioId, {
          usuarioId,
          motivo,
        }),
      );
      expect(sesionesEmitidas()).toEqual([
        `usuario:${usuarioId} sesion:cerrar`,
      ]);
    },
  );

  it('editar los datos de la cuenta solo renueva la sesión, no la cierra', async () => {
    await manejador.manejar(
      evento(EVENTOS.CuentaActualizada, 'usuario', usuarioId, { usuarioId }),
    );
    expect(sesionesEmitidas()).toEqual([`usuario:${usuarioId} sesion:renovar`]);
  });
});
