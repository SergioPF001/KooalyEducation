import { useMemo } from 'react';
import type { AnioLectivo, Periodo, TipoPeriodo } from '@contrato';
import { api } from '@/api/endpoints';
import { useConsulta } from '@/consultas/useConsulta';

/**
 * Periodos del año, con las reglas de `packages/api/src/periodos.ts`: cómo se
 * llaman, cuál está vigente y cuánto avanzó la cursada.
 */

export const ROTULO_PERIODO: Record<TipoPeriodo, { singular: string; plural: string }> = {
  bimestre: { singular: 'Bimestre', plural: 'Bimestres' },
  trimestre: { singular: 'Trimestre', plural: 'Trimestres' },
  semestre: { singular: 'Semestre', plural: 'Semestres' },
};

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** 3 → «III»: como numera los periodos la libreta. */
export const romano = (numero: number): string => ROMANOS[numero - 1] ?? String(numero);

/**
 * El periodo vigente: el que contiene hoy; si ninguno —vacaciones o año
 * terminado—, el último que ya empezó; antes del primero, el primero.
 */
export function periodoVigente(periodos: Periodo[], hoy: Date = new Date()): Periodo | undefined {
  const fecha = hoy.toISOString().slice(0, 10);
  return (
    periodos.find((p) => p.iniciaEn <= fecha && fecha <= p.terminaEn) ??
    [...periodos].reverse().find((p) => p.iniciaEn <= fecha) ??
    periodos[0]
  );
}

/** Avance temporal de la cursada: del primer periodo al cierre del último. */
export function avanceDelCalendario(
  anio: Pick<AnioLectivo, 'iniciaEn' | 'terminaEn'> | null | undefined,
  periodos: Pick<Periodo, 'iniciaEn' | 'terminaEn'>[],
  ahora: Date = new Date(),
): { porcentaje: number; finalizado: boolean } {
  const validos = periodos.filter((p) => p.iniciaEn && p.terminaEn && p.terminaEn >= p.iniciaEn);
  const inicio =
    validos.reduce<string | null>(
      (menor, p) => (!menor || p.iniciaEn < menor ? p.iniciaEn : menor),
      null,
    ) ?? anio?.iniciaEn;
  const fin =
    validos.reduce<string | null>(
      (mayor, p) => (!mayor || p.terminaEn > mayor ? p.terminaEn : mayor),
      null,
    ) ?? anio?.terminaEn;

  if (!inicio || !fin) return { porcentaje: 0, finalizado: false };

  const desde = new Date(`${inicio}T00:00:00`).getTime();
  const hasta = new Date(`${fin}T23:59:59.999`).getTime();
  if (!Number.isFinite(desde) || !Number.isFinite(hasta) || hasta <= desde) {
    return { porcentaje: 0, finalizado: false };
  }
  const porcentaje = Math.min(
    100,
    Math.max(0, Math.round(((ahora.getTime() - desde) / (hasta - desde)) * 100)),
  );
  return { porcentaje, finalizado: ahora.getTime() > hasta };
}

/** El año activo y sus periodos; sin evento propio, se relee con `institucion`. */
export function useAnioActivo() {
  return useConsulta((senal) => api.anioActivo(senal), [], { temas: ['institucion'] });
}

/**
 * El último día del año escolar activo, a medianoche. Mientras no llega, o si
 * el colegio no tiene año activo, el 31 de diciembre del año de `hoy`.
 */
export function useFinDelAnioEscolar(hoy: Date): Date {
  const terminaEn = useAnioActivo().datos?.anio.terminaEn;
  const anio = hoy.getFullYear();
  return useMemo(() => {
    const [a, m, d] = (terminaEn ?? '').split('-').map(Number);
    return a && m && d ? new Date(a, m - 1, d) : new Date(anio, 11, 31);
  }, [terminaEn, anio]);
}

/** «Bimestre»/«Bimestres», o lo que el colegio haya elegido. */
export function useRotuloPeriodo(): { singular: string; plural: string } {
  const anio = useAnioActivo();
  return ROTULO_PERIODO[anio.datos?.anio.tipoPeriodo ?? 'bimestre'];
}
