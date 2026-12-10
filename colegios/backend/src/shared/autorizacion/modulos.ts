/**
 * Los módulos del panel de administración que se pueden delegar.
 *
 * La administración completa —el rol `admin`— los tiene todos. Además, la
 * cuenta de dirección puede darle a otra cuenta —un docente que coordina las
 * aulas, un apoderado que lleva la caja— solo algunos. Cada módulo es un rol
 * propio, `admin_<clave>`, con los permisos que usan sus pantallas: así el
 * reparto viaja por el mismo camino que el resto —`usuario_roles`, expandido
 * en el token al iniciar sesión— y los guardas de siempre lo hacen cumplir sin
 * saber nada de delegaciones.
 *
 * Cada lista de permisos sale de los endpoints que llaman las pantallas del
 * módulo, no de una idea de lo que «debería» poder: si le faltara uno, la
 * pantalla se abriría y fallaría a medias.
 */
export const MODULOS_ADMIN = {
  aulas: {
    nombre: 'Aulas',
    descripcion: 'Aulas, su horario, matrícula, material y notas del aula',
    permisos: [
      'aula:gestionar',
      'horario:gestionar',
      'matricula:gestionar',
      'usuario:ver',
      'actividad:publicar',
      'actividad:editar',
      'contenido:gestionar',
      'entrega:ver',
      'nota:ver',
      'nota:calificar',
      'asistencia:ver',
      'asistencia:registrar',
    ],
  },
  cursos: {
    nombre: 'Cursos',
    descripcion: 'Catálogo de cursos, sus competencias, docentes y material',
    permisos: [
      'curso:gestionar',
      'competencia:gestionar',
      'horario:gestionar',
      'usuario:ver',
      'actividad:publicar',
      'actividad:editar',
      'contenido:gestionar',
      'entrega:ver',
      'nota:ver',
      'nota:calificar',
    ],
  },
  cuentas: {
    nombre: 'Cuentas',
    descripcion: 'Alta y edición de cuentas, vínculos y matrícula',
    permisos: [
      'usuario:ver',
      'usuario:gestionar',
      'vinculo:gestionar',
      'matricula:gestionar',
    ],
  },
  notas: {
    nombre: 'Notas y Libretas',
    descripcion: 'Registro de notas, libretas y cierre de periodos',
    permisos: ['nota:ver', 'nota:calificar', 'periodo:cerrar'],
  },
  asistencia: {
    nombre: 'Asistencia',
    descripcion: 'Consulta y corrección de la asistencia',
    permisos: ['asistencia:ver', 'asistencia:registrar'],
  },
  pagos: {
    nombre: 'Pagos',
    descripcion: 'Cobros, cargos, becas y conceptos de pago',
    /* `reporte:ver` porque el gráfico de la página sale de la serie de
       recaudación, que vive en reportes. */
    permisos: [
      'pago:ver',
      'pago:registrar',
      'pago:anular',
      'concepto:gestionar',
      'reporte:ver',
    ],
  },
  reportes: {
    nombre: 'Reportes',
    descripcion: 'Reportes de pagos y estado de cuenta por alumno',
    permisos: ['reporte:ver', 'pago:ver'],
  },
  anuncios: {
    nombre: 'Anuncios',
    descripcion: 'Avisos para las aulas y la cartelera de los portales',
    permisos: ['contenido:gestionar', 'anuncio:publicar'],
  },
  mensajeria: {
    nombre: 'Mensajería',
    descripcion: 'Mensajes y supervisión de conversaciones',
    permisos: ['mensaje:enviar', 'usuario:ver'],
  },
  resenas: {
    nombre: 'Reseñas',
    descripcion:
      'Reseñas de los alumnos a sus docentes y la encuesta de fin de año',
    permisos: ['resena:gestionar'],
  },
} as const satisfies Record<
  string,
  { nombre: string; descripcion: string; permisos: readonly string[] }
>;

export type ModuloAdmin = keyof typeof MODULOS_ADMIN;

export const CLAVES_MODULOS = Object.keys(MODULOS_ADMIN) as ModuloAdmin[];

/** Prefijo de los roles de módulo: `admin_aulas`, `admin_pagos`… */
export const PREFIJO_ROL_MODULO = 'admin_';

export const rolDeModulo = (modulo: ModuloAdmin): string =>
  `${PREFIJO_ROL_MODULO}${modulo}`;

export function esModuloAdmin(clave: string): clave is ModuloAdmin {
  return Object.prototype.hasOwnProperty.call(MODULOS_ADMIN, clave);
}

/**
 * Los módulos que trabajan sobre alumnos, aulas y clases.
 *
 * Con cualquiera de ellos el alcance es el del colegio entero, como el del
 * admin: quien lleva la caja tiene que poder abrir la ficha de cualquier
 * alumno, y quien coordina las aulas, cualquier aula. Anuncios y mensajería
 * quedan fuera: no necesitan leer la ficha de nadie.
 */
export const MODULOS_CON_ALCANCE: readonly ModuloAdmin[] = [
  'aulas',
  'cursos',
  'cuentas',
  'notas',
  'asistencia',
  'pagos',
  'reportes',
];
