/* eslint-disable @typescript-eslint/unbound-method -- Los métodos inspeccionados son jest.fn, no se invocan sin su instancia. */
import { JwtService } from '@nestjs/jwt';
import type Redis from 'ioredis';
import type { Server, Socket } from 'socket.io';
import type { AppConfig } from '../config/config.module';
import type { Actor } from '../autorizacion/actor';
import type { AlcanceService } from '../autorizacion/alcance.service';
import type { ServicioSesionSegura } from '../autorizacion/servicio-sesion-segura';
import { SALA, TiempoRealService } from './tiempo-real.service';

const ID = '00000000-0000-4000-8000-000000000001';
const INS = '00000000-0000-4000-8000-000000000002';
const actor: Actor = {
  usuarioId: ID,
  institucionId: INS,
  roles: ['admin'],
  permisos: new Set(),
  alumnoId: null,
  docenteId: null,
  apoderadoId: null,
  superAdmin: false,
};
type Cliente = Parameters<TiempoRealService['handleConnection']>[0];

describe('Seguridad del canal WebSocket', () => {
  const verificar = jest.fn();
  const exigir = jest.fn();
  const evaluar = jest.fn();
  let gateway: TiempoRealService;
  let middleware: (socket: Socket, next: (error?: Error) => void) => void;
  const cliente = () =>
    ({
      handshake: {
        headers: { origin: 'https://portal.test', cookie: 'kooaly_at=token' },
        auth: {},
      },
      data: { actor, token: 'token', expira: Date.now() + 900_000 },
      rooms: new Set(['socket-id']),
      join: jest.fn(),
      leave: jest.fn(),
      emit: jest.fn(),
      disconnect: jest.fn(),
      once: jest.fn(),
    }) as unknown as Cliente;
  const conectar = (client: Cliente) =>
    new Promise<Error | undefined>((resolve) => middleware(client, resolve));

  beforeEach(() => {
    jest.useFakeTimers();
    verificar.mockReset().mockResolvedValue(actor);
    exigir.mockReset().mockResolvedValue(undefined);
    evaluar.mockReset().mockResolvedValue(1);
    gateway = new TiempoRealService(
      {
        decode: () => ({ exp: Math.floor(Date.now() / 1000) + 900 }),
      } as unknown as JwtService,
      { origenesCors: ['https://portal.test'] } as AppConfig,
      {
        exigirAccesoAsignacion: exigir,
        exigirAccesoAula: exigir,
        exigirAccesoConversacion: exigir,
      } as unknown as AlcanceService,
      { verificar } as unknown as ServicioSesionSegura,
      { eval: evaluar } as unknown as Redis,
    );
    gateway.afterInit({
      use: (fn: typeof middleware) => {
        middleware = fn;
      },
    } as unknown as Server);
  });
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('rechaza el secuestro de socket desde un origen externo antes de consultar sesión', async () => {
    const client = cliente();
    client.handshake.headers.origin = 'https://atacante.test';
    expect(await conectar(client)).toBeInstanceOf(Error);
    expect(verificar).not.toHaveBeenCalled();
  });
  it('acepta la app móvil: Origin de la propia API, sin cookies y con token explícito', async () => {
    const client = cliente();
    client.handshake.headers = {
      origin: 'http://192.168.1.50:3000',
      host: '192.168.1.50:3000',
    };
    client.handshake.auth = { token: 'token' };
    expect(await conectar(client)).toBeUndefined();
    expect(verificar).toHaveBeenCalledWith('token');
  });
  it('el Origin propio no vale con cookies ni si no coincide con el Host', async () => {
    const conCookie = cliente();
    conCookie.handshake.headers = {
      origin: 'http://192.168.1.50:3000',
      host: '192.168.1.50:3000',
      cookie: 'kooaly_at=token',
    };
    expect(await conectar(conCookie)).toBeInstanceOf(Error);
    const otroHost = cliente();
    otroHost.handshake.headers = {
      origin: 'https://atacante.test',
      host: 'api.colegio.test',
    };
    otroHost.handshake.auth = { token: 'token' };
    expect(await conectar(otroHost)).toBeInstanceOf(Error);
    expect(verificar).not.toHaveBeenCalled();
  });
  it('rechaza cookies sin Origin y sesiones revocadas', async () => {
    const client = cliente();
    delete client.handshake.headers.origin;
    expect(await conectar(client)).toBeInstanceOf(Error);
    verificar.mockRejectedValue(new Error('revocada'));
    expect(await conectar(cliente())).toBeInstanceOf(Error);
  });
  it('separa la sala administrativa por institución', async () => {
    const client = cliente();
    expect(await conectar(client)).toBeUndefined();
    gateway.handleConnection(client);
    expect(client.join).toHaveBeenCalledWith(SALA.administracion(INS));
    expect(client.join).not.toHaveBeenCalledWith('administracion');
  });
  it('verifica sesión y propiedad antes de suscribirse a una conversación', async () => {
    const client = cliente();
    expect(
      await gateway.unirseConversacion(client, { conversacionId: ID }),
    ).toEqual({ ok: true });
    expect(verificar).toHaveBeenCalledWith('token');
    expect(exigir).toHaveBeenCalledWith(actor, ID);
    exigir.mockRejectedValue(new Error('ajena'));
    expect(
      (await gateway.unirseConversacion(client, { conversacionId: ID })).ok,
    ).toBe(false);
    expect(client.join).toHaveBeenCalledTimes(1);
  });
  it('rechaza IDs inválidos y falla cerrado si Redis no funciona', async () => {
    const client = cliente();
    expect((await gateway.unirseAula(client, { aulaId: '../x' })).ok).toBe(
      false,
    );
    expect(evaluar).not.toHaveBeenCalled();
    evaluar.mockRejectedValue(new Error('redis caído'));
    expect((await gateway.unirseAula(client, { aulaId: ID })).ok).toBe(false);
    expect(client.join).not.toHaveBeenCalled();
  });
  it('limita suscripciones entre instancias', async () => {
    evaluar.mockResolvedValue(121);
    expect(
      (await gateway.unirseAsignacion(cliente(), { asignacionId: ID })).ok,
    ).toBe(false);
    expect(verificar).not.toHaveBeenCalled();
  });
  it('desconecta sesiones revocadas en conexiones inactivas', async () => {
    const client = cliente();
    gateway.handleConnection(client);
    verificar.mockRejectedValue(new Error('revocada'));
    await jest.advanceTimersByTimeAsync(30_000);
    expect(client.emit).toHaveBeenCalledWith('sesion:cerrar', {});
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });
  it('solicita renovación y desconecta exactamente al expirar el JWT', async () => {
    const client = cliente();
    client.data.expira = Date.now() + 1000;
    gateway.handleConnection(client);
    await jest.advanceTimersByTimeAsync(1000);
    expect(client.emit).toHaveBeenCalledWith('sesion:renovar', {});
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });
});
