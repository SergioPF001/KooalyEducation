import { Controller, Get, Post, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GuardiaAlcanceRecursos } from './guardia-alcance-recursos';
import type { RecursosInstitucionService } from './recursos-institucion.service';
import { NoAutorizado, SinPermiso } from '../common/errores/errores-dominio';

@Controller('tesoreria')
class TesoreriaDePrueba {
  @Get('comprobantes/:id/descargar') descargar() {}
  @Post('cargos') crear() {}
  @Post('conceptos/:id') editarConcepto() {}
}

function contexto(
  handler: 'descargar' | 'crear' | 'editarConcepto',
  request: object,
): ExecutionContext {
  return {
    getType: () => 'http',
    getClass: () => TesoreriaDePrueba,
    getHandler: () => TesoreriaDePrueba.prototype[handler],
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', params: {}, query: {}, ...request }),
    }),
  } as unknown as ExecutionContext;
}

describe('GuardiaAlcanceRecursos', () => {
  const exigir = jest.fn().mockResolvedValue(undefined);
  const guardia = new GuardiaAlcanceRecursos(new Reflector(), {
    exigir,
  } as unknown as RecursosInstitucionService);
  const actor = { usuarioId: 'usuario', institucionId: 'colegio' };
  beforeEach(() => exigir.mockReset().mockResolvedValue(undefined));

  it('falla cerrado si no se autenticó la petición', async () => {
    await expect(
      guardia.canActivate(contexto('descargar', {})),
    ).rejects.toBeInstanceOf(NoAutorizado);
  });

  it('identifica la boleta en la ruta antes de permitir descargarla', async () => {
    exigir.mockRejectedValueOnce(new SinPermiso());
    await expect(
      guardia.canActivate(
        contexto('descargar', { actor, params: { id: 'boleta-ajena' } }),
      ),
    ).rejects.toBeInstanceOf(SinPermiso);
    expect(exigir).toHaveBeenCalledWith(actor, 'comprobante', ['boleta-ajena']);
  });

  it('comprueba referencias del body y query pero no interpreta contenido JSON del editor', async () => {
    await guardia.canActivate(
      contexto('crear', {
        actor,
        query: { alumnoId: 'a1' },
        body: {
          matriculaId: 'm1',
          consigna: [{ alumnoId: 'texto del usuario' }],
        },
      }),
    );
    expect(exigir).toHaveBeenCalledTimes(2);
    expect(exigir).toHaveBeenCalledWith(actor, 'alumno', ['a1']);
    expect(exigir).toHaveBeenCalledWith(actor, 'matricula', ['m1']);
  });

  it('editar un catálogo nunca permite el respaldo compartido', async () => {
    exigir.mockRejectedValueOnce(new SinPermiso());
    await expect(
      guardia.canActivate(
        contexto('editarConcepto', {
          actor,
          method: 'POST',
          params: { id: 'concepto-compartido' },
        }),
      ),
    ).rejects.toBeInstanceOf(SinPermiso);
    expect(exigir).toHaveBeenCalledWith(
      actor,
      'concepto',
      ['concepto-compartido'],
      false,
    );
  });
});
