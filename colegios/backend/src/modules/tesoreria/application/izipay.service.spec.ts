import { createHmac } from 'node:crypto';
import { IzipayService } from './izipay.service';
import type { BaseDeDatos } from '../../../shared/database/base-de-datos';
import type { AjustesCobroService } from './ajustes-cobro.service';
import type { TesoreriaService } from './tesoreria.service';
import type { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';

const ordenId = '019a0000-0000-7000-8000-000000000001';
const intento = {
  id: '019a0000-0000-7000-8000-000000000002',
  institucion_id: 'institucion',
  matricula_id: 'matricula',
  orden_id: ordenId,
  monto: '120.50',
  estado: 'pendiente',
  solicitado_por: 'usuario',
  cargo_id: 'cargo',
  form_token: 'token',
};
const credenciales = {
  modo: 'prueba' as const,
  usuario: 'usuario',
  clavePublica: 'testpublickey_demo',
  contrasena: 'testpassword_demo',
  claveHmac: 'hmac_demo',
};

function firmado(
  estado: string,
  clave = credenciales.claveHmac,
  importe = 12050,
) {
  const crudo = JSON.stringify({
    orderStatus: estado,
    orderDetails: {
      orderId: ordenId,
      orderTotalAmount: importe,
      orderCurrency: 'PEN',
    },
    transactions: [{ uuid: 'transaccion-1' }],
  });
  return {
    'kr-answer': crudo,
    'kr-hash': createHmac('sha256', clave).update(crudo).digest('hex'),
    'kr-hash-algorithm': 'sha256_hmac',
  };
}

function preparar() {
  let estado = 'pendiente';
  const registrarPago = jest.fn().mockResolvedValue({ pago: { id: 'pago-1' } });
  const ejecutar = jest.fn((sql: string) => {
    if (sql.includes("estado = 'pagado'")) estado = 'pagado';
    if (sql.includes("estado = 'rechazado'")) estado = 'rechazado';
    return Promise.resolve(1);
  });
  const uno = jest.fn((sql: string) => {
    if (sql.includes('FROM pagos_en_linea WHERE orden_id'))
      return Promise.resolve({ ...intento, estado });
    if (sql.includes('FROM medios_pago'))
      return Promise.resolve({ id: 'medio' });
    return Promise.resolve(null);
  });
  const gestor = { query: jest.fn(() => Promise.resolve([{ estado }])) };
  const servicio = new IzipayService(
    { uno, ejecutar, consultar: jest.fn() } as unknown as BaseDeDatos,
    {
      credencialesIzipay: jest.fn().mockResolvedValue(credenciales),
    } as unknown as AjustesCobroService,
    { registrarPago } as unknown as TesoreriaService,
    {
      ejecutar: (fn: (g: typeof gestor) => Promise<unknown>) => fn(gestor),
    } as unknown as UnidadDeTrabajo,
  );
  return { servicio, registrarPago, ejecutar };
}

describe('Izipay: confirmación financiera', () => {
  it('calcula céntimos en servidor y no pide dos tokens para la misma cuota', async () => {
    let pendiente: typeof intento | null = null;
    const consultar = jest.fn().mockResolvedValue([
      {
        id: 'cargo-antiguo',
        concepto: 'Marzo',
        vence_en: '2026-03-01',
        saldo: '20.50',
      },
      {
        id: 'cargo',
        concepto: 'Abril',
        vence_en: '2026-04-01',
        saldo: '100.00',
      },
    ]);
    const uno = jest.fn((sql: string) => {
      if (sql.includes("estado = 'pendiente'"))
        return Promise.resolve(pendiente);
      if (sql.includes('FROM usuarios'))
        return Promise.resolve({ email: 'familia@example.test' });
      return Promise.resolve(null);
    });
    const ejecutar = jest.fn((sql: string, parametros: unknown[]) => {
      if (sql.includes('INSERT INTO pagos_en_linea')) {
        pendiente = {
          ...intento,
          orden_id: parametros[4] as string,
          form_token: parametros[6] as string,
        };
      }
      return Promise.resolve(1);
    });
    const gestor = { query: jest.fn().mockResolvedValue([]) };
    const servicio = new IzipayService(
      { consultar, uno, ejecutar } as unknown as BaseDeDatos,
      {
        credencialesIzipay: jest.fn().mockResolvedValue(credenciales),
      } as unknown as AjustesCobroService,
      {} as TesoreriaService,
      {
        ejecutar: (fn: (g: typeof gestor) => Promise<unknown>) => fn(gestor),
      } as unknown as UnidadDeTrabajo,
    );
    const llamada = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({ status: 'SUCCESS', answer: { formToken: 'token' } }),
    } as Response);
    try {
      const datos = {
        institucionId: 'institucion',
        matriculaId: 'matricula',
        cargoId: 'cargo',
        usuarioId: 'usuario',
      };
      const primera = await servicio.crearOrden(datos);
      const segunda = await servicio.crearOrden(datos);
      expect(primera).toMatchObject({ monto: 120.5, reutilizada: false });
      expect(segunda).toMatchObject({
        ordenId: primera.ordenId,
        reutilizada: true,
      });
      expect(llamada).toHaveBeenCalledTimes(1);
      expect(
        JSON.parse((llamada.mock.calls[0][1] as RequestInit).body as string),
      ).toMatchObject({ amount: 12050, currency: 'PEN' });
    } finally {
      llamada.mockRestore();
    }
  });

  it('registra una sola vez si navegador e IPN repiten la confirmación', async () => {
    const { servicio, registrarPago } = preparar();
    expect(
      await servicio.retorno(firmado('PAID'), () => Promise.resolve()),
    ).toEqual({ estado: 'pagado' });
    await servicio.notificacion(firmado('PAID', credenciales.contrasena));
    expect(registrarPago).toHaveBeenCalledTimes(1);
    expect(registrarPago).toHaveBeenCalledWith(
      expect.objectContaining({
        monto: 120.5,
        idempotencyKey: `izipay:${ordenId}`,
      }),
    );
  });

  it('rechaza una firma falsificada antes de registrar dinero', async () => {
    const { servicio, registrarPago } = preparar();
    await expect(
      servicio.retorno(firmado('PAID', 'clave-falsa'), () => Promise.resolve()),
    ).rejects.toThrow('Firma de Izipay inválida');
    expect(registrarPago).not.toHaveBeenCalled();
  });

  it('una IPN sin cuerpo es un dato inválido, no un error interno', async () => {
    const { servicio } = preparar();
    await expect(
      servicio.notificacion(undefined as unknown as Record<string, unknown>),
    ).rejects.toThrow('Faltan kr-answer o kr-hash');
  });

  it('usa la contraseña REST para la IPN y no acepta la firma del navegador', async () => {
    const { servicio, registrarPago } = preparar();
    await expect(servicio.notificacion(firmado('PAID'))).rejects.toThrow(
      'Firma de Izipay inválida',
    );
    expect(registrarPago).not.toHaveBeenCalled();
  });

  it('no registra una confirmación con importe distinto', async () => {
    const { servicio, registrarPago } = preparar();
    await expect(
      servicio.retorno(firmado('PAID', credenciales.claveHmac, 12051), () =>
        Promise.resolve(),
      ),
    ).rejects.toThrow('El importe cobrado no coincide');
    expect(registrarPago).not.toHaveBeenCalled();
  });

  it('mantiene pendiente un estado desconocido; solo UNPAID habilita reintentar', async () => {
    const { servicio, registrarPago, ejecutar } = preparar();
    expect(
      await servicio.retorno(firmado('RUNNING'), () => Promise.resolve()),
    ).toEqual({ estado: 'pendiente' });
    expect(ejecutar).not.toHaveBeenCalled();
    expect(
      await servicio.retorno(firmado('UNPAID'), () => Promise.resolve()),
    ).toEqual({ estado: 'rechazado' });
    expect(registrarPago).not.toHaveBeenCalled();
  });

  it('una notificación UNPAID tardía no revierte un pago confirmado', async () => {
    const { servicio, registrarPago } = preparar();
    await servicio.notificacion(firmado('PAID', credenciales.contrasena));
    expect(
      await servicio.retorno(firmado('UNPAID'), () => Promise.resolve()),
    ).toEqual({ estado: 'pagado' });
    expect(registrarPago).toHaveBeenCalledTimes(1);
  });
});
