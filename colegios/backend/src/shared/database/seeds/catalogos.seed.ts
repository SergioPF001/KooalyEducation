import { v7 as uuidv7 } from 'uuid';
import type { DataSource } from 'typeorm';
import {
  MODULOS_ADMIN,
  rolDeModulo,
  type ModuloAdmin,
} from '../../autorizacion/modulos';

/**
 * Catálogos de arranque: niveles, grados, roles y permisos.
 *
 * Idempotente y separado de las migraciones. Separado porque una migración
 * describe la *forma* de la base y debe poder revertirse; estos son *datos*, y
 * volver a correrlos tras añadir un permiso nuevo tiene que ser seguro.
 *
 * Se usa `ON CONFLICT DO NOTHING` sobre los códigos naturales: correrlo dos
 * veces no duplica nada ni pisa lo que administración haya ajustado a mano.
 */

const NIVELES = [
  { codigo: 'inicial', nombre: 'Inicial', orden: 1, grados: 3 },
  { codigo: 'primaria', nombre: 'Primaria', orden: 2, grados: 6 },
  { codigo: 'secundaria', nombre: 'Secundaria', orden: 3, grados: 5 },
];

const ORDINALES = ['1.º', '2.º', '3.º', '4.º', '5.º', '6.º'];

/**
 * Permisos por recurso y acción.
 *
 * Están separados para que administración pueda tener tesorería sin notas: el
 * permiso es por recurso, no un bloque indivisible por cargo.
 */
const PERMISOS: { recurso: string; accion: string; descripcion: string }[] = [
  {
    recurso: 'actividad',
    accion: 'publicar',
    descripcion: 'Publicar tareas y evaluaciones',
  },
  {
    recurso: 'actividad',
    accion: 'editar',
    descripcion: 'Modificar una actividad publicada',
  },
  { recurso: 'entrega', accion: 'enviar', descripcion: 'Entregar una tarea' },
  {
    recurso: 'entrega',
    accion: 'ver',
    descripcion: 'Ver entregas de sus alumnos',
  },
  {
    recurso: 'nota',
    accion: 'calificar',
    descripcion: 'Poner y corregir notas',
  },
  { recurso: 'nota', accion: 'ver', descripcion: 'Consultar notas' },
  { recurso: 'asistencia', accion: 'registrar', descripcion: 'Pasar lista' },
  { recurso: 'asistencia', accion: 'ver', descripcion: 'Consultar asistencia' },
  { recurso: 'periodo', accion: 'cerrar', descripcion: 'Cerrar un bimestre' },
  {
    recurso: 'matricula',
    accion: 'gestionar',
    descripcion: 'Matricular y trasladar alumnos',
  },
  {
    recurso: 'vinculo',
    accion: 'gestionar',
    descripcion: 'Vincular apoderados con alumnos',
  },
  { recurso: 'aula', accion: 'gestionar', descripcion: 'Crear y editar aulas' },
  {
    recurso: 'curso',
    accion: 'gestionar',
    descripcion: 'Crear y editar cursos',
  },
  { recurso: 'horario', accion: 'gestionar', descripcion: 'Armar el horario' },
  { recurso: 'pago', accion: 'registrar', descripcion: 'Registrar pagos' },
  { recurso: 'pago', accion: 'ver', descripcion: 'Consultar pagos y deuda' },
  { recurso: 'pago', accion: 'anular', descripcion: 'Anular un pago' },
  {
    recurso: 'concepto',
    accion: 'gestionar',
    descripcion: 'Conceptos cobrables y becas',
  },
  {
    recurso: 'usuario',
    accion: 'gestionar',
    descripcion: 'Alta y baja de cuentas',
  },
  {
    recurso: 'usuario',
    accion: 'ver',
    descripcion: 'Consultar el directorio y la ficha de una cuenta',
  },
  {
    recurso: 'reporte',
    accion: 'ver',
    descripcion: 'Tableros de administración',
  },
  {
    recurso: 'mensaje',
    accion: 'enviar',
    descripcion: 'Escribir en mensajería',
  },
  /* Armar el temario no es lo mismo que administrar el catálogo de cursos:
     un docente escribe el material de lo que dicta sin poder crear ni borrar
     cursos del colegio. Por eso es un permiso propio y no `curso:gestionar`. */
  {
    recurso: 'contenido',
    accion: 'gestionar',
    descripcion: 'Armar el temario: unidades, lecciones y material',
  },
  /* Misma lógica que `contenido:gestionar`: la rúbrica con la que un docente
     califica lo suyo —sus competencias y criterios— no es el catálogo de
     cursos del colegio, así que no depende de `curso:gestionar`. */
  {
    recurso: 'competencia',
    accion: 'gestionar',
    descripcion: 'Armar la rúbrica de un curso: sus competencias y criterios',
  },
  {
    recurso: 'institucion',
    accion: 'configurar',
    descripcion: 'Nombre, logo, áreas y plantillas del colegio',
  },
  {
    recurso: 'anuncio',
    accion: 'publicar',
    descripcion: 'Publicar anuncios en los portales',
  },
];

/** Qué permisos lleva cada rol. El admin los recibe todos. */
const ROLES: {
  codigo: string;
  nombre: string;
  descripcion: string;
  permisos: string[];
}[] = [
  {
    codigo: 'alumno',
    nombre: 'Alumno',
    descripcion: 'Estudiante matriculado',
    permisos: [
      'entrega:enviar',
      'nota:ver',
      'asistencia:ver',
      'mensaje:enviar',
    ],
  },
  {
    codigo: 'apoderado',
    nombre: 'Apoderado',
    descripcion: 'Padre, madre o tutor',
    permisos: ['nota:ver', 'asistencia:ver', 'pago:ver', 'mensaje:enviar'],
  },
  {
    codigo: 'docente',
    nombre: 'Docente',
    descripcion: 'Profesor de aula',
    permisos: [
      'actividad:publicar',
      'actividad:editar',
      'entrega:ver',
      'nota:calificar',
      'nota:ver',
      'asistencia:registrar',
      'asistencia:ver',
      'mensaje:enviar',
      'contenido:gestionar',
      'competencia:gestionar',
    ],
  },
  {
    codigo: 'tesoreria',
    nombre: 'Tesorería',
    descripcion: 'Personal de caja y cobranzas',
    /* Sin ningún permiso de notas: el acceso a dinero no implica acceso a lo
       académico, y separarlo es lo que hace útil el permiso por recurso. */
    permisos: [
      'pago:registrar',
      'pago:ver',
      'pago:anular',
      'concepto:gestionar',
      'reporte:ver',
    ],
  },
  {
    codigo: 'admin',
    nombre: 'Administración',
    descripcion: 'Dirección y administración del colegio',
    permisos: PERMISOS.map((p) => `${p.recurso}:${p.accion}`),
  },
  /* Un rol por módulo del panel, para delegarlo por partes. */
  ...(Object.keys(MODULOS_ADMIN) as ModuloAdmin[]).map((clave) => ({
    codigo: rolDeModulo(clave),
    nombre: `Administración · ${MODULOS_ADMIN[clave].nombre}`,
    descripcion: `Acceso delegado al módulo ${MODULOS_ADMIN[clave].nombre} del panel`,
    permisos: [...MODULOS_ADMIN[clave].permisos],
  })),
];

export async function sembrarCatalogos(dataSource: DataSource): Promise<void> {
  await dataSource.transaction(async (gestor) => {
    // ── Niveles y grados ──────────────────────────────────
    for (const nivel of NIVELES) {
      await gestor.query(
        `INSERT INTO niveles (id, codigo, nombre, orden)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (codigo) DO NOTHING`,
        [uuidv7(), nivel.codigo, nivel.nombre, nivel.orden],
      );

      const [fila]: { id: string }[] = await gestor.query(
        `SELECT id FROM niveles WHERE codigo = $1`,
        [nivel.codigo],
      );

      for (let numero = 1; numero <= nivel.grados; numero++) {
        await gestor.query(
          `INSERT INTO grados (id, nivel_id, numero, nombre)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (nivel_id, numero) DO NOTHING`,
          [
            uuidv7(),
            fila.id,
            numero,
            `${ORDINALES[numero - 1]} de ${nivel.nombre.toLowerCase()}`,
          ],
        );
      }
    }

    // ── Permisos ──────────────────────────────────────────
    for (const permiso of PERMISOS) {
      await gestor.query(
        `INSERT INTO permisos (id, recurso, accion, descripcion)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (recurso, accion) DO NOTHING`,
        [uuidv7(), permiso.recurso, permiso.accion, permiso.descripcion],
      );
    }

    // ── Roles y su reparto de permisos ────────────────────
    for (const rol of ROLES) {
      await gestor.query(
        `INSERT INTO roles (id, codigo, nombre, descripcion)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (codigo) DO NOTHING`,
        [uuidv7(), rol.codigo, rol.nombre, rol.descripcion],
      );

      const [filaRol]: { id: string }[] = await gestor.query(
        `SELECT id FROM roles WHERE codigo = $1`,
        [rol.codigo],
      );

      for (const codigoPermiso of rol.permisos) {
        const [recurso, accion] = codigoPermiso.split(':');
        await gestor.query(
          `INSERT INTO rol_permisos (id, rol_id, permiso_id)
           SELECT $1, $2, p.id FROM permisos p
            WHERE p.recurso = $3 AND p.accion = $4
           ON CONFLICT (rol_id, permiso_id) DO NOTHING`,
          [uuidv7(), filaRol.id, recurso, accion],
        );
      }
    }
  });
}
