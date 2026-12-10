import { partirVencimiento, porPrioridad, textoCierre, type Actividad, type ActividadEstado } from './actividades';

const AHORA = new Date(2026, 9, 20, 12);
const enHoras = (h: number) => new Date(AHORA.getTime() + h * 3_600_000).toISOString();

const actividad = (id: string, estado: ActividadEstado, vence: string): Actividad => ({
  id,
  tipo: 'Tarea calificada',
  titulo: id,
  curso: 'Matemática',
  asignacionId: 'a-1',
  vence,
  estado,
  entregados: 0,
  total: 30,
  calificados: 0,
});

describe('porPrioridad', () => {
  it('primero lo que apremia y, dentro de cada grupo, lo que cierra antes', () => {
    const lista = [
      actividad('borrador', 'Borrador', enHoras(1)),
      actividad('pendiente-tarde', 'Pendiente', enHoras(200)),
      actividad('pendiente-pronto', 'Pendiente', enHoras(100)),
      actividad('urgente', 'Por vencer', enHoras(10)),
    ];
    expect(porPrioridad(lista).map((a) => a.id)).toEqual([
      'urgente',
      'pendiente-pronto',
      'pendiente-tarde',
      'borrador',
    ]);
  });

  it('lo que no tiene fecha de cierre va al final de su grupo', () => {
    const lista = [actividad('sin-fecha', 'Pendiente', ''), actividad('con-fecha', 'Pendiente', enHoras(300))];
    expect(porPrioridad(lista).map((a) => a.id)).toEqual(['con-fecha', 'sin-fecha']);
  });

  it('ordena por instante y no por texto', () => {
    const lista = [
      actividad('lima-10h', 'Pendiente', '2026-10-21T10:00:00-05:00'),
      actividad('utc-14h', 'Pendiente', '2026-10-21T14:00:00Z'),
    ];
    expect(porPrioridad(lista).map((a) => a.id)).toEqual(['utc-14h', 'lima-10h']);
  });

  it('no toca el array de la consulta', () => {
    const lista = [actividad('b', 'Borrador', ''), actividad('a', 'Por vencer', enHoras(1))];
    const original = [...lista];
    porPrioridad(lista);
    expect(lista).toEqual(original);
  });
});

describe('partirVencimiento y textoCierre', () => {
  it('reparte la fecha en hora local', () => {
    expect(partirVencimiento(new Date(2026, 2, 5, 9, 7).toISOString())).toEqual({
      dia: '5',
      mes: 'MAR',
      hora: '09:07 hs',
    });
  });

  it.each(['', 'fecha-rota'])('sin fecha legible («%s») nunca escribe «NaN»', (iso) => {
    expect(partirVencimiento(iso).hora).toBe('Sin fecha de cierre');
    expect(textoCierre(iso, AHORA)).toBe('Sin fecha de cierre');
  });

  it.each([
    [0.5, 'Cierra en menos de 1 h'],
    [5, 'Cierra en 5 h'],
    [30, 'Cierra en 1 día'],
    [-5, 'Cerró hace 5 h'],
    [-72, 'Cerró hace 3 días'],
  ])('a %s h del cierre dice «%s»', (horas, esperado) => {
    expect(textoCierre(enHoras(horas), AHORA)).toBe(esperado);
  });
});
