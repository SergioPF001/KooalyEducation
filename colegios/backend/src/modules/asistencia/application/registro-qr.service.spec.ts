import {
  DatosInvalidos,
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  alumnoDelQr,
  estadoDelIngreso,
  fechaHoraDelColegio,
  RegistroQrService,
} from './registro-qr.service';

const alumnoId = '019a0000-0000-7000-8000-000000000001';
const institucionId = '019a0000-0000-7000-8000-000000000002';
const aulaId = '019a0000-0000-7000-8000-000000000003';
const sesionId = '019a0000-0000-7000-8000-000000000004';
const qr = `kooaly:asistencia:v1:${alumnoId}`;

const actor: Actor = {
  usuarioId: '019a0000-0000-7000-8000-000000000005',
  institucionId,
  docenteId: '019a0000-0000-7000-8000-000000000006',
  alumnoId: null,
  apoderadoId: null,
  roles: ['docente', 'admin_asistencia'],
  permisos: new Set(['asistencia:registrar']),
  superAdmin: false,
};

function escenario(previas: Array<Record<string, unknown>> = []) {
  const institucion = { zona_horaria: 'America/Lima', hora_entrada: '08:00:00', hora_salida: '15:00:00' };
  const jornadas = new Map<string, { hora_entrada: string; hora_salida: string | null; estado: string }>();
  const find = jest.fn(() => Promise.resolve(previas));
  const save = jest.fn((filas: Array<Record<string, unknown>>) => {
    previas.push(...filas);
    return Promise.resolve(filas);
  });
  const query = jest.fn((sql: string, params: unknown[]) => {
    if (sql.includes('INSERT INTO asistencias_institucionales')) {
      const clave = String(params[3]);
      const anterior = jornadas.get(clave);
      jornadas.set(clave, anterior
        ? { ...anterior, hora_salida: anterior.hora_salida ?? params[7] as string | null }
        : { hora_entrada: params[5] as string, hora_salida: params[7] as string | null, estado: params[11] as string });
    }
    return Promise.resolve([]);
  });
  const gestor = { query, getRepository: () => ({ find, save }) };
  const uno = jest.fn(
    (sql: string): Promise<object | null> =>
      Promise.resolve(
        sql.includes('FROM instituciones')
          ? institucion
          : sql.includes('FROM asistencias_institucionales')
            ? jornadas.get(fechaHoraDelColegio(new Date(), institucion.zona_horaria).fecha) ?? null
            : { aula_id: aulaId, nombre: 'Ana García', aula: 'Cuarto B' },
      ),
  );
  const consultar = jest.fn(() =>
    Promise.resolve([
      {
        asignacion_id: '019a0000-0000-7000-8000-000000000007',
        inicio: '08:00:00',
      },
    ]),
  );
  const ejecutar = jest.fn(async (fn: (g: typeof gestor) => Promise<unknown>) =>
    fn(gestor),
  );
  const sesionDelDia = jest.fn(() => Promise.resolve({ id: sesionId }));
  const publicar = jest.fn(() => Promise.resolve(undefined));
  const servicio = new RegistroQrService(
    { uno, consultar } as unknown as ConstructorParameters<
      typeof RegistroQrService
    >[0],
    { ejecutar } as unknown as ConstructorParameters<
      typeof RegistroQrService
    >[1],
    { sesionDelDia } as unknown as ConstructorParameters<
      typeof RegistroQrService
    >[2],
    { publicar } as unknown as ConstructorParameters<
      typeof RegistroQrService
    >[3],
  );
  return { servicio, uno, consultar, ejecutar, find, save, query, publicar, institucion, jornadas };
}

describe('registro de asistencia por QR', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-10-28T13:00:00Z'));
  });
  afterEach(() => jest.useRealTimers());

  it('rechaza QR ajenos al formato del panel', () => {
    expect(() => alumnoDelQr(alumnoId)).toThrow(DatosInvalidos);
    expect(() => alumnoDelQr(`kooaly:asistencia:v2:${alumnoId}`)).toThrow(
      DatosInvalidos,
    );
    expect(alumnoDelQr(qr)).toBe(alumnoId);
  });

  it('usa fecha y hora local del colegio y clasifica la tardanza', () => {
    expect(
      fechaHoraDelColegio(new Date('2026-10-28T13:00:00Z'), 'America/Lima'),
    ).toEqual({ fecha: '2026-10-28', hora: '08:00:00' });
    expect(estadoDelIngreso('08:00:00', '08:00:00')).toBe('asistio');
    expect(estadoDelIngreso('08:00:01', '08:00:00')).toBe('tardanza');
  });

  it('impide que un docente sin delegación registre asistencia aunque tenga el permiso general', async () => {
    const { servicio, uno } = escenario();
    await expect(
      servicio.registrar(qr, { ...actor, roles: ['docente'] }),
    ).rejects.toThrow(SinPermiso);
    expect(uno).not.toHaveBeenCalled();
  });

  it('guarda la entrada y no la duplica en una segunda lectura', async () => {
    const filas: Array<Record<string, unknown>> = [];
    const { servicio, save, publicar } = escenario(filas);
    const primera = await servicio.registrar(qr, actor);
    expect(primera).toMatchObject({
      alumnoId,
      alumno: 'Ana García',
      fecha: '2026-10-28',
      horaEntrada: '08:00:00',
      estado: 'asistio',
      yaRegistrado: false,
    });
    expect(filas[0]).toMatchObject({
      alumnoId,
      sesionId,
      horaEntrada: '08:00:00',
      estado: 'asistio',
      observacion: 'Registro por QR',
    });
    const segunda = await servicio.registrar(qr, actor);
    expect(segunda).toMatchObject({
      yaRegistrado: true,
      horaEntrada: '08:00:00',
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(publicar).not.toHaveBeenCalled();
  });

  it('marca tardanza y publica un solo evento', async () => {
    jest.setSystemTime(new Date('2026-10-28T13:02:00Z'));
    const { servicio, publicar } = escenario();
    expect(await servicio.registrar(qr, actor)).toMatchObject({
      estado: 'tardanza',
      horaEntrada: '08:02:00',
    });
    expect(publicar).toHaveBeenCalledTimes(1);
  });

  it('calcula tardanza con la hora institucional aunque la primera clase empiece más tarde', async () => {
    const { servicio, institucion, query } = escenario();
    institucion.hora_entrada = '07:45:00';
    const registro = await servicio.registrar(qr, actor);
    expect(registro.estado).toBe('tardanza');
    const insercion = query.mock.calls.find(([sql]) => sql.includes('INSERT INTO asistencias_institucionales'));
    expect(insercion?.[1][4]).toBe('2026-10-28T13:00:00.000Z');
    expect(insercion?.[1][12]).toBe(actor.usuarioId);
  });

  it('registra la jornada sin sesiones de clase y conserva sus horas al repetir entrada y salida', async () => {
    const { servicio, consultar, save, publicar } = escenario();
    consultar.mockResolvedValue([]);
    expect(await servicio.registrar(qr, actor)).toMatchObject({ estado: 'asistio', yaRegistrado: false });
    jest.setSystemTime(new Date('2026-10-28T13:00:01Z'));
    expect(await servicio.registrar(qr, actor)).toMatchObject({ horaEntrada: '08:00:00', yaRegistrado: true });
    jest.setSystemTime(new Date('2026-10-28T19:42:17Z'));
    expect(await servicio.registrar(qr, actor, 'salida')).toMatchObject({ horaSalida: '14:42:17', yaRegistrado: false });
    jest.setSystemTime(new Date('2026-10-28T20:05:00Z'));
    expect(await servicio.registrar(qr, actor, 'salida')).toMatchObject({ horaSalida: '14:42:17', yaRegistrado: true });
    expect(save).not.toHaveBeenCalled();
    expect(publicar).not.toHaveBeenCalled();
  });

  it('exige configurar el horario antes de registrar y no hereda la entrada del día anterior', async () => {
    const { servicio, institucion, query, consultar } = escenario();
    institucion.hora_entrada = '';
    await expect(servicio.registrar(qr, actor)).rejects.toThrow('configurar');
    expect(query).not.toHaveBeenCalled();
    institucion.hora_entrada = '08:00:00';
    consultar.mockResolvedValue([]);
    await servicio.registrar(qr, actor);
    jest.setSystemTime(new Date('2026-10-29T05:00:00Z'));
    await expect(servicio.registrar(qr, actor, 'salida')).rejects.toThrow('Primero');
  });

  it('registra salida solo al elegirla, conserva la entrada y no duplica ni cambia la hora de salida', async () => {
    const filas: Array<Record<string, unknown>> = [];
    const { servicio, save, publicar } = escenario(filas);
    await servicio.registrar(qr, actor);
    jest.setSystemTime(new Date('2026-10-28T20:00:00Z'));
    const salida = await servicio.registrar(qr, actor, 'salida');
    expect(salida).toMatchObject({
      movimiento: 'salida',
      horaEntrada: '08:00:00',
      horaSalida: '15:00:00',
      estado: 'asistio',
      yaRegistrado: false,
    });
    expect(filas[0]).toMatchObject({
      horaEntrada: '08:00:00',
      horaSalida: '15:00:00',
      estado: 'asistio',
    });
    jest.setSystemTime(new Date('2026-10-28T20:10:00Z'));
    expect(await servicio.registrar(qr, actor, 'salida')).toMatchObject({
      horaSalida: '15:00:00',
      yaRegistrado: true,
    });
    expect(await servicio.registrar(qr, actor)).toMatchObject({
      movimiento: 'entrada',
      horaEntrada: '08:00:00',
      horaSalida: '15:00:00',
    });
    expect(save).toHaveBeenCalledTimes(2);
    expect(publicar).not.toHaveBeenCalled();
  });

  it('rechaza salida sin entrada y salida sin autorización', async () => {
    const { servicio, save } = escenario();
    await expect(servicio.registrar(qr, actor, 'salida')).rejects.toThrow(
      ReglaViolada,
    );
    await expect(
      servicio.registrar(
        qr,
        { ...actor, docenteId: null, roles: ['alumno'] },
        'salida',
      ),
    ).rejects.toThrow(SinPermiso);
    expect(save).not.toHaveBeenCalled();
  });

  it('no altera al registrar salida una asistencia corregida manualmente', async () => {
    const { servicio, save } = escenario([
      {
        sesionId,
        alumnoId,
        estado: 'asistio',
        horaEntrada: '08:00:00',
        observacion: 'Corregido por administración',
      },
    ]);
    await expect(servicio.registrar(qr, actor, 'salida')).rejects.toThrow(
      ReglaViolada,
    );
    expect(save).not.toHaveBeenCalled();
  });

  it('registra portería sin sobrescribir una asistencia académica registrada manualmente', async () => {
    const { servicio, save } = escenario([
      {
        sesionId,
        alumnoId,
        estado: 'justificado',
        observacion: 'Corregido por administración',
      },
    ]);
    await expect(servicio.registrar(qr, actor)).resolves.toMatchObject({ estado: 'asistio', horaEntrada: '08:00:00' });
    expect(save).not.toHaveBeenCalled();
  });

  it('permite registrar salida después de una corrección académica sin alterar esa corrección', async () => {
    const filas: Array<Record<string, unknown>> = [];
    const { servicio, save } = escenario(filas);
    await servicio.registrar(qr, actor);
    filas[0].observacion = 'Corregido por administración';
    filas[0].estado = 'justificado';
    save.mockClear();
    jest.setSystemTime(new Date('2026-10-28T20:00:00Z'));
    expect(await servicio.registrar(qr, actor, 'salida')).toMatchObject({ horaSalida: '15:00:00', estado: 'asistio' });
    expect(save).not.toHaveBeenCalled();
    expect(filas[0].estado).toBe('justificado');
  });

  it('rechaza un alumno sin matrícula activa en el colegio', async () => {
    const { servicio, uno, save } = escenario();
    uno.mockImplementation((sql: string) =>
      Promise.resolve(
        sql.includes('FROM instituciones')
          ? { zona_horaria: 'America/Lima', hora_entrada: '08:00:00', hora_salida: '15:00:00' }
          : null,
      ),
    );
    await expect(servicio.registrar(qr, actor)).rejects.toThrow(NoEncontrado);
    expect(save).not.toHaveBeenCalled();
  });
});
