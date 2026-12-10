/**
 * Política de caché: qué se guarda, de qué depende y qué lo tira.
 *
 * ── El problema de fondo ────────────────────────────────────
 *
 * Cachear es fácil; acordarse de invalidar, no. El patrón de contador de
 * versión resuelve la parte mecánica —al escribir se incrementa el contador de
 * la entidad y todas las claves de la versión anterior quedan inalcanzables de
 * golpe, sin recorrer el espacio de claves ni borrar nada—, pero deja la parte
 * difícil repartida: cada lectura monta su clave por su cuenta y cada escritura
 * decide por su cuenta qué contadores mueve. Las dos mitades solo se tocan si
 * alguien se acuerda, y cuando no se acuerda no falla nada: simplemente se
 * sirve un dato viejo durante horas.
 *
 * Eso fue exactamente lo que pasó aquí. Una auditoría cruzando las dos listas
 * encontró cuatro agujeros:
 *
 *   · el catálogo de cursos se cacheaba **sin contador en la clave**, así que
 *     `crearCurso` incrementaba un contador que nadie leía: un curso nuevo
 *     tardaba hasta 24 h en aparecer;
 *   · las competencias de un curso dependían de `curso`, que no incrementaba
 *     nadie;
 *   · los cursos de un alumno dependían de `alumno`, que matricular no
 *     incrementaba: al matricular a alguien, sus cursos tardaban 12 h en
 *     salir;
 *   · el tablero leía el contador `institucion:<id real>` y el consumidor del
 *     evento incrementaba `institucion:global` —otro contador distinto—.
 *
 * Ninguno daba error. Los cuatro daban datos viejos.
 *
 * ── La metodología ──────────────────────────────────────────
 *
 * Declarar las dos mitades en un solo sitio —este— y derivar de la declaración
 * tanto la clave como la invalidación:
 *
 *   · `Entidad` es un vocabulario **cerrado**: un nombre mal escrito no
 *     compila, que es como se perdía `institucion:global`.
 *   · `LECTURAS` dice, por cada cosa cacheada, de qué entidades deriva. La
 *     clave se construye a partir de ahí, así que ya no se puede olvidar meter
 *     el contador —el fallo del catálogo deja de ser representable—.
 *   · `CAMBIOS` dice, por cada cambio del dominio, qué entidades toca. La
 *     escritura nombra el cambio, no los contadores.
 *   · Una prueba cruza las dos tablas y falla si alguna entidad aparece en una
 *     y no en la otra. Es lo que convierte la disciplina en algo comprobable
 *     en vez de algo que se recuerda.
 *
 * ── Y lo que no se cachea ───────────────────────────────────
 *
 * Está abajo, en `NO_SE_CACHEA`, con el motivo. Es tan parte de la política
 * como lo que sí se guarda.
 */

/**
 * Versión del esquema de las respuestas cacheadas.
 *
 * Se sube cuando un despliegue cambia la *forma* de algo que se cachea, no
 * cuando cambian los datos: los contadores por entidad cubren lo segundo, pero
 * no lo primero. Sin subirla, un campo nuevo —el nombre del tutor en la lista
 * de aulas, por ejemplo— no aparece hasta que expire el TTL.
 *
 * Historial:
 *   v1 → primera versión.
 *   v2 → `AulaConOcupacion` incorpora `tutorNombre`; `FilaNomina`, el correo,
 *        el apoderado y las fechas.
 *   v3 → las claves pasan a derivarse de `LECTURAS`, y varias ganan contadores
 *        que antes no tenían. Sin subirla, las claves viejas —sin versión—
 *        seguirían sirviéndose hasta agotar su TTL de un día.
 *   v4 → los bloques de horario incorporan `modalidad` y `aulaNombre`.
 *   v5 → las aulas del año incorporan `gradoId`, `anioLectivoId` y
 *        `matriculaAbierta`. Sin subirla, la lista vieja llegaba sin
 *        `matriculaAbierta` y el panel leía cada aula como cerrada.
 *   v6 → la migración `RestaurarBimestres` devuelve a cada año sus cuatro
 *        bimestres; la lista de periodos cacheada tenía solo el I.
 *   v7 → las áreas de los selectores incorporan `orden` y `cursos`, que usa
 *        la pantalla de configuración para saber cuáles se pueden borrar.
 *   v8 → el año activo incorpora `tipoPeriodo`.
 *   v9 → la migración `CodigosCortos` renumera alumnos y docentes
 *        (`A000001`, `P000001`); las nóminas cacheadas traían los viejos.
 *   v10 → la nómina incorpora `avatarUrl`; sin una clave nueva los retratos
 *         recién cargados no aparecerían hasta el vencimiento del caché.
 */
export const ESQUEMA = 'v10';

/* ────────────────────────────────────────────────────────────
   El vocabulario
   ──────────────────────────────────────────────────────────── */

/**
 * Las entidades cuyo cambio invalida algo.
 *
 * Cerrado a propósito: es lo que hace que `'institucion'` escrito en un sitio
 * y `'institucuon'` en otro sea un error de compilación y no una caché que
 * nunca se limpia.
 *
 * Dos no son filas de ninguna tabla y llevan `ID_UNICO`:
 *
 *   · `catalogo` — la configuración académica: áreas, cursos, niveles, grados
 *     y qué año lectivo está en curso. Cambia una o dos veces al año.
 *   · `tablero` — las cifras que resume administración. Se mueven con cada
 *     pago y cada matrícula.
 *
 * Van separados y no como un único «institución» porque tienen ritmos
 * opuestos: meterlos juntos convertiría el catálogo, que aguanta un día, en
 * algo que se tira cada vez que alguien paga una pensión.
 */
export type Entidad =
  | 'alumno'
  | 'anio'
  | 'apoderado'
  | 'aula'
  | 'catalogo'
  | 'curso'
  | 'docente'
  /** El foro de un aula; su id es el del aula. */
  | 'foro'
  /** La cartelera de anuncios de un colegio; su id es el de la institución. */
  | 'cartelera'
  | 'leccion'
  | 'tablero'
  | 'usuario';

/**
 * El identificador de las entidades que no son una fila.
 *
 * Hay un solo contador para todo el catálogo y otro para todo el tablero, así
 * que crear un curso tira también las competencias cacheadas de los demás.
 * Es invalidar de más, y esa es la dirección segura: de más cuesta una
 * consulta, de menos da un dato falso.
 */
export const ID_UNICO = '*';

/** Familias de claves. Cada una se mide por separado en las métricas de acierto. */
export type Familia =
  | 'catalogo'
  | 'horario'
  | 'anio'
  | 'panel'
  | 'contador'
  | 'tablero'
  | 'alcance'
  | 'archivo'
  | 'foro';

/**
 * Vida de cada familia.
 *
 * Es red de seguridad, no estrategia: lo que de verdad invalida es el cambio
 * declarado. Estos plazos solo acotan cuánto puede durar una incoherencia si
 * un evento se perdiera, y por eso lo que cambia seguido dura poco aunque
 * tenga su invalidación.
 */
export const TTL: Record<Familia, number> = {
  catalogo: 24 * 60 * 60,
  horario: 12 * 60 * 60,
  anio: 6 * 60 * 60,
  panel: 30 * 60,
  contador: 60,
  tablero: 5 * 60,
  alcance: 10 * 60,
  archivo: 13 * 60,
  /* Se invalida al escribir, así que el TTL solo acota lo que quedaría si
     una invalidación se perdiera. */
  foro: 10 * 60,
};

/* ────────────────────────────────────────────────────────────
   Lo que se cachea
   ──────────────────────────────────────────────────────────── */

interface Lectura {
  familia: Familia;
  /** De qué entidades deriva el valor. El orden fija el de la clave. */
  depende: readonly Entidad[];
}

/**
 * Cada cosa que se cachea, con su familia y sus dependencias.
 *
 * El nombre es `familia:asunto` y se usa tal cual en la clave, así que leerlo
 * en Redis dice de dónde salió.
 */
export const LECTURAS = {
  /* Plan de estudios: áreas con sus cursos, y niveles con sus grados. */
  'catalogo:areas-cursos': { familia: 'catalogo', depende: ['catalogo'] },
  /* Las áreas a secas, para los selectores: la misma dependencia, otra forma. */
  'catalogo:areas': { familia: 'catalogo', depende: ['catalogo'] },
  'catalogo:niveles': { familia: 'catalogo', depende: ['catalogo'] },
  /* Las competencias son del curso, pero también se rehacen si el plan de
     estudios cambia debajo. */
  'catalogo:competencias': { familia: 'catalogo', depende: ['curso'] },
  'catalogo:leccion': { familia: 'catalogo', depende: ['leccion'] },

  /* El año en curso cuelga de `catalogo` y no de `anio`: la pregunta es
     *cuál* es el año activo, así que no puede depender del que aún no se
     conoce. Abrir un año lectivo es un cambio de la configuración académica,
     del mismo orden que revisar el plan de estudios. */
  'anio:activo': { familia: 'anio', depende: ['catalogo'] },

  'anio:periodos': { familia: 'anio', depende: ['anio'] },
  'anio:aulas': { familia: 'anio', depende: ['anio'] },

  'panel:nomina': { familia: 'panel', depende: ['aula'] },
  /* Los anuncios vigentes de la cartelera, por colegio, audiencia y día: la
     fecha va en la clave, así al cambiar el día se arma la lista nueva sola. */
  'panel:cartelera': { familia: 'panel', depende: ['cartelera'] },

  'contador:sin-leer': { familia: 'contador', depende: ['usuario'] },
  /* Comprueba que una cuenta siga activa sin consultar Postgres en cada JWT.
     Una baja o suspensión incrementa la versión de `usuario` y hace que la
     siguiente petición vuelva a validar la fuente de verdad de inmediato. */
  'contador:cuenta-activa': { familia: 'contador', depende: ['usuario'] },

  'horario:aula': { familia: 'horario', depende: ['aula'] },
  'horario:docente': { familia: 'horario', depende: ['docente'] },
  'horario:asignaciones-aula': { familia: 'horario', depende: ['aula'] },
  /*
   * Los cursos de un alumno dependen de dos cosas y por eso llevan dos
   * contadores: de su matrícula —si lo cambian de aula, cambian sus cursos— y
   * del aula —si al aula le asignan un curso, le cambian a él también—.
   *
   * Con solo `alumno` haría falta que asignar un curso recorriera la nómina
   * entera para tocar a cada matriculado. Con el contador del aula, una sola
   * escritura los alcanza a todos.
   */
  'horario:cursos-alumno': { familia: 'horario', depende: ['alumno', 'aula'] },

  'tablero:admin': { familia: 'tablero', depende: ['tablero'] },

  /* El foro de un aula: el listado de temas y cada hilo con sus respuestas.
     Lo mismo para todos los del aula —lo que depende de quién mira, como si
     ya votó o si puede moderar, se calcula aparte y no se cachea—. Cualquier
     escritura en ese foro sube su versión y tira las dos. */
  'foro:temas': { familia: 'foro', depende: ['foro'] },
  'foro:hilo': { familia: 'foro', depende: ['foro'] },

  'alcance:pupilos': { familia: 'alcance', depende: ['apoderado'] },
  'alcance:asignaciones': { familia: 'alcance', depende: ['docente'] },
} as const satisfies Record<string, Lectura>;

export type NombreLectura = keyof typeof LECTURAS;

/* ────────────────────────────────────────────────────────────
   Lo que la tira
   ──────────────────────────────────────────────────────────── */

/**
 * Qué entidades toca cada cambio del dominio.
 *
 * La escritura nombra el cambio —`'alumno.matriculado'`— y no los contadores,
 * de modo que la decisión de a qué afecta se toma una vez y aquí. Si mañana
 * matricular tiene que tirar algo más, se añade en esta línea y todas las
 * llamadas lo heredan.
 */
export const CAMBIOS = {
  // ── Matrícula ───────────────────────────────────────────
  'alumno.matriculado': ['aula', 'anio', 'alumno', 'tablero'],
  'alumno.trasladado': ['aula', 'anio', 'alumno'],
  'alumno.retirado': ['aula', 'anio', 'alumno', 'tablero'],
  'aula.creada': ['anio'],
  'aula.modificada': ['aula', 'anio'],
  'aula.eliminada': ['aula', 'anio', 'tablero'],

  // ── Plan de estudios ────────────────────────────────────
  'curso.creado': ['catalogo'],
  'curso.modificado': ['catalogo', 'curso'],
  'curso.eliminado': ['catalogo', 'curso'],
  'area.modificada': ['catalogo'],
  'periodo.cerrado': ['anio'],
  /* El tipo de periodo va en el año activo, que cuelga del catálogo. */
  'periodos.modificados': ['anio', 'catalogo'],
  'anio.abierto': ['catalogo'],

  // ── Programación ────────────────────────────────────────
  /* Asignar toca el aula —de ahí cuelgan el horario, las asignaciones y los
     cursos de cada matriculado— y al docente, que suma una clase. */
  'asignacion.creada': ['aula', 'docente'],
  'asignacion.retirada': ['aula', 'docente'],
  /* Cambiar el docente toca a los dos: uno pierde la clase y el otro la gana.
     Se invalida una vez por cada docente. */
  'asignacion.reasignada': ['aula', 'docente'],
  'horario.modificado': ['aula'],
  /* El horario del docente usa su propio contador: una modificación de un
     bloque no debe dejarle doce horas la versión anterior en Redis. */
  'horario.docente.modificado': ['docente'],

  // ── Contenido ───────────────────────────────────────────
  'leccion.modificada': ['leccion'],

  // ── Personas ────────────────────────────────────────────
  'cuenta.modificada': ['usuario'],
  'vinculo.modificado': ['apoderado'],

  // ── Comunicación ────────────────────────────────────────
  'notificacion.repartida': ['usuario'],
  'mensaje.enviado': ['usuario'],
  'mensajes.leidos': ['usuario'],
  /* Publicar, responder, votar, fijar o borrar en el foro de un aula. Los
     votos también: cambian el número que muestran el listado y el hilo. */
  'foro.modificado': ['foro'],
  'cartelera.modificada': ['cartelera'],

  // ── Académico y tesorería ───────────────────────────────
  'nota.registrada': ['alumno', 'tablero'],
  'cifras.movidas': ['tablero'],
} as const satisfies Record<string, readonly Entidad[]>;

export type NombreCambio = keyof typeof CAMBIOS;

/**
 * Lo que **no** se cachea, y por qué.
 *
 * Va escrito porque una decisión de no cachear que solo vive en la cabeza de
 * quien la tomó se deshace sola: el día que alguien vea una consulta lenta,
 * envolverá en caché lo primero que encuentre.
 *
 * La regla: se cachea lo que se lee mucho más de lo que se escribe y cuya
 * antigüedad, si la invalidación fallara, sería un incordio y no un daño. Una
 * nota vista con cinco minutos de retraso no es un incordio; es una nota
 * equivocada delante de una familia.
 */
export const NO_SE_CACHEA = {
  notas:
    'Cambian mientras el docente corrige y las mira la familia en el acto.',
  entregas:
    'Se escriben y se leen a la vez; el archivo recién subido tiene que estar.',
  actividades:
    'La fecha de cierre decide si una entrega llega a tiempo. Un plazo viejo acepta tarde o rechaza a tiempo.',
  asistencia:
    'Se toma y se consulta el mismo día, y corregir una falta es urgente.',
  pagos: 'Dinero. Se lee de la base, siempre.',
} as const;

/* ────────────────────────────────────────────────────────────
   Construcción de claves
   ──────────────────────────────────────────────────────────── */

/** Contador de versión de una entidad. */
export function claveVersion(entidad: Entidad, id: string): string {
  return `${ESQUEMA}:ver:${entidad}:${id}`;
}

/**
 * Clave de un valor cacheado.
 *
 * `partes` distingue las instancias dentro de una lectura —el aula concreta,
 * el alumno concreto— y `versiones` son los contadores de `depende`, en su
 * mismo orden. Las dos las pone `CacheService` a partir de la declaración: no
 * se llama a mano.
 */
export function clave(
  lectura: NombreLectura,
  partes: readonly (string | number)[],
  versiones: readonly number[] = [],
): string {
  const cuerpo = partes.length ? `:${partes.join(':')}` : '';
  const sufijo = versiones.length ? `:${versiones.join('.')}` : '';
  return `${ESQUEMA}:${lectura}${cuerpo}${sufijo}`;
}

/** Los «no existe» se cachean poco: es lo que frena el sondeo de identificadores. */
export const TTL_NEGATIVO = 30;

/** Cuánto puede tener tomado el cerrojo quien está refrescando. */
export const TTL_CERROJO = 10;

/** Cerrojo de refresco de una clave concreta. */
export function claveCerrojo(clave: string): string {
  return `${clave}:cerrojo`;
}
