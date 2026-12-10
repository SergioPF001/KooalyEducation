import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Cuestionario, EntregaPropia, IntentoAbierto, IntentoEnCurso, IntentoRevision } from '@contrato';
import type { Archivo } from '@/api/archivos';
import { api, type RespuestaDeIntento } from '@/api/endpoints';
import { ErrorApi } from '@/api/errores';
import { useAccion, useConsulta } from '@/consultas/useConsulta';
import { useSesion } from '@/sesion/ProveedorSesion';

/**
 * Rendir una evaluación de principio a fin (`datos/evaluacion.ts` de la web):
 *
 *  · El intento se abre cuando el alumno lo pide, no al entrar: los intentos
 *    son contados y entrar sin querer gastaba el único.
 *  · Salir es enviar: si un envío no llegó, el intento queda abierto en el
 *    servidor y se envía con lo autoguardado la próxima vez que se abra.
 *  · El cronómetro se mide contra `iniciadoEn`, que fija el servidor.
 *  · Cada respuesta se autoguarda al darla: una desconexión no borra lo hecho.
 */

export type PreguntaTipo = 'opcion' | 'texto' | 'archivo';

export interface Pregunta {
  id: string;
  tipo: PreguntaTipo;
  enunciado: string;
  opciones?: { id: string; texto: string }[];
  multiple?: boolean;
  ayuda?: string;
  archivos: Archivo[];
  puntaje: number;
}

export interface Quiz {
  actividadId: string;
  titulo: string;
  limiteSegundos: number | null;
  intentosMax: number;
  intentosUsados: number;
  puntajeTotal: number;
  preguntas: Pregunta[];
}

export type Respuesta =
  | { tipo: 'opcion'; elegidas: string[] }
  | { tipo: 'texto'; texto: string }
  | { tipo: 'archivo'; archivoIds: string[]; nombres: string[] };

export type FaseEvaluacion = 'antes' | 'rindiendo' | 'cerrando' | 'enviada';

export function rotuloTipo(pregunta: Pregunta): string {
  if (pregunta.tipo === 'texto') return 'Respuesta escrita';
  if (pregunta.tipo === 'archivo') return 'Adjuntar archivo';
  return pregunta.multiple ? 'Opción múltiple' : 'Opción única';
}

const DEMORA_AUTOGUARDADO_MS = 900;

export function useEvaluacion(actividadId: string | undefined) {
  const { actor } = useSesion();

  const consulta = useConsulta(
    (senal) => (actividadId ? api.cuestionario(actividadId, senal) : Promise.resolve(null)),
    [actividadId],
    { temas: ['actividades'] },
  );
  const entrega = useConsulta(
    (senal) => (actividadId ? api.miEntrega(actividadId, senal) : Promise.resolve(null as EntregaPropia | null)),
    [actividadId],
    { temas: ['entregas', 'calificacion'] },
  );
  const intentoGuardado = useConsulta(
    (senal) =>
      actividadId && actor?.alumnoId
        ? api.intentoDe(actividadId, actor.alumnoId, senal)
        : Promise.resolve(null as IntentoRevision | null),
    [actividadId, actor?.alumnoId],
    { temas: ['entregas', 'calificacion'] },
  );
  const intentoEnCurso = useConsulta(
    (senal) => (actividadId ? api.intentoEnCurso(actividadId, senal) : Promise.resolve(null as IntentoEnCurso | null)),
    [actividadId],
    { temas: ['entregas'] },
  );

  const [intento, setIntento] = useState<IntentoAbierto | null>(null);
  const [respuestas, setRespuestas] = useState<Record<string, Respuesta>>({});
  const [enviada, setEnviada] = useState(false);

  const quiz = useMemo(() => aQuiz(consulta.datos), [consulta.datos]);

  const recargas = useRef({ entrega, intentoGuardado, intentoEnCurso });
  useEffect(() => {
    recargas.current = { entrega, intentoGuardado, intentoEnCurso };
  });

  const cerrar = useCallback(() => {
    setEnviada(true);
    recargas.current.entrega.recargar();
    recargas.current.intentoGuardado.recargar();
    recargas.current.intentoEnCurso.recargar();
  }, []);

  /* Un intento que sigue abierto al entrar es de una salida anterior cuyo
     envío no llegó: se envía con lo autoguardado y se pasa al cierre.
     Mientras sigue abierto en el servidor la pantalla está «cerrando»; la
     referencia evita mandarlo dos veces si la consulta se relee entretanto. */
  const atendido = useRef<string | null>(null);
  const [errorCierre, setErrorCierre] = useState<ErrorApi | null>(null);
  const quedoAbierto = intentoEnCurso.datos;
  const pendienteDeCerrar = !enviada && !!quedoAbierto && quedoAbierto.intentoId !== intento?.id;

  useEffect(() => {
    if (!quedoAbierto || enviada) return;
    if (quedoAbierto.intentoId === atendido.current || quedoAbierto.intentoId === intento?.id) return;
    atendido.current = quedoAbierto.intentoId;
    api.enviarIntento(quedoAbierto.intentoId, []).then(
      (enviado) => {
        setErrorCierre(null);
        setIntento(enviado);
        cerrar();
      },
      (problema: unknown) => {
        if (problema instanceof ErrorApi && problema.codigo === 'REGLA_VIOLADA') {
          cerrar();
        } else {
          /* La próxima relectura lo vuelve a intentar. */
          atendido.current = null;
          setErrorCierre(problema instanceof ErrorApi ? problema : ErrorApi.sinConexion());
        }
      },
    );
  }, [quedoAbierto, enviada, intento?.id, cerrar]);

  const abrir = useAccion(async () => {
    if (!actividadId) return;
    const nuevo = await api.iniciarIntento(actividadId);
    setIntento(nuevo);
    setEnviada(false);
    setRespuestas({});
    return nuevo;
  });

  const respuestasRef = useRef(respuestas);
  useEffect(() => {
    respuestasRef.current = respuestas;
  });

  const enviar = useAccion(async () => {
    if (!intento || !quiz) return;
    try {
      const enviado = await api.enviarIntento(
        intento.id,
        quiz.preguntas.map((p) => aEntrada(p.id, respuestasRef.current[p.id])),
      );
      setIntento(enviado);
    } catch (problema) {
      /* «Ya fue enviado»: el autoguardado lo cerró primero por tiempo. */
      if (!(problema instanceof ErrorApi) || problema.codigo !== 'REGLA_VIOLADA') throw problema;
    }
    cerrar();
    return true;
  });

  const temporizadores = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  useEffect(() => {
    const pendientes = temporizadores.current;
    return () => {
      for (const t of Object.values(pendientes)) clearTimeout(t);
    };
  }, []);

  const autoguardar = useCallback(
    (intentoId: string, preguntaId: string, respuesta: Respuesta) => {
      api.guardarRespuesta(intentoId, aEntrada(preguntaId, respuesta)).catch((problema: unknown) => {
        if (problema instanceof ErrorApi && problema.codigo === 'REGLA_VIOLADA') cerrar();
        /* Otro fallo se queda callado: el envío final vuelve a mandar lo mismo. */
      });
    },
    [cerrar],
  );

  const responder = useCallback(
    (preguntaId: string, respuesta: Respuesta) => {
      setRespuestas((previas) => ({ ...previas, [preguntaId]: respuesta }));
      const intentoId = intento?.id;
      if (!intentoId) return;
      clearTimeout(temporizadores.current[preguntaId]);
      if (respuesta.tipo === 'texto') {
        temporizadores.current[preguntaId] = setTimeout(() => {
          delete temporizadores.current[preguntaId];
          autoguardar(intentoId, preguntaId, respuesta);
        }, DEMORA_AUTOGUARDADO_MS);
        return;
      }
      autoguardar(intentoId, preguntaId, respuesta);
    },
    [intento?.id, autoguardar],
  );

  /* El cronómetro de verdad, contra `iniciadoEn` del servidor: el reloj solo
     marca la hora cada segundo, y lo que queda se calcula con ella. */
  const corriendo = Boolean(intento && !enviada && quiz?.limiteSegundos);
  const [reloj, setReloj] = useState(() => Date.now());
  useEffect(() => {
    if (!corriendo) return;
    const id = setInterval(() => setReloj(Date.now()), 1000);
    return () => clearInterval(id);
  }, [corriendo]);
  const restante =
    corriendo && intento && quiz?.limiteSegundos
      ? Math.min(
          quiz.limiteSegundos,
          Math.max(0, Math.round(quiz.limiteSegundos - (reloj - new Date(intento.iniciadoEn).getTime()) / 1000)),
        )
      : null;

  const fase: FaseEvaluacion = enviada
    ? 'enviada'
    : pendienteDeCerrar
      ? 'cerrando'
      : intento && !intento.enviadoEn
        ? 'rindiendo'
        : entrega.datos && entrega.datos.estado !== 'pendiente'
          ? 'enviada'
          : 'antes';

  const resumenIntento = useMemo(() => {
    const guardado = intentoGuardado.datos;
    if (guardado) {
      return {
        duracionSegundos: guardado.enviadoEn ? segundosEntre(guardado.iniciadoEn, guardado.enviadoEn) : null,
        respondidas: guardado.preguntas.filter((p) =>
          p.tipo === 'opcion' ? p.opciones.some((o) => o.marcada) : p.tipo === 'texto' ? Boolean(p.texto?.trim()) : p.archivos.length > 0,
        ).length,
      };
    }
    if (!intento?.enviadoEn) return null;
    return {
      duracionSegundos: segundosEntre(intento.iniciadoEn, intento.enviadoEn),
      respondidas: quiz ? quiz.preguntas.filter((p) => estaRespondida(p, respuestas)).length : 0,
    };
  }, [intentoGuardado.datos, intento, quiz, respuestas]);

  return {
    quiz,
    fase,
    intento,
    respuestas,
    restante,
    entrega: entrega.datos,
    resumenIntento,
    intentosUsados: intento?.numero ?? quiz?.intentosUsados ?? 0,
    responder,
    abrir,
    enviar,
    cargando: consulta.cargando || entrega.cargando || intentoEnCurso.cargando,
    error: consulta.error ?? entrega.error ?? errorCierre,
    recargar: () => {
      consulta.recargar();
      entrega.recargar();
      intentoGuardado.recargar();
      setErrorCierre(null);
      intentoEnCurso.recargar();
    },
  };
}

const segundosEntre = (inicio: string, fin: string) =>
  Math.max(0, Math.round((new Date(fin).getTime() - new Date(inicio).getTime()) / 1000));

export function estaRespondida(pregunta: Pregunta, respuestas: Record<string, Respuesta>): boolean {
  const r = respuestas[pregunta.id];
  if (!r) return false;
  if (r.tipo === 'opcion') return r.elegidas.length > 0;
  if (r.tipo === 'texto') return r.texto.trim().length > 0;
  return r.archivoIds.length > 0;
}

function aQuiz(c: Cuestionario | null): Quiz | null {
  if (!c) return null;
  return {
    actividadId: c.actividadId,
    titulo: c.titulo,
    limiteSegundos: c.limiteSegundos,
    intentosMax: c.intentosMax,
    intentosUsados: c.intentosUsados,
    puntajeTotal: c.puntajeTotal,
    preguntas: c.preguntas.map((p) => ({
      id: p.id,
      tipo: p.tipo as PreguntaTipo,
      enunciado: p.enunciado,
      puntaje: p.puntaje,
      ...(p.ayuda ? { ayuda: p.ayuda } : {}),
      archivos: p.archivos ?? [],
      ...(p.tipo === 'opcion' ? { opciones: p.opciones, multiple: p.multiple } : {}),
    })),
  };
}

/** Una respuesta como la espera el servidor; las vacías viajan igual, en blanco. */
function aEntrada(preguntaId: string, respuesta: Respuesta | undefined): RespuestaDeIntento {
  if (!respuesta) return { preguntaId };
  if (respuesta.tipo === 'opcion') return { preguntaId, opcionesIds: respuesta.elegidas };
  if (respuesta.tipo === 'texto') return { preguntaId, texto: respuesta.texto };
  return { preguntaId, archivoIds: respuesta.archivoIds };
}
