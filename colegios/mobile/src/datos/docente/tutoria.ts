import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/api/endpoints';
import { mensajeAmable } from '@/api/errores';
import { useConsulta } from '@/consultas/useConsulta';

/**
 * Comentarios de tutoría, como `apps/portal-profesores/src/datos/tutoria.ts`.
 *
 * Si el docente es tutor y si la ventana está abierta lo responde el servidor
 * con una bandera que calcula un trabajo de medianoche: preguntarlo en cada
 * visita a Calificaciones no cuesta un cálculo de fechas.
 */
export function useEstadoTutoria() {
  const consulta = useConsulta((senal) => api.estadoTutoria(senal), [], { temas: ['institucion', 'calificacion'] });
  return { ...consulta, estado: consulta.datos };
}

export function useComentariosTutoria(periodoId?: string) {
  const consulta = useConsulta((senal) => api.comentariosTutoria(periodoId, senal), [periodoId], {
    temas: ['institucion'],
  });
  return { ...consulta, comentarios: consulta.datos };
}

export type EstadoGuardado =
  | { tipo: 'quieto' }
  | { tipo: 'pendiente' }
  | { tipo: 'guardando' }
  | { tipo: 'guardado'; en: string }
  | { tipo: 'error'; mensaje: string };

/** Cuánto se espera sin teclear antes de guardar. */
const ESPERA_MS = 900;

/**
 * Autoguardado de un comentario, con espera y sin carreras: cada tecla se ve
 * al instante, pero al servidor va cuando el tutor deja de escribir un
 * momento o sale del campo. Nunca hay dos guardados del mismo alumno en
 * vuelo, y la última versión es la que queda.
 */
export function useAutoguardado(guardar: (texto: string) => Promise<{ actualizadoEn: string }>, inicial: string) {
  const [texto, setTexto] = useState(inicial);
  const [estado, setEstado] = useState<EstadoGuardado>({ tipo: 'quieto' });

  const guardado = useRef(inicial);
  const actual = useRef(inicial);
  const enVuelo = useRef(false);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guardarRef = useRef(guardar);
  useEffect(() => {
    guardarRef.current = guardar;
  }, [guardar]);

  const enviar = useCallback(async () => {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
    if (enVuelo.current) return;
    enVuelo.current = true;
    try {
      /* Si se siguió escribiendo durante el viaje, al volver va lo último. */
      while (actual.current !== guardado.current) {
        const enviado = actual.current;
        setEstado({ tipo: 'guardando' });
        try {
          const { actualizadoEn } = await guardarRef.current(enviado);
          guardado.current = enviado;
          setEstado({ tipo: 'guardado', en: actualizadoEn });
        } catch (problema) {
          setEstado({ tipo: 'error', mensaje: mensajeAmable(problema) });
          return;
        }
      }
    } finally {
      enVuelo.current = false;
    }
  }, []);

  const cambiar = useCallback(
    (nuevo: string) => {
      setTexto(nuevo);
      actual.current = nuevo;
      setEstado({ tipo: nuevo === guardado.current ? 'quieto' : 'pendiente' });
      if (espera.current) clearTimeout(espera.current);
      espera.current = setTimeout(() => void enviar(), ESPERA_MS);
    },
    [enviar],
  );

  /* Llega otra versión del servidor y aquí no hay nada pendiente: se adopta. */
  useEffect(() => {
    if (actual.current === guardado.current && inicial !== guardado.current) {
      guardado.current = inicial;
      actual.current = inicial;
      setTexto(inicial);
    }
  }, [inicial]);

  /* Al desmontar con algo pendiente, se manda sin esperar. */
  useEffect(
    () => () => {
      if (espera.current) clearTimeout(espera.current);
      if (actual.current !== guardado.current) void guardarRef.current(actual.current).catch(() => undefined);
    },
    [],
  );

  return {
    texto,
    estado,
    cambiar,
    guardarYa: () => void enviar(),
    pendiente: estado.tipo === 'pendiente' || estado.tipo === 'guardando' || estado.tipo === 'error',
  };
}
