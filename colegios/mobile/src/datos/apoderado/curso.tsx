import { createContext, use, useCallback, useMemo, type ReactNode } from 'react';
import type { ActividadResumen, AnuncioResumen, TemarioUnidad } from '@contrato';
import { api } from '@/api/endpoints';
import { useConsulta } from '@/consultas/useConsulta';
import { armarCurso, type EstadoPropio } from '@/datos/alumno/curso';
import { useRotuloPeriodo } from '@/datos/periodos';
import { useSalaAsignacion } from '@/tiempo-real/ProveedorTiempoReal';
import { useHijo } from './ContextoHijo';
import { useCursosDelHijo } from './index';

/**
 * Un curso del hijo, de solo lectura (`CursoDetallePage` de padres): el
 * mismo esquema que ve el alumno —temario, actividades y avisos—, sin
 * entregas ni intentos.
 *
 * El índice no sabe si el hijo ya entregó cada tarea: eso lo cuenta la
 * entrega al abrirla. Por eso el plan se arma sin avance propio y el temario
 * no pinta estados de entrega.
 */
const SIN_AVANCE = new Map<string, EstadoPropio>();

function useCursoDelHijo(asignacionId: string) {
  const { hijo, hijoId, cargando: cargandoHijos, error: errorHijos } = useHijo();
  const cursos = useCursosDelHijo(hijoId);
  /* Con otro hijo elegido, los cursos del anterior ya no abren nada: se
     espera la lista nueva antes de pedir el temario. */
  const suyo = cursos.cargando ? undefined : cursos.cursos.find((c) => c.id === asignacionId);
  const propio = suyo?.id ?? null;

  const temario = useConsulta(
    (senal) => (propio ? api.temario(propio, senal) : Promise.resolve([] as TemarioUnidad[])),
    [propio],
    { temas: ['contenido'] },
  );
  const actividades = useConsulta(
    (senal) => (propio ? api.resumenDeActividades(propio, senal) : Promise.resolve([] as ActividadResumen[])),
    [propio],
    { temas: ['actividades', 'calificacion'] },
  );
  const anuncios = useConsulta(
    (senal) => (propio ? api.resumenDeAnuncios(propio, senal) : Promise.resolve([] as AnuncioResumen[])),
    [propio],
    { temas: ['contenido'] },
  );

  const periodo = useRotuloPeriodo().singular;
  const curso = useMemo(
    () => armarCurso(propio ?? '', suyo?.titulo ?? '', temario.datos ?? [], actividades.datos ?? [], anuncios.datos ?? [], SIN_AVANCE, periodo),
    [propio, suyo?.titulo, temario.datos, actividades.datos, anuncios.datos, periodo],
  );

  const resumen = useMemo(
    () => ({
      lecciones: (temario.datos ?? []).reduce((total, u) => total + u.lecciones.length, 0),
      tareas: (actividades.datos ?? []).filter((a) => a.tipo !== 'evaluacion').length,
      evaluaciones: (actividades.datos ?? []).filter((a) => a.tipo === 'evaluacion').length,
      anuncios: (anuncios.datos ?? []).length,
    }),
    [temario.datos, actividades.datos, anuncios.datos],
  );

  const recargar = useCallback(() => {
    temario.recargar();
    actividades.recargar();
    anuncios.recargar();
  }, [temario, actividades, anuncios]);

  /* El docente publica o mueve algo de este curso: se refresca solo. */
  useSalaAsignacion(propio, recargar);

  return {
    asignacionId,
    curso,
    resumen,
    hijo,
    docente: suyo?.profesor ?? '',
    noExiste: !cargandoHijos && !errorHijos && !cursos.cargando && !cursos.error && !suyo,
    cargando: cargandoHijos || cursos.cargando || temario.cargando || actividades.cargando || anuncios.cargando,
    refrescando: temario.refrescando || actividades.refrescando || anuncios.refrescando,
    error: errorHijos ?? cursos.error ?? temario.error ?? actividades.error ?? anuncios.error,
    recargar: () => {
      cursos.recargar();
      recargar();
    },
  };
}

export type EstadoCursoHijo = ReturnType<typeof useCursoDelHijo>;

const Contexto = createContext<EstadoCursoHijo | null>(null);

/** El esquema se pide una vez en la ruta del curso y cada lector lo lee de aquí. */
export function ProveedorCursoHijo({ asignacionId, children }: { asignacionId: string; children: ReactNode }) {
  const estado = useCursoDelHijo(asignacionId);
  return <Contexto value={estado}>{children}</Contexto>;
}

export function useCursoHijo(): EstadoCursoHijo {
  const estado = use(Contexto);
  if (!estado) throw new Error('useCursoHijo necesita <ProveedorCursoHijo> por encima');
  return estado;
}
