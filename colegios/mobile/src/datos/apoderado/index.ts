import { useMemo } from 'react';
import { api } from '@/api/endpoints';
import { useConsulta } from '@/consultas/useConsulta';
import { useAhora } from '@/datos/comun';
import { bloquesDeHorario } from '@/datos/alumno';
import { avanceDelCalendario, useAnioActivo } from '@/datos/periodos';

/**
 * El puente entre la API y las pantallas del apoderado: lo mismo que
 * `apps/portal-padres/src/datos/index.ts`.
 *
 * El portal entero se lee «desde» un hijo, así que casi todo lo de aquí toma
 * el `alumnoId` activo: es el contexto el que decide cuál, y estos hooks solo
 * traen lo suyo. El servidor vuelve a comprobar en cada petición que ese
 * alumno sea de quien pregunta.
 */

export { useAhora, useCuenta, type Cuenta } from '@/datos/comun';
export { useNotasDe, useNotasDetalleDe } from '@/datos/alumno';

/* ── Pupilos ────────────────────────────────────────────────────── */

export interface Hijo {
  id: string;
  nombre: string;
  /** Grado y sección, tal como los rotula el colegio. */
  grado: string;
  avatar: string | null;
  codigo: string;
  /** Nulos si el alumno no tiene matrícula activa este año. */
  matriculaId: string | null;
  aulaId: string | null;
}

/**
 * Los hijos a cargo, con `matriculaId` y `aulaId`: las claves con las que el
 * resto del portal pide el estado de cuenta y el horario, sin una ficha más
 * por hijo.
 */
export function usePupilos() {
  const consulta = useConsulta((senal) => api.misPupilos(senal), [], { temas: ['matricula', 'personas'] });
  const hijos = useMemo<Hijo[]>(
    () =>
      (consulta.datos ?? []).map((p) => ({
        id: p.alumnoId,
        nombre: `${p.nombres} ${p.apellidos}`,
        grado: p.aulaNombre ?? 'Sin matrícula activa',
        avatar: p.avatarUrl,
        codigo: p.codigo,
        matriculaId: p.matriculaId,
        aulaId: p.aulaId,
      })),
    [consulta.datos],
  );
  return { ...consulta, hijos };
}

/** La ficha propia: el perfil es de quien inició sesión, no del hijo elegido. */
export function usePerfilApoderado() {
  const consulta = useConsulta((senal) => api.miPerfil(senal), [], { temas: ['personas', 'matricula'] });
  return { ...consulta, perfil: consulta.datos };
}

/* ── Cursos del hijo ────────────────────────────────────────────── */

/**
 * Los cursos del hijo para el inicio. El avance es la parte transcurrida del
 * año lectivo —la misma señal que ve el alumno— y no una nota: una tarjeta
 * recién asignada no parece terminada por no tener calificaciones.
 */
export function useCursosDelHijo(alumnoId: string | null) {
  const cursos = useConsulta(
    (senal) => (alumnoId ? api.cursosDeAlumno(alumnoId, senal) : Promise.resolve([])),
    [alumnoId],
    { temas: ['programacion', 'matricula'] },
  );
  const anio = useAnioActivo();
  const ahora = useAhora();
  const { porcentaje: progreso, finalizado } = avanceDelCalendario(anio.datos?.anio, anio.datos?.periodos ?? [], ahora);

  return {
    cursos: (cursos.datos ?? []).map((curso) => ({
      id: curso.id,
      titulo: curso.curso,
      area: curso.area,
      profesor: curso.docente,
      progreso,
      finalizado,
    })),
    cargando: cursos.cargando || anio.cargando,
    refrescando: cursos.refrescando || anio.refrescando,
    error: cursos.error ?? anio.error,
    recargar: () => {
      cursos.recargar();
      anio.recargar();
    },
  };
}

export type CursoDelHijo = ReturnType<typeof useCursosDelHijo>['cursos'][number];

/* ── Horario ────────────────────────────────────────────────────── */

/** La semana del hijo, con los mismos tintes por curso que ve el alumno. */
export function useHorarioDe(alumnoId: string | null) {
  const consulta = useConsulta(
    (senal) => (alumnoId ? api.horarioDeAlumno(alumnoId, senal) : Promise.resolve([])),
    [alumnoId],
    { temas: ['programacion'] },
  );
  const crudos = consulta.datos ?? [];
  const cursos = [...new Set(crudos.map((b) => b.cursoNombre).filter((n): n is string => Boolean(n)))];
  return { ...consulta, bloques: bloquesDeHorario(crudos, cursos) };
}

/* ── Pensiones ──────────────────────────────────────────────────── */

/**
 * Lo que se debe y lo que ya se pagó: dos llamadas, porque el saldo se mira
 * mucho más a menudo que el historial completo.
 */
export function usePagosDe(matriculaId: string | null) {
  const cuenta = useConsulta(
    (senal) => (matriculaId ? api.estadoCuenta(matriculaId, senal) : Promise.resolve(null)),
    [matriculaId],
    { temas: ['tesoreria'] },
  );
  const historial = useConsulta(
    (senal) => (matriculaId ? api.historialPagos(matriculaId, senal) : Promise.resolve([])),
    [matriculaId],
    { temas: ['tesoreria'] },
  );
  return {
    deudaTotal: cuenta.datos?.deudaTotal ?? 0,
    cargos: cuenta.datos?.cargos ?? [],
    pagos: historial.datos ?? [],
    cargando: cuenta.cargando || historial.cargando,
    refrescando: cuenta.refrescando || historial.refrescando,
    error: cuenta.error ?? historial.error,
    recargar: () => {
      cuenta.recargar();
      historial.recargar();
    },
  };
}

/**
 * A dónde puede pagar la familia: las cuentas, el Yape y el Plin que publicó
 * el colegio, y si puede pagar en línea. Cambia en vivo si tesorería lo
 * actualiza.
 */
export function useFormasDePago() {
  const consulta = useConsulta((senal) => api.formasDePago(senal), [], { temas: ['tesoreria'] });
  return { formas: consulta.datos, cargando: consulta.cargando, error: consulta.error };
}
