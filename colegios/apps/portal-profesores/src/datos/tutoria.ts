import { useCallback, useEffect, useRef, useState } from "react";
import { api, mensajeAmable, useConsulta } from "@kooaly/api";

/**
 * Si el docente es tutor y si la ventana de comentarios está abierta.
 *
 * El servidor lo responde leyendo una bandera de Redis que calcula un trabajo
 * de fondo a medianoche: pedirlo en cada visita a Calificaciones no cuesta un
 * cálculo de fechas. Se vuelve a pedir si el colegio mueve sus periodos
 * (`institucion`) o si se guarda un comentario (`calificacion`), que cambia
 * el contador de escritos.
 */
export function useEstadoTutoria() {
  const consulta = useConsulta((senal) => api.estadoTutoria(senal), [], {
    temas: ["institucion", "calificacion"],
  });
  return { ...consulta, estado: consulta.datos };
}

/** Los alumnos de sus aulas con el comentario del periodo de la ventana. */
export function useComentariosTutoria(periodoId?: string) {
  const consulta = useConsulta(
    (senal) => api.comentariosTutoria(periodoId, senal),
    [periodoId],
    { temas: ["institucion"] },
  );
  return { ...consulta, comentarios: consulta.datos };
}

export type EstadoGuardado =
  | { tipo: "quieto" }
  | { tipo: "pendiente" }
  | { tipo: "guardando" }
  | { tipo: "guardado"; en: string }
  | { tipo: "error"; mensaje: string };

/** Cuánto se espera sin teclear antes de guardar. */
const ESPERA_MS = 900;

/**
 * Autoguardado de un comentario, con espera y sin carreras.
 *
 * Cada tecla actualiza el texto al instante —es lo optimista: lo escrito se
 * ve y cuenta ya—, pero al servidor solo va cuando el tutor deja de escribir
 * un momento, o al salir del campo. Si mientras se guarda se sigue
 * escribiendo, al volver la respuesta se manda lo nuevo: nunca hay dos
 * guardados del mismo alumno en vuelo, y la última versión es la que queda.
 */
export function useAutoguardado(
  guardar: (texto: string) => Promise<{ actualizadoEn: string }>,
  inicial: string,
) {
  const [texto, setTexto] = useState(inicial);
  const [estado, setEstado] = useState<EstadoGuardado>({ tipo: "quieto" });

  const guardado = useRef(inicial);
  const actual = useRef(inicial);
  const enVuelo = useRef(false);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guardarRef = useRef(guardar);
  guardarRef.current = guardar;

  const enviar = useCallback(async () => {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
    if (enVuelo.current) return;

    enVuelo.current = true;
    try {
      /* Mientras haya algo más nuevo que lo guardado, se manda: si se siguió
         escribiendo durante el viaje, al volver va lo último. */
      while (actual.current !== guardado.current) {
        const enviado = actual.current;
        setEstado({ tipo: "guardando" });
        try {
          const { actualizadoEn } = await guardarRef.current(enviado);
          guardado.current = enviado;
          setEstado({ tipo: "guardado", en: actualizadoEn });
        } catch (problema) {
          setEstado({ tipo: "error", mensaje: mensajeAmable(problema) });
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
      setEstado({ tipo: nuevo === guardado.current ? "quieto" : "pendiente" });
      if (espera.current) clearTimeout(espera.current);
      espera.current = setTimeout(() => void enviar(), ESPERA_MS);
    },
    [enviar],
  );

  /* Llega otra versión del servidor —la pantalla se recargó— y acá no hay
     nada sin guardar: se adopta. Con cambios pendientes, manda lo local. */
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
      if (actual.current !== guardado.current) {
        void guardarRef.current(actual.current).catch(() => undefined);
      }
    },
    [],
  );

  return {
    texto,
    estado,
    cambiar,
    /** Guarda ya, sin esperar: al salir del campo. */
    guardarYa: () => void enviar(),
    /** Hay algo que todavía no llegó al servidor. */
    pendiente: estado.tipo === "pendiente" || estado.tipo === "guardando" || estado.tipo === "error",
  };
}
