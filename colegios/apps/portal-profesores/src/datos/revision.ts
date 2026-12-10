/**
 * Corregir una actividad: la lista de la clase, lo que entregó cada alumno y
 * la nota que el docente le pone.
 *
 * Reúne lo que vive en tres módulos del backend —la actividad, las entregas y
 * la calificación— para que las pantallas de revisión no tengan que saber en
 * cuál está cada cosa.
 *
 * La lista sale de la nómina del aula, así que también figura quien no
 * entregó: es justo a quien el docente suele estar buscando, y antes esas
 * filas no existían porque se leían de la tabla de entregas.
 */
import { useCallback, useMemo, useState } from "react";
import {
  api,
  formatoPeso,
  textoDeConsigna,
  useAccion,
  useConsulta,
  useSalaAsignacion,
  type Actividad,
  type EntregaRevision,
  type IntentoRevision,
} from "@kooaly/api";

/** En qué punto está la corrección de un alumno. */
export type EstadoRevision = "Por calificar" | "Calificado" | "Sin entrega";

/** Un alumno de la clase, en la forma que pinta el selector. */
export interface AlumnoRevision {
  alumnoId: string;
  entregaId: string | null;
  nombre: string;
  codigo: string;
  entrego: boolean;
  /** «Entregado hace 2 horas»; vacío si no entregó. */
  entregadoEl: string;
  estado: EstadoRevision;
  nota: number | null;
  /** Lo que sacó la parte de alternativas, cuando es una evaluación. */
  puntajeIntento: number | null;
  /** Foto de perfil; sin ella, sus iniciales. */
  avatar?: string;
  grupoId: string | null;
  grupoNombre: string | null;
  lider: boolean;
  presentadoPorAlumnoId: string | null;
}

/** Un archivo de la entrega, listo para la vista previa. */
export interface ArchivoEntregado {
  id: string;
  nombre: string;
  peso: string;
  archivoId: string;
}

export const NOTA_MAXIMA = 20;

/**
 * La actividad que se está corrigiendo y la clase entera.
 *
 * `asignacionId` viene de la ruta y `actividadId` también: con los dos se
 * resuelve la actividad sin necesitar un endpoint para leerla suelta.
 */
export function useRevision(
  asignacionId: string | undefined,
  actividadId: string | undefined,
) {
  const actividades = useConsulta(
    (senal) =>
      asignacionId
        ? api.actividadesDeAsignacion(asignacionId, senal)
        : Promise.resolve([] as Actividad[]),
    [asignacionId],
    { temas: ["actividades", "entregas", "calificacion"] },
  );

  const entregas = useConsulta(
    (senal) =>
      actividadId
        ? api.entregasDe(actividadId, senal)
        : Promise.resolve([] as EntregaRevision[]),
    [actividadId],
    { temas: ["entregas", "calificacion"] },
  );

  const actividad =
    (actividades.datos ?? []).find((a) => a.id === actividadId) ?? null;

  const integrantes: AlumnoRevision[] = useMemo(
    () => (entregas.datos ?? []).map(aAlumno),
    [entregas.datos],
  );
  const grupal = integrantes.some((a) => a.grupoId !== null);
  const alumnos = useMemo(() => {
    if (!grupal) return integrantes;
    const grupos = new Map<string, AlumnoRevision[]>();
    for (const integrante of integrantes) {
      if (!integrante.grupoId) continue;
      const miembros = grupos.get(integrante.grupoId) ?? [];
      miembros.push(integrante);
      grupos.set(integrante.grupoId, miembros);
    }
    return [...grupos.values()].map((miembros) => {
      const representante = miembros.find((a) => a.lider) ?? miembros[0];
      return {
        ...representante,
        nombre: representante.grupoNombre ?? 'Grupo',
        codigo: `${miembros.length} integrante${miembros.length === 1 ? '' : 's'}`,
        avatar: undefined,
        estado: !representante.entrego ? 'Sin entrega' as const : miembros.every((a) => a.estado === 'Calificado') ? 'Calificado' as const : 'Por calificar' as const,
        nota: null,
      };
    });
  }, [integrantes, grupal]);

  const [elegidoId, setElegido] = useState<string | null>(null);

  /* El primero de la lista mientras no se elija a nadie. Se deriva en el
     render en lugar de fijarlo desde un efecto: con el efecto habría un paso
     intermedio con la clase cargada y el panel vacío. */
  const alumno =
    alumnos.find((a) => a.alumnoId === elegidoId) ?? alumnos[0] ?? null;
  const indice = alumno
    ? alumnos.findIndex((a) => a.alumnoId === alumno.alumnoId)
    : -1;
  const miembrosGrupo = alumno?.grupoId ? integrantes.filter((a) => a.grupoId === alumno.grupoId) : [];

  const irA = (delta: number) => {
    const destino = alumnos[indice + delta];
    if (destino) setElegido(destino.alumnoId);
  };

  const calificar = useAccion(
    async (datos: {
      entregaId: string;
      nota: number;
      retroalimentacion?: string;
      criteriosCumplidos?: string[];
    }) => {
      await api.calificar(datos);
      /* Se relee la clase entera y no solo esa fila: la cabecera cuenta
         cuántos van calificados, y actualizar una sola la dejaría mintiendo. */
      entregas.recargar();
    },
  );
  const calificarGrupo = useAccion(async (datos: {
    actividadId: string; grupoId: string; notas: { alumnoId: string; nota: number }[];
    retroalimentacion?: string; criteriosCumplidos?: string[];
  }) => {
    await api.calificarGrupo(datos);
    entregas.recargar();
    return true;
  });

  const recargar = useCallback(() => {
    actividades.recargar();
    entregas.recargar();
  }, [actividades, entregas]);

  /* Una entrega nueva o una calificación actualiza la tabla abierta sin que
     el docente tenga que salir y volver a entrar. */
  useSalaAsignacion(
    asignacionId,
    useCallback(
      (cambio) => {
        if (!cambio.actividadId || cambio.actividadId === actividadId) recargar();
      },
      [actividadId, recargar],
    ),
  );

  return {
    actividad,
    consigna: actividad ? textoDeConsigna(actividad.consigna) : "",
    alumnos,
    miembrosGrupo,
    grupal,
    alumno,
    indice,
    calificados: alumnos.filter((a) => a.estado === "Calificado").length,
    elegir: setElegido,
    irA,
    calificar,
    calificarGrupo,
    cargando: actividades.cargando || entregas.cargando,
    refrescando: actividades.refrescando || entregas.refrescando,
    error: actividades.error ?? entregas.error,
    recargar,
  };
}

/** Lo que entregó un alumno concreto: su texto y sus archivos. */
export function useEntregaDe(entregaId: string | null) {
  const consulta = useConsulta(
    (senal) =>
      entregaId ? api.detalleEntrega(entregaId, senal) : Promise.resolve(null),
    [entregaId],
    { temas: ["entregas", "calificacion"] },
  );

  const archivos: ArchivoEntregado[] = (consulta.datos?.archivos ?? []).map(
    (a) => ({
      id: a.id,
      nombre: a.nombre,
      peso: formatoPeso(a.bytes),
      archivoId: a.id,
    }),
  );

  return { ...consulta, entrega: consulta.datos, archivos };
}

/**
 * Un intento de evaluación de un alumno, con sus respuestas ya corregidas.
 * Sin `numero`, el último que envió.
 */
export function useIntentoDe(
  actividadId: string | undefined,
  alumnoId: string | null,
  numero?: number,
) {
  const consulta = useConsulta(
    (senal) =>
      actividadId && alumnoId
        ? api.intentoDe(actividadId, alumnoId, senal, numero)
        : Promise.resolve(null as IntentoRevision | null),
    [actividadId, alumnoId, numero],
    { temas: ["entregas", "calificacion"] },
  );

  return { ...consulta, intento: consulta.datos };
}

function aAlumno(fila: EntregaRevision): AlumnoRevision {
  const entrego = fila.estado !== "pendiente" && fila.entregaId !== null;

  return {
    alumnoId: fila.alumnoId,
    entregaId: fila.entregaId,
    nombre: `${fila.apellidos}, ${fila.nombres}`,
    codigo: fila.codigo,
    entrego,
    entregadoEl: fila.entregadoEn ? cuando(fila.entregadoEn) : "",
    estado: !entrego
      ? "Sin entrega"
      : fila.estado === "corregida" || fila.nota !== null
        ? "Calificado"
        : "Por calificar",
    nota: fila.nota,
    puntajeIntento: fila.puntajeIntento,
    avatar: fila.avatarUrl ?? undefined,
    grupoId: fila.grupoId,
    grupoNombre: fila.grupoNombre,
    lider: fila.lider,
    presentadoPorAlumnoId: fila.presentadoPorAlumnoId,
  };
}

/** «Entregado hace 2 horas», «Entregado el 4 de marzo». */
function cuando(iso: string, ahora: Date = new Date()): string {
  const horas = (ahora.getTime() - new Date(iso).getTime()) / 3_600_000;

  if (horas < 1) return "Entregado hace menos de una hora";
  if (horas < 24) {
    const n = Math.round(horas);
    return `Entregado hace ${n} ${n === 1 ? "hora" : "horas"}`;
  }
  if (horas < 48) return "Entregado ayer";

  return `Entregado el ${new Date(iso).toLocaleDateString("es-PE", {
    day: "numeric",
    month: "long",
  })}`;
}
