import type { MigrationInterface, QueryRunner } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';

/**
 * Accesos administrativos por módulo.
 *
 * Un rol `admin_<módulo>` por cada sección del panel, con los permisos que
 * usan sus pantallas, y un permiso nuevo de solo lectura —`usuario:ver`— para
 * que Aulas, Cursos o Mensajería puedan listar cuentas sin poder editarlas.
 *
 * La tabla va copiada acá y no importada de `modulos.ts`: una migración ya
 * corrida no debe cambiar si mañana cambia el código.
 */
const MODULOS: Record<string, { nombre: string; permisos: string[] }> = {
  aulas: {
    nombre: 'Aulas',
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
    permisos: [
      'usuario:ver',
      'usuario:gestionar',
      'vinculo:gestionar',
      'matricula:gestionar',
    ],
  },
  notas: {
    nombre: 'Notas y Libretas',
    permisos: ['nota:ver', 'nota:calificar', 'periodo:cerrar'],
  },
  asistencia: {
    nombre: 'Asistencia',
    permisos: ['asistencia:ver', 'asistencia:registrar'],
  },
  pagos: {
    nombre: 'Pagos',
    permisos: [
      'pago:ver',
      'pago:registrar',
      'pago:anular',
      'concepto:gestionar',
      'reporte:ver',
    ],
  },
  reportes: { nombre: 'Reportes', permisos: ['reporte:ver', 'pago:ver'] },
  anuncios: { nombre: 'Anuncios', permisos: ['contenido:gestionar'] },
  mensajeria: {
    nombre: 'Mensajería',
    permisos: ['mensaje:enviar', 'usuario:ver'],
  },
};

export class AccesosAdministrativosPorModulo1757001900000 implements MigrationInterface {
  name = 'AccesosAdministrativosPorModulo1757001900000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `INSERT INTO permisos (id, recurso, accion, descripcion)
       VALUES ($1, 'usuario', 'ver', 'Consultar el directorio y la ficha de una cuenta')
       ON CONFLICT (recurso, accion) DO NOTHING`,
      [uuidv7()],
    );

    /* El admin completo tiene todos los permisos: también el nuevo. */
    await asignar(q, 'admin', 'usuario:ver');

    for (const [clave, modulo] of Object.entries(MODULOS)) {
      const codigo = `admin_${clave}`;
      await q.query(
        `INSERT INTO roles (id, codigo, nombre, descripcion)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (codigo) DO NOTHING`,
        [
          uuidv7(),
          codigo,
          `Administración · ${modulo.nombre}`,
          `Acceso delegado al módulo ${modulo.nombre} del panel`,
        ],
      );
      for (const permiso of modulo.permisos) {
        await asignar(q, codigo, permiso);
      }
    }
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `DELETE FROM usuario_roles
        WHERE rol_id IN (SELECT id FROM roles WHERE codigo LIKE 'admin\\_%')`,
    );
    await q.query(`DELETE FROM roles WHERE codigo LIKE 'admin\\_%'`);
    await q.query(
      `DELETE FROM permisos WHERE recurso = 'usuario' AND accion = 'ver'`,
    );
  }
}

/** Le da un permiso a un rol, si los dos existen y no lo tenía ya. */
async function asignar(
  q: QueryRunner,
  rol: string,
  permiso: string,
): Promise<void> {
  const [recurso, accion] = permiso.split(':');
  await q.query(
    `INSERT INTO rol_permisos (id, rol_id, permiso_id)
     SELECT $1, r.id, p.id
       FROM roles r, permisos p
      WHERE r.codigo = $2 AND p.recurso = $3 AND p.accion = $4
     ON CONFLICT (rol_id, permiso_id) DO NOTHING`,
    [uuidv7(), rol, recurso, accion],
  );
}
