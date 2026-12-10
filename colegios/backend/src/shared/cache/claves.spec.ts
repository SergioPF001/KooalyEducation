import {
  CAMBIOS,
  ESQUEMA,
  ID_UNICO,
  LECTURAS,
  NO_SE_CACHEA,
  TTL,
  clave,
  claveCerrojo,
  claveVersion,
  type Entidad,
} from './claves';

/**
 * La prueba que sostiene la política.
 *
 * Las dos primeras secciones comprueban la mecánica de las claves. La tercera
 * es la que importa y la que no existía: cruza `LECTURAS` con `CAMBIOS` y
 * falla si una entidad aparece en una tabla y no en la otra.
 *
 * Es lo que convierte «acordarse de invalidar» en algo que se comprueba. Los
 * cuatro datos rancios que había —el catálogo de cursos, las competencias, los
 * cursos del alumno y el tablero— eran exactamente ese desajuste, y ninguno
 * daba error: solo servía un dato viejo durante horas.
 */
describe('política de caché', () => {
  describe('claves', () => {
    it('lleva el nombre de la lectura, para saber de dónde salió al mirarlas', () => {
      expect(clave('horario:aula', ['a-1'])).toBe(
        `${ESQUEMA}:horario:aula:a-1`,
      );
    });

    it('cambia de clave al subir la versión: eso es la invalidación', () => {
      // No se borra nada. La versión anterior deja de ser alcanzable y expira sola.
      expect(clave('horario:aula', ['a-1'], [3])).not.toBe(
        clave('horario:aula', ['a-1'], [4]),
      );
    });

    it('combina las versiones cuando el valor depende de varias entidades', () => {
      const conAmbas = clave('horario:cursos-alumno', ['al-1'], [2, 7]);

      expect(conAmbas).toBe(`${ESQUEMA}:horario:cursos-alumno:al-1:2.7`);
      // Mover cualquiera de las dos tiene que invalidarlo.
      expect(conAmbas).not.toBe(
        clave('horario:cursos-alumno', ['al-1'], [3, 7]),
      );
      expect(conAmbas).not.toBe(
        clave('horario:cursos-alumno', ['al-1'], [2, 8]),
      );
    });

    it('el contador de versión vive fuera del espacio de las lecturas', () => {
      expect(claveVersion('aula', 'a-1')).toBe(`${ESQUEMA}:ver:aula:a-1`);
    });

    it('el cerrojo cuelga de la clave que protege', () => {
      const k = clave('catalogo:areas-cursos', [ID_UNICO]);
      expect(claveCerrojo(k)).toBe(`${k}:cerrojo`);
    });
  });

  describe('vidas por familia', () => {
    it('lo que cambia seguido dura poco aunque tenga su invalidación', () => {
      // El TTL es red de seguridad: acota cuánto puede durar una incoherencia
      // si una invalidación se perdiera.
      expect(TTL.contador).toBeLessThan(TTL.panel);
      expect(TTL.panel).toBeLessThan(TTL.anio);
      expect(TTL.anio).toBeLessThan(TTL.catalogo);
    });

    it('el alcance de autorización no se guarda mucho: una revocación debe surtir efecto', () => {
      expect(TTL.alcance).toBeLessThanOrEqual(10 * 60);
    });
  });

  /* ────────────────────────────────────────────────────────
     Coherencia entre lo que se cachea y lo que lo tira
     ──────────────────────────────────────────────────────── */
  describe('coherencia', () => {
    const leidas = new Set<Entidad>(
      Object.values(LECTURAS).flatMap((l) => [...l.depende]),
    );
    const tocadas = new Set<Entidad>(
      Object.values(CAMBIOS).flatMap((c) => [...c]),
    );

    it('todo lo que una lectura necesita, algún cambio lo invalida', () => {
      /*
       * Este es el fallo que dejaba datos viejos: una clave que depende de un
       * contador que nadie mueve nunca se refresca hasta que expira el TTL, y
       * en `catalogo` eso es un día entero.
       */
      const huerfanas = [...leidas].filter((e) => !tocadas.has(e));

      expect(huerfanas).toEqual([]);
    });

    it('todo lo que un cambio invalida, alguna lectura lo necesita', () => {
      /*
       * El reverso: incrementar un contador que ninguna clave consulta es
       * trabajo tirado, y peor, da la impresión de estar cubierto. Había siete
       * llamadas así sobre `asignacion`.
       */
      const inutiles = [...tocadas].filter((e) => !leidas.has(e));

      expect(inutiles).toEqual([]);
    });

    it('cada lectura declara de qué depende', () => {
      for (const [nombre, l] of Object.entries(LECTURAS)) {
        expect(l.depende.length).toBeGreaterThan(0);
        // El nombre empieza por su familia: es lo que hace legible la clave.
        expect(nombre.startsWith(`${l.familia}:`)).toBe(true);
      }
    });

    it('lo que no se cachea está escrito, con su motivo', () => {
      /*
       * La decisión de no cachear se deshace sola si solo vive en la cabeza de
       * quien la tomó: el día que alguien vea una consulta lenta, envolverá lo
       * primero que encuentre. Notas, entregas, plazos, asistencia y pagos
       * cambian mientras se miran.
       */
      expect(Object.keys(NO_SE_CACHEA).sort()).toEqual([
        'actividades',
        'asistencia',
        'entregas',
        'notas',
        'pagos',
      ]);
      for (const motivo of Object.values(NO_SE_CACHEA)) {
        expect(motivo.length).toBeGreaterThan(20);
      }
    });
  });
});
