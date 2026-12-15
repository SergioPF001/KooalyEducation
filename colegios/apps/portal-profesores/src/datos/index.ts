import { useCallback } from "react";
/**
 * Puente entre la API y las formas que ya consumen los componentes.
 *
 * Mismo criterio que en el portal de alumnos: se adapta lo que devuelve el
 * backend a las formas existentes en vez de reescribir las pantallas, porque
 * el diseño no tiene que cambiar por conectar los datos.
 */
import {
  api,
  autorDelUltimo,
  avanceDelCalendario,
  useAhora,
  useConsulta,
  useSesion,
  useMensajeria,
  type OpcionesMensajeria,
  formatoPeso,
  useSalaAsignacion,
  normalizarPausasSemanales,
  periodoVigente,
} from "@kooaly/api";
import {
  estiloDeCategoria,
  ESTILO_GENERICO,
  type CategoriaForo,
  type PostForo,
} from "../data/foro";
import type {
  Conversacion,
  Mensaje as MensajeChat,
  Persona,
} from "../data/mensajeria";
import type { Curso } from "../data/cursos";
import {
  HORAS_POR_VENCER,
  horasPara,
  porPrioridad,
  type Actividad,
  type ActividadEstado,
  type ActividadTipo,
} from "../data/actividades";
import type { ColorBloque } from "../data/horario";
import { coloresBloque } from "../data/horario";

/** Minutos desde medianoche a partir de un "HH:MM:SS" de Postgres. */
function aMinutos(hora: string): number {
  const [h, m] = hora.split(":");
  return Number(h) * 60 + Number(m);
}

export function slugDe(nombre: string): string {
  return nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const COLORES = Object.keys(coloresBloque) as ColorBloque[];

// ── Cuenta ──────────────────────────────────────────────────

export function useCuenta() {
  const { usuario } = useSesion();

  const nombre = usuario?.nombres ?? "";
  const apellido = usuario?.apellidos ?? "";
  const nombreCompleto = `${nombre} ${apellido}`.trim();

  return {
    nombre,
    apellido,
    nombreCompleto,
    iniciales:
      nombreCompleto
        .split(" ")
        .slice(0, 2)
        .map((p) => p[0] ?? "")
        .join("")
        .toUpperCase() || "?",
    email: usuario?.email ?? "",
    avatar: usuario?.avatarUrl ?? null,
    tipoCuenta: "Docente",
  };
}

/**
 * Legajo docente: código, especialidad, condición y tutorías.
 *
 * Lo administra el colegio, así que la pantalla lo enseña de solo lectura.
 */
export function useFichaDocente() {
  const consulta = useConsulta((senal) => api.miFichaDocente(senal), [], {
    temas: ["personas"],
  });
  const f = consulta.datos;
  const tutoria = f?.tutorias[0];

  /* Solo cuando hay tutoría: el hook no debería pedir una nómina que nadie va
     a mirar en el perfil de quien no tutela ninguna sección. */
  const nomina = useConsulta(
    (senal) =>
      tutoria ? api.nomina(tutoria.aulaId, senal) : Promise.resolve([]),
    [tutoria?.aulaId],
    { temas: ["matricula", "personas"] },
  );
  const alumnosTutelados = nomina.datos?.length;

  const anios = f?.ingresoEn
    ? new Date().getFullYear() - new Date(f.ingresoEn).getFullYear()
    : null;

  return {
    ...consulta,
    docencia: {
      codigo: f?.codigo ?? "—",
      cargo: tutoria ? "Docente tutor" : "Docente",
      especialidad: f?.especialidad ?? "—",
      gradoAcademico: "—",
      experiencia:
        anios === null ? "—" : `${anios} año${anios === 1 ? "" : "s"}`,
      sede: "Sede principal",
      jornada: f?.condicion === "nombrado" ? "Tiempo completo" : "Por horas",
      clases: f?.clases ?? 0,
      ingreso: f?.ingresoEn ?? "—",
    },
    tutoria: {
      esTutor: Boolean(tutoria),
      grado: tutoria?.grado ?? "",
      seccion: tutoria?.seccion ?? "",
      aula: tutoria ? `${tutoria.grado} ${tutoria.seccion}` : "",
      turno: tutoria?.turno ?? "",
      /* El número de tutelados no viene en el legajo; lo sabe la nómina del
         aula, y pedirla desde el perfil sería un viaje por un solo dato. */
      alumnos: alumnosTutelados ?? 0,
      desde: f?.ingresoEn ?? "—",
    },
  };
}

// ── Cursos que dicta ────────────────────────────────────────

/**
 * Las asignaciones del docente, en la forma `Curso` de las tarjetas.
 *
 * `progreso` es el avance del año lectivo y no un porcentaje de contenido
 * dictado: el backend no lleva la cuenta de lecciones vistas, y un número
 * inventado en una tarjeta de gestión es peor que uno modesto pero cierto.
 */
export function useCursos() {
  const ahora = useAhora();
  const clases = useConsulta((senal) => api.misClases(senal), [], {
    temas: ["programacion", "curriculo", "matricula"],
  });
  const horario = useConsulta((senal) => api.miHorario(senal), [], {
    temas: ["programacion"],
  });
  /* El año lectivo no tiene evento propio: lo fija el colegio antes de
     empezar y no se mueve a mitad de curso. */
  const anio = useConsulta((senal) => api.anioActivo(senal), [], { temas: ["institucion"] });

  const { porcentaje: avanceAnio } = avanceDelCalendario(
    anio.datos?.anio,
    anio.datos?.periodos ?? [],
    ahora,
  );

  const bloques = horario.datos ?? [];

  const cursos: Curso[] = (clases.datos ?? []).map((c) => {
    const suyos = bloques
      .filter((b) => b.asignacionId === c.id)
      .sort(
        (a, b) =>
          a.diaSemana - b.diaSemana || a.horaInicio.localeCompare(b.horaInicio),
      );
    const primero = suyos[0];

    return {
      /* La asignación es la clave real: el mismo curso puede dictarse en dos
         secciones, y con el slug del nombre las dos colisionarían. */
      id: c.id,
      cursoId: c.cursoId,
      area: c.cursoNombre,
      categoria: c.aula,
      categoriaBg: "bg-primary-container text-on-primary-container",
      titulo: c.cursoNombre,
      progreso: avanceAnio,
      horario: primero
        ? `${DIAS_CORTOS[primero.diaSemana - 1]}, ${primero.horaInicio.slice(0, 5)}`
        : "Sin horario",
      matriculados: c.alumnos,
      anio: anio.datos?.anio.anio ?? ahora.getFullYear(),
    };
  });

  return {
    cursos,
    cargando: clases.cargando || horario.cargando || anio.cargando,
    refrescando:
      clases.refrescando || horario.refrescando || anio.refrescando,
    error: clases.error ?? horario.error ?? anio.error,
    recargar: clases.recargar,
  };
}

const DIAS_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie"];

// ── Horario ─────────────────────────────────────────────────

export function useHorario() {
  const consulta = useConsulta((senal) => api.miHorario(senal), [], {
    temas: ["programacion"],
  });
  const crudos = consulta.datos ?? [];

  const nombres = [
    ...new Set(
      crudos.map((b) => b.cursoNombre).filter((n): n is string => Boolean(n)),
    ),
  ].sort();

  const bloques = normalizarPausasSemanales(
    crudos.map((b) => ({
    id: b.id,
    titulo:
      b.cursoNombre ??
      (b.tipo === "receso" ? "Receso" : b.tipo === "almuerzo" ? "Almuerzo" : "Clase"),
    cursoId: b.asignacionId ?? undefined,
    docente: b.docenteNombres ?? undefined,
    /* El aula conserva su lugar en los resúmenes laterales. */
    detalle: b.aulaNombre ?? b.ambiente ?? undefined,
    modalidad: b.modalidad,
    dia: b.diaSemana - 1,
    inicio: aMinutos(b.horaInicio),
    fin: aMinutos(b.horaFin),
    color: b.cursoNombre
      ? COLORES[nombres.indexOf(b.cursoNombre) % COLORES.length]
      : undefined,
    tipo: b.tipo === "clase" ? "clase" : (b.tipo as "receso" | "almuerzo"),
    })),
  );

  return { ...consulta, bloques };
}

// ── Actividades ─────────────────────────────────────────────

const TIPO: Record<string, ActividadTipo> = {
  tarea_calificada: "Tarea calificada",
  tarea_libre: "Tarea no calificada",
  evaluacion: "Evaluación",
  foro: "Foro",
};

/**
 * En qué punto está una actividad para el docente que la puso.
 *
 * Se mira en el orden en que le importa: lo que todavía no publicó, lo que aún
 * no abre, lo que está corriendo —y si cierra ya— y, una vez cerrada, si le
 * queda corrección por hacer.
 */
function estadoDocente(
  a: {
    publicada: boolean;
    abreEn: string | null;
    cierraEn: string | null;
    entregas: number;
    calificadas: number;
  },
  ahora: Date,
): ActividadEstado {
  if (!a.publicada) return "Borrador";
  if (a.abreEn && new Date(a.abreEn) > ahora) return "Programado";

  const cerrada = a.cierraEn !== null && new Date(a.cierraEn) < ahora;
  if (!cerrada) {
    if (a.cierraEn && horasPara(a.cierraEn, ahora) <= HORAS_POR_VENCER) {
      return "Por vencer";
    }
    return "Pendiente";
  }

  /* Cerrada. Lo único que le queda por hacer es corregir; si no llegó nada,
     no hay nada que corregir y se da por cerrada. */
  return a.entregas > a.calificadas ? "Por calificar" : "Calificado";
}

/**
 * Las actividades de todas sus clases, para la página de actividades.
 *
 * El orden lo decide `porPrioridad` y no la consulta: el backend devuelve por
 * fecha de cierre, que no es lo mismo que por urgencia —una evaluación de la
 * semana que viene sin publicar no va antes que la tarea que cierra esta
 * noche—.
 */
export function useActividadesDocente() {
  const ahora = useAhora();
  const consulta = useConsulta((senal) => api.misActividadesDocente(senal), [], {
    temas: ["actividades", "entregas", "calificacion"],
  });

  const actividades: Actividad[] = porPrioridad(
    (consulta.datos ?? []).map((a) => ({
      id: a.actividadId,
      tipo: TIPO[a.tipo] ?? "Tarea calificada",
      titulo: a.titulo,
      curso: a.cursoNombre,
      /* La asignación, que es lo que la ruta del temario espera. Antes iba
         aquí el id de la actividad y el enlace no llevaba a ninguna parte. */
      cursoId: a.asignacionId,
      asignacionId: a.asignacionId,
      vence: a.cierraEn ?? "",
      estado: estadoDocente(a, ahora),
      entregados: a.entregas,
      total: a.matriculados,
      calificados: a.calificadas,
    })),
  );

  return { ...consulta, actividades };
}

// ── Actividades por asignación ──────────────────────────────

/** Las actividades de una de sus clases, para revisarlas y publicarlas. */
export function useActividades(asignacionId: string | undefined) {
  return useConsulta(
    (senal) =>
      asignacionId
        ? api.actividadesDeAsignacion(asignacionId, senal)
        : Promise.resolve([]),
    [asignacionId],
    { temas: ["actividades", "entregas", "calificacion"] },
  );
}

// ── Nómina del aula ─────────────────────────────────────────

export function useNomina(aulaId: string | undefined) {
  return useConsulta(
    (senal) => (aulaId ? api.nomina(aulaId, senal) : Promise.resolve([])),
    [aulaId],
    { temas: ["matricula", "personas"] },
  );
}

// ── Avisos ──────────────────────────────────────────────────

export function useSinLeer() {
  const consulta = useConsulta((senal) => api.sinLeer(senal), []);
  return consulta.datos?.total ?? 0;
}

// ── Mensajería ──────────────────────────────────────────────

/**
 * La mensajería, traducida a las formas que ya pinta la pantalla.
 *
 * El grueso del trabajo —lista, hilo abierto, envío optimista, silenciar,
 * archivar— vive en `@kooaly/api` porque es idéntico en los cuatro portales.
 * Aquí solo se adapta la forma.
 */
export function useChat(opciones?: OpcionesMensajeria) {
  const m = useMensajeria(opciones);

  const conversaciones: Conversacion[] = m.chats.map((c) => {
    const otro = c.participantes.find((p) => p.usuarioId !== m.miId);
    return {
      id: c.id,
      nombre: c.titulo,
      avatar: otro?.avatarUrl ?? undefined,
      esGrupo: c.tipo === "grupo",
      participantes: c.participantes.map((p) => p.usuarioId),
      personaId: otro?.usuarioId,
      hora: c.ultimoMensajeEn ? horaCorta(c.ultimoMensajeEn) : "",
      /* Solo el hilo abierto trae mensajes; los demás se pintan con el
         adelanto que ya viene en el resumen. */
      mensajes: c.id === m.activaId ? mensajesDelHilo(m) : [],
      escribiendo: [],
      noLeidos: c.sinLeer || undefined,
      silenciada: c.silenciada,
      ultimoTexto: c.ultimoMensaje ?? undefined,
      ultimoAutor: autorDelUltimo(c, m.miId) ?? undefined,
      ultimoAdjunto: c.ultimoAdjunto ?? undefined,
    };
  });

  const gente: Persona[] = (m.activa?.participantes ?? []).map((p) => ({
    id: p.usuarioId,
    nombre: p.nombre,
    usuario: p.nombre,
    correo: "",
    rol: "profesor" as const,
    avatar: p.avatarUrl ?? undefined,
    online: false,
  }));

  const directorio: Persona[] = m.contactos.map((c) => ({
    id: c.usuarioId,
    nombre: c.nombre,
    usuario: c.relacion,
    correo: c.email,
    rol: "profesor" as const,
    avatar: c.avatarUrl ?? undefined,
    online: false,
  }));

  /* Se devuelve la conversación ya traducida y no el resumen crudo: la
     pantalla trabaja con `Conversacion`, y dejar que conviva con la forma del
     servidor obliga a recordar cuál es cuál en cada uso. */
  const activa = conversaciones.find((c) => c.id === m.activaId) ?? null;

  return { ...m, conversaciones, activa, gente, directorio };
}

/** Los mensajes del hilo abierto, en la forma de la burbuja. */
function mensajesDelHilo(m: ReturnType<typeof useMensajeria>): MensajeChat[] {
  let diaAnterior = "";

  return m.mensajes.map((x) => {
    const fecha = new Date(x.enviadoEn);
    const dia = fecha.toDateString();
    /* El separador de fecha se pone solo cuando cambia el día, que es como se
       lee un chat: no una etiqueta por mensaje. */
    const divisor = dia === diaAnterior ? undefined : etiquetaDia(fecha);
    diaAnterior = dia;

    return {
      id: x.id,
      autorId: x.mio ? "yo" : x.autorId,
      hora: horaCorta(x.enviadoEn),
      divisor,
      /* Sin texto si solo se adjuntó un archivo: la burbuja se salta el
         párrafo en vez de pintar uno vacío. */
      texto: x.cuerpo || undefined,
      adjuntos: x.adjuntos.length
        ? x.adjuntos.map((a) => ({
            id: a.id,
            nombre: a.nombre,
            peso: formatoPeso(a.bytes),
          }))
        : undefined,
    };
  });
}

const horaCorta = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

function etiquetaDia(fecha: Date): string {
  const hoy = new Date();
  const ayer = new Date(hoy);
  ayer.setDate(hoy.getDate() - 1);

  if (fecha.toDateString() === hoy.toDateString()) return "Hoy";
  if (fecha.toDateString() === ayer.toDateString()) return "Ayer";
  return fecha.toLocaleDateString("es-PE", {
    day: "numeric",
    month: "long",
  });
}

// ── Foro ────────────────────────────────────────────────────

/**
 * Las categorías del foro, con el glifo y el pastel que les toca en pantalla.
 *
 * Salen del backend: son las que el colegio tiene dadas de alta, y son las
 * únicas con las que se puede etiquetar un hilo. Antes el filtro se pintaba
 * con un catálogo escrito a mano en el portal, así que ofrecía materias que no
 * existían y publicaba con identificadores que el servidor no reconocía.
 */
export function useCategoriasForo() {
  const consulta = useConsulta((senal) => api.categoriasForo(senal), [], {
    temas: ["comunidad"],
  });

  /* El color de una materia sale de su lugar entre las materias, así dos
     nunca lo comparten: se cuenta aparte en cada grupo. */
  const porGrupo = { materia: 0, tipo: 0 };
  const categorias: CategoriaForo[] = (consulta.datos ?? []).map((c) => ({
    id: c.id,
    nombre: c.nombre,
    grupo: c.grupo,
    ...estiloDeCategoria(c.nombre, c.grupo, porGrupo[c.grupo]++),
  }));

  return {
    ...consulta,
    categorias,
    materias: categorias.filter((c) => c.grupo === "materia"),
    tipos: categorias.filter((c) => c.grupo === "tipo"),
    /** Los identificadores que espera el servidor, a partir de los nombres. */
    idsDe: (nombres: string[]) =>
      categorias.filter((c) => nombres.includes(c.nombre)).map((c) => c.id),
    /** El estilo de una categoría por su nombre, que es lo que traen los hilos. */
    estiloDe: (nombre: string) =>
      categorias.find((c) => c.nombre === nombre) ?? ESTILO_GENERICO,
  };
}

/** Antigüedad legible: «hace 3 h», «hace 2 d». */
export function hace(iso: string, ahora: Date): string {
  const minutos = Math.round(
    (ahora.getTime() - new Date(iso).getTime()) / 60000,
  );
  if (minutos < 1) return "recién";
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  if (dias < 30) return `hace ${dias} d`;
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "numeric",
    month: "short",
  });
}

/**
 * El aula (o las aulas) desde la que se puede ver el foro.
 *
 * Sin tutoría activa da una lista vacía —no es un error, el foro
 * simplemente no tiene nada que mostrar—; con más de una (un docente tutor
 * de varias secciones) la pantalla ofrece un selector.
 */
export function useMiAulaForo() {
  const consulta = useConsulta((senal) => api.miAulaForo(senal), [], {
    temas: ["comunidad", "matricula"],
  });
  return { ...consulta, aulas: consulta.datos ?? [] };
}

/** El listado del foro. */
export function useForo(orden: "reciente" | "votados" = "reciente", aulaId?: string) {
  const ahora = useAhora();
  const consulta = useConsulta(
    /* Sin aula todavía no se pide nada: a quien es tutor de varias el servidor
       le exige decir cuál, y la primera petición volvía siempre con error. */
    (senal) =>
      aulaId ? api.posts({ orden, aulaId }, senal) : Promise.resolve([]),
    [orden, aulaId],
    { temas: ["comunidad"] },
  );

  const posts: PostForo[] = (consulta.datos ?? []).map((p, i) => ({
    id: p.id,
    autor: p.autorNombre,
    docente: p.autorEsDocente,
    hace: hace(p.creadoEn, ahora),
    titulo: p.titulo,
    /* Los nombres tal como vienen: es lo que la base tiene declarado único
       y con lo que las pantallas filtran y buscan el estilo. */
    categorias: p.categorias,
    cuerpo: p.cuerpo,
    votos: p.votos,
    /* El listado no trae los cuerpos de las respuestas —serían kilobytes por
       hilo para pintar un número—, así que se rellena con marcadores cuya
       única función es que `respuestas.length` diga la verdad. */
    respuestas: Array.from({ length: p.respuestas }, (_, k) => ({
      id: `${p.id}-r${k}`,
      autor: "",
      hace: "",
      cuerpo: "",
      votos: 0,
    })),
    publicado: (consulta.datos?.length ?? 0) - i,
    votado: p.votado,
    fijado: p.fijado,
    puedoModerar: p.puedoModerar,
  }));

  return { ...consulta, posts };
}

/** Un hilo con sus respuestas. */
export function usePost(postId: string) {
  const ahora = useAhora();
  const consulta = useConsulta(
    (senal) => (postId ? api.post(postId, senal) : Promise.resolve(null)),
    [postId],
    { temas: ["comunidad"] },
  );

  const d = consulta.datos;
  const post: PostForo | null = d
    ? {
        id: d.id,
        autor: d.autorNombre,
        docente: d.autorEsDocente,
        hace: hace(d.creadoEn, ahora),
        titulo: d.titulo,
        categorias: d.categorias,
        cuerpo: d.cuerpo,
        votos: d.votos,
        respuestas: d.hilo.map((r) => ({
          id: r.id,
          autor: r.autorNombre,
          docente: r.autorEsDocente,
          hace: hace(r.creadoEn, ahora),
          cuerpo: r.cuerpo,
          votos: r.votos,
          votado: r.votado,
          respondeAId: r.respondeAId,
        })),
        publicado: 0,
        votado: d.votado,
        fijado: d.fijado,
        puedoModerar: d.puedoModerar,
      }
    : null;

  return { ...consulta, post };
}

/** Acciones del foro: votar, publicar y responder. */
export function useAccionesForo() {
  const votar = useCallback(
    (tipo: "post" | "respuesta", id: string) => api.votar(tipo, id, 1),
    [],
  );
  const publicar = useCallback(
    (datos: {
      titulo: string;
      cuerpo: string;
      categoriaIds?: string[];
      aulaId?: string;
    }) => api.publicarPost(datos),
    [],
  );
  /* Sin `respondeAId` contesta al tema; con él, a esa respuesta del hilo. */
  const responder = useCallback(
    (postId: string, cuerpo: string, respondeAId?: string) =>
      api.responderPost(postId, cuerpo, respondeAId),
    [],
  );
  /* Moderación: el servidor solo se la permite al tutor del aula. */
  const fijar = useCallback(
    (postId: string, fijado: boolean) => api.fijarPost(postId, fijado),
    [],
  );
  const eliminarPost = useCallback(
    (postId: string) => api.eliminarPost(postId),
    [],
  );
  const eliminarRespuesta = useCallback(
    (id: string) => api.eliminarRespuesta(id),
    [],
  );
  return { votar, publicar, responder, fijar, eliminarPost, eliminarRespuesta };
}

// ── Calificar ───────────────────────────────────────────────

/**
 * Las entregas de una actividad, para revisarlas.
 *
 * Es la pantalla donde el docente califica: la nota nace aquí, de un trabajo
 * entregado, y de ahí sube a la matriz de competencias. No al revés.
 */
export function useEntregas(actividadId: string | undefined) {
  const consulta = useConsulta(
    (senal) =>
      actividadId ? api.entregasDe(actividadId, senal) : Promise.resolve([]),
    [actividadId],
    { temas: ["entregas", "calificacion", "actividades"] },
  );
  return { ...consulta, entregas: consulta.datos ?? [] };
}

/** Poner nota a una entrega, con o sin desglose por criterio. */
export function useCalificar() {
  const calificar = useCallback(
    (datos: {
      entregaId: string;
      nota?: number;
      retroalimentacion?: string;
      criterios?: {
        actividadCriterioId: string;
        nota: number;
        comentario?: string;
      }[];
    }) => api.calificar(datos),
    [],
  );
  return { calificar };
}

/**
 * La matriz de notas de una de sus secciones.
 *
 * De lectura: sirve para ver cómo va el curso. Escribir una nota se hace
 * desde la actividad, que es de donde la nota sale.
 */
export function useMatrizDeSeccion(
  asignacionId: string | undefined,
  periodoId: string | undefined,
) {
  const consulta = useConsulta(
    (senal) =>
      asignacionId && periodoId
        ? api.matrizNotas(asignacionId, periodoId, senal)
        : Promise.resolve(null),
    [asignacionId, periodoId],
    { temas: ["calificacion", "entregas"] },
  );

  const { recargar } = consulta;

  /* Calificar una entrega —desde la revisión de una tarea o de una
     evaluación— actualiza la matriz sola, sin que el docente tenga que
     salir y volver a entrar a Calificaciones. Mismo patrón que
     `revision.ts`. El payload de `material:cambio` no lleva `periodoId`
     (solo lo lleva `nota:cambio`, el del canal personal del alumno), así
     que el filtro es por tipo de evento: `useSalaAsignacion` ya descarta lo
     que no sea de esta asignación.
     `consolidado_recalculado` entra también: es lo único que se emite
     cuando administración borra una nota manual y deja la celda en blanco
     de nuevo —borrar no dispara `entrega_calificada`, que avisaría al
     alumno de una nota que ya no existe—. */
  useSalaAsignacion(
    asignacionId,
    useCallback(
      (cambio) => {
        if (
          cambio.tipo === "calificacion.entrega_calificada" ||
          cambio.tipo === "calificacion.consolidado_recalculado"
        )
          recargar();
      },
      [recargar],
    ),
  );

  const m = consulta.datos;
  return {
    ...consulta,
    competencias: m?.competencias ?? [],
    /** Cada fila ya trae `promedioOficial`/`logroOficial` del backend. */
    alumnos: m?.alumnos ?? [],
    /** Las tareas calificadas del bimestre, y si cuentan para el promedio. */
    tareas: m?.tareas ?? SIN_TAREAS,
  };
}

const SIN_TAREAS = { incluidas: false, actividades: [] as { id: string; titulo: string }[] };

/** Los periodos del año lectivo. */
export function usePeriodos() {
  const anio = useConsulta((senal) => api.anioActivo(senal), [], { temas: ["institucion"] });
  const ahora = useAhora();
  const periodos = anio.datos?.periodos ?? [];

  return {
    periodos,
    /* Mismo criterio que `periodoVigente` de `@kooaly/api`, ahora extraído
       ahí porque portal-alumnos lo necesitaba igual: antes cada portal lo
       calculaba por su cuenta y con criterios distintos. */
    actual: periodoVigente(periodos, ahora),
    cargando: anio.cargando,
    error: anio.error,
  };
}
