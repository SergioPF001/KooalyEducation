/**
 * Puente entre la API y las formas que ya consumen los componentes.
 *
 * El portal entero se lee «desde» un hijo, así que casi todo lo de aquí toma
 * el `alumnoId` activo: es el contexto el que decide cuál, y estos hooks solo
 * traen lo suyo.
 */
import {
  api,
  autorDelUltimo,
  avanceDelCalendario,
  periodoVigente,
  useAhora,
  useConsulta,
  useMensajeria,
  useSesion,
  formatoPeso,
  type OpcionesMensajeria,
  normalizarPausasSemanales,
  type BloqueVista,
  type EntregaAgenda,
} from "@kooaly/api";
import type { Hijo } from "../data/hijos";
import type {
  Conversacion,
  Mensaje as MensajeChat,
  Persona,
} from "../data/mensajeria";

export function slugDe(nombre: string): string {
  return nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function aMinutos(hora: string): number {
  const [h, m] = hora.split(":");
  return Number(h) * 60 + Number(m);
}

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
    tipoCuenta: "Apoderado",
  };
}

/**
 * La ficha propia del apoderado. El contenido académico siempre se lee desde
 * el hijo elegido, pero el perfil pertenece a quien inició sesión y por eso
 * no depende del selector superior.
 */
export function usePerfilApoderado() {
  const consulta = useConsulta((senal) => api.miPerfil(senal), [], {
    temas: ["personas", "matricula"],
  });
  return { ...consulta, perfil: consulta.datos };
}

/** El año lectivo en curso; lo rotulan varias pantallas. */
export function useAnioActivo(): number {
  const consulta = useConsulta((senal) => api.anioActivo(senal), [], {
    temas: ["institucion"],
  });
  const ahora = useAhora();
  return consulta.datos?.anio.anio ?? ahora.getFullYear();
}

// ── Pupilos ─────────────────────────────────────────────────

/**
 * Los hijos a cargo, en la forma que espera el selector.
 *
 * Trae también `matriculaId` y `aulaId`, que son las claves con las que el
 * resto del portal pide el estado de cuenta y el horario. Sin ellas habría que
 * pedir una ficha más por cada hijo solo para poder preguntar lo siguiente.
 */
export function usePupilos() {
  const consulta = useConsulta((senal) => api.misPupilos(senal), [], {
    temas: ["matricula", "personas"],
  });

  const hijos: Hijo[] = (consulta.datos ?? []).map((p) => ({
    id: p.alumnoId,
    nombre: `${p.nombres} ${p.apellidos}`,
    grado: p.aulaNombre ?? "Sin matrícula activa",
    nivel: p.aulaNombre ?? "—",
    avatar: p.avatarUrl ?? "",
    codigo: p.codigo,
    matriculaId: p.matriculaId,
    aulaId: p.aulaId,
  }));

  return { ...consulta, hijos };
}

/**
 * Los cursos del hijo seleccionado para el resumen del apoderado.
 *
 * El avance representa la parte transcurrida del año lectivo —la misma señal
 * que ve el alumno— y no una nota ni una entrega. Así una tarjeta recién
 * asignada no parece terminada solo porque todavía no tenga calificaciones.
 */
export function useCursosInicioDelHijo(alumnoId: string | null) {
  const cursos = useConsulta(
    (senal) =>
      alumnoId ? api.cursosDeAlumno(alumnoId, senal) : Promise.resolve([]),
    [alumnoId],
    { temas: ["programacion", "matricula"] },
  );
  const anio = useConsulta((senal) => api.anioActivo(senal), [], {
    temas: ["institucion"],
  });
  const ahora = useAhora();

  const { porcentaje: progreso, finalizado } = avanceDelCalendario(
    anio.datos?.anio,
    anio.datos?.periodos ?? [],
    ahora,
  );

  return {
    cursos: (cursos.datos ?? []).map((curso) => ({
      ...curso,
      titulo: curso.curso,
      profesor: curso.docente,
      progreso,
      finalizado,
    })),
    cargando: cursos.cargando || anio.cargando,
    refrescando: cursos.refrescando || anio.refrescando,
    error: cursos.error ?? anio.error,
    recargar: cursos.recargar,
  };
}

// ── Notas del hijo activo ───────────────────────────────────

export function useNotasDe(alumnoId: string | null, periodoOverride?: string) {
  const anio = useConsulta((senal) => api.anioActivo(senal), [], { temas: ["institucion"] });
  const periodos = anio.datos?.periodos ?? [];

  /* El mismo periodo vigente que abre el portal del alumno, salvo que la
     persona elija explícitamente otro desde el selector de notas. */
  const periodoId = periodoOverride ?? periodoVigente(periodos)?.id;

  const detalle = useConsulta(
    (senal) =>
      alumnoId && periodoId
        ? api.detalleNotas(alumnoId, periodoId, senal)
        : Promise.resolve([]),
    [alumnoId, periodoId],
    { temas: ["calificacion"] },
  );

  const libreta = useConsulta(
    (senal) =>
      alumnoId && periodoId
        ? api.libreta(alumnoId, periodoId, senal)
        : Promise.resolve([]),
    [alumnoId, periodoId],
    { temas: ["calificacion"] },
  );

  return {
    cursos: detalle.datos ?? [],
    resumen: libreta.datos ?? [],
    periodos,
    periodoId,
    cargando: anio.cargando || detalle.cargando || libreta.cargando,
    refrescando:
      anio.refrescando || detalle.refrescando || libreta.refrescando,
    error: anio.error ?? detalle.error ?? libreta.error,
    recargar: () => {
      detalle.recargar();
      libreta.recargar();
    },
  };
}

// ── Horario del hijo activo ─────────────────────────────────

export interface BloqueClase {
  id: string;
  titulo: string;
  profesor: string | null;
  ambiente: string | null;
  tipo: 'clase' | 'receso' | 'almuerzo';
  modalidad: 'presencial' | 'virtual';
  color?: 'blue' | 'green' | 'purple' | 'orange' | 'red' | 'cyan' | 'yellow' | 'pink' | 'teal';
  /** 0 = lunes, para encajar con la rejilla del calendario. */
  dia: number | null;
  inicio: number;
  fin: number;
}

export function useHorarioDe(alumnoId: string | null) {
  const consulta = useConsulta(
    (senal) =>
      alumnoId ? api.horarioDeAlumno(alumnoId, senal) : Promise.resolve([]),
    [alumnoId],
    { temas: ["programacion"] },
  );

  const crudos = consulta.datos ?? [];
  const nombres = [...new Set(crudos.map(b => b.cursoNombre).filter((n): n is string => Boolean(n)))].sort();
  const colores = ['blue', 'green', 'purple', 'orange', 'red', 'cyan', 'yellow', 'pink', 'teal'] as const;
  const bloques: BloqueClase[] = normalizarPausasSemanales(crudos.map(
    (b: BloqueVista) => ({
      id: b.id,
      titulo: b.cursoNombre ?? (b.tipo === 'receso' ? 'Receso' : b.tipo === 'almuerzo' ? 'Almuerzo' : 'Clase'),
      profesor: b.docenteNombres,
      ambiente: b.ambiente,
      tipo: b.tipo === 'clase' ? 'clase' as const : b.tipo as 'receso' | 'almuerzo',
      modalidad: b.modalidad,
      color: b.cursoNombre ? colores[nombres.indexOf(b.cursoNombre) % colores.length] : undefined,
      dia: b.tipo === 'clase' ? b.diaSemana - 1 : null,
      inicio: aMinutos(b.horaInicio),
      fin: aMinutos(b.horaFin),
    }),
  ));

  return { ...consulta, bloques };
}

/** Las entregas publicadas de los cursos del hijo activo, con sus fechas reales. */
export function useEntregasHorarioDe(alumnoId: string | null) {
  const consulta = useConsulta(async senal => {
    if (!alumnoId) return [] as EntregaAgenda[];
    const cursos = await api.cursosDeAlumno(alumnoId, senal);
    const porCurso = await Promise.all(cursos.map(async curso => {
      const actividades = await api.resumenDeActividades(curso.id, senal);
      return actividades.filter(a => a.publicadaEn !== null).map(a => ({
        id: a.id,
        titulo: a.titulo,
        curso: curso.curso,
        vence: a.cierraEn ?? '',
        docente: curso.docente,
        ruta: `/clases/${curso.id}`,
        tipo: a.tipo === 'evaluacion' ? 'Evaluación' : a.tipo === 'foro' ? 'Foro' : 'Tarea',
      }));
    }));
    return porCurso.flat();
  }, [alumnoId], { temas: ['actividades', 'programacion', 'matricula'] });
  return { ...consulta, entregas: consulta.cargando ? [] : consulta.datos ?? [] };
}

// ── Pagos del hijo activo ───────────────────────────────────

/**
 * Lo que se debe y lo que ya se pagó.
 *
 * Las dos preguntas van juntas porque la pantalla las enseña juntas, pero son
 * dos llamadas: el saldo se mira mucho más a menudo que el historial completo,
 * y cachearlos con el mismo criterio sería desperdiciar la caché del servidor.
 */
export function usePagosDe(matriculaId: string | null) {
  const cuenta = useConsulta(
    (senal) =>
      matriculaId
        ? api.estadoCuenta(matriculaId, senal)
        : Promise.resolve(null),
    [matriculaId],
    { temas: ["tesoreria"] },
  );

  const historial = useConsulta(
    (senal) =>
      matriculaId
        ? api.historialPagos(matriculaId, senal)
        : Promise.resolve([]),
    [matriculaId],
    { temas: ["tesoreria"] },
  );

  return {
    deudaTotal: cuenta.datos?.deudaTotal ?? 0,
    cargos: cuenta.datos?.cargos ?? [],
    pagos: historial.datos ?? [],
    cargando: cuenta.cargando || historial.cargando,
    refrescando: cuenta.refrescando || historial.refrescando,
    error: cuenta.error ?? historial.error,
    recargar: cuenta.recargar,
  };
}

/**
 * A dónde puede pagar la familia: las cuentas, el Yape y el Plin que publicó
 * el colegio, y si puede pagar en línea. Cambia en vivo si tesorería lo
 * actualiza desde Configuración.
 */
export function useFormasDePago() {
  const consulta = useConsulta((senal) => api.formasDePago(senal), [], {
    temas: ["tesoreria"],
  });
  return {
    formas: consulta.datos,
    cargando: consulta.cargando,
    error: consulta.error,
  };
}

// ── Tareas del hijo activo ──────────────────────────────────

/**
 * Asistencia del mes en curso.
 *
 * De día 1 a hoy: contar como ausencias las clases que aún no se han dictado
 * hundiría el porcentaje al principio de cada mes.
 */
export function useAsistenciaDe(alumnoId: string | null) {
  const hoy = useAhora();
  const desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1)
    .toISOString()
    .slice(0, 10);
  const hasta = hoy.toISOString().slice(0, 10);

  return useConsulta(
    (senal) =>
      alumnoId
        ? api.resumenAsistencia(alumnoId, desde, hasta, senal)
        : Promise.resolve(null),
    [alumnoId, desde, hasta],
    { temas: ["asistencia"] },
  );
}

/** El mes de asistencia del hijo, jornada por jornada, para la rejilla del
 * portal. Se pide por separado del resumen porque responden a preguntas
 * distintas: el resumen cuenta clases y la rejilla muestra fechas. */
export function useDiasAsistenciaDe(alumnoId: string | null) {
  const hoy = useAhora();
  const desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1)
    .toISOString()
    .slice(0, 10);
  const hasta = hoy.toISOString().slice(0, 10);
  const consulta = useConsulta(
    (senal) =>
      alumnoId
        ? api.diasDeAsistencia(alumnoId, desde, hasta, senal)
        : Promise.resolve([]),
    [alumnoId, desde, hasta],
    { temas: ["asistencia"] },
  );
  return { ...consulta, dias: consulta.datos ?? [] };
}

// ── Mensajería ──────────────────────────────────────────────

/**
 * La mensajería, traducida a las formas que ya pinta la pantalla.
 *
 * El grueso —lista, hilo abierto, envío optimista, adjuntos, silenciar,
 * archivar— vive en `@kooaly/api` porque es idéntico en los cuatro portales.
 * Aquí solo se adapta la forma: la pantalla de padres trae su propio modelo,
 * con el autor y el avatar dentro de cada mensaje en vez de resolverlos
 * contra la lista de participantes.
 */
export function useChat(opciones?: OpcionesMensajeria) {
  const m = useMensajeria(opciones);

  const conversaciones: Conversacion[] = m.chats.map((c) => {
    const otro = c.participantes.find((p) => p.usuarioId !== m.miId);
    return {
      id: c.id,
      nombre: c.titulo,
      avatar: otro?.avatarUrl ?? "",
      clase: undefined,
      esGrupo: c.tipo === "grupo",
      participantes: c.participantes.map((p) => p.usuarioId),
      personaId: otro?.usuarioId,
      hora: c.ultimoMensajeEn ? horaCorta(c.ultimoMensajeEn) : "",
      /* Solo el hilo abierto trae mensajes; los demás se pintan con el
         adelanto que ya viene en el resumen. */
      mensajes: c.id === m.activaId ? mensajesDelHilo(m) : [],
      escribiendo: [],
      silenciada: c.silenciada,
      bloqueada: c.bloqueada,
      noLeidos: c.sinLeer || undefined,
      ultimoTexto: c.ultimoMensaje ?? undefined,
      ultimoAutor: autorDelUltimo(c, m.miId) ?? undefined,
      ultimoAdjunto: c.ultimoAdjunto ?? undefined,
    };
  });

  /**
   * El directorio.
   *
   * Un apoderado solo ve a los docentes de sus pupilos: quién sale aquí lo
   * decide el backend, no la pantalla, porque abrir el directorio entero
   * convertiría el chat en un canal de cualquiera con cualquiera.
   *
   * Llega una fila por docente y por hijo, así que con varios hijos cada uno
   * tiene su bloque, y quien enseña a dos sale en los dos.
   */
  const directorio: Persona[] = m.contactos.map((c) => ({
    id: c.usuarioId,
    nombre: c.nombre,
    usuario: c.relacion,
    relacion: c.relacion,
    grupo: c.alumno ? `Docentes de ${c.alumno}` : undefined,
    etiqueta: c.esTutor ? "Tutor" : undefined,
    correo: c.email,
    rol: "profesor" as const,
    avatar: c.avatarUrl ?? "",
    online: false,
  }));

  /* La cabecera y las burbujas resuelven la identidad desde los participantes
     del hilo, igual que el portal de alumnos. */
  const gente: Persona[] = (m.activa?.participantes ?? []).map((p) => ({
    id: p.usuarioId,
    nombre: p.nombre,
    usuario: p.nombre,
    correo: "",
    rol: "profesor" as const,
    avatar: p.avatarUrl ?? "",
    online: false,
  }));

  const activa = conversaciones.find((c) => c.id === m.activaId) ?? null;

  return { ...m, conversaciones, activa, gente, directorio };
}

/** Los mensajes del hilo abierto, en la forma de la burbuja de este portal. */
function mensajesDelHilo(m: ReturnType<typeof useMensajeria>): MensajeChat[] {
  let diaAnterior = "";
  return m.mensajes.map((x) => {
    const fecha = new Date(x.enviadoEn);
    const dia = fecha.toDateString();
    const divisor = dia === diaAnterior ? undefined : etiquetaDia(fecha);
    diaAnterior = dia;
    return {
      id: x.id,
      autorId: x.mio ? "yo" : x.autorId,
      hora: horaCorta(x.enviadoEn),
      divisor,
      /* Sin texto si solo se adjuntó un archivo: la burbuja se salta el párrafo
         en vez de pintar uno vacío. */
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
  return fecha.toLocaleDateString("es-PE", { day: "numeric", month: "long" });
}
