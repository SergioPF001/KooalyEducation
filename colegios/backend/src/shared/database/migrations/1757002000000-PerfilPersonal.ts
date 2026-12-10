import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * El perfil que cada persona completa por su cuenta.
 *
 * La biografía y las redes van en `usuarios` porque son de la persona, sea
 * alumno o docente. La fecha de nacimiento y la dirección van en cada perfil:
 * el alumno ya tenía su fecha —la carga el colegio al matricular— y le faltaba
 * una dirección propia, que hasta ahora se tomaba de la de su apoderado; el
 * docente no tenía ninguna de las dos.
 *
 * Las redes son un `jsonb` y no una columna por red: cambian con los años
 * —Twitter pasó a ser X— y agregar una no debería pedir otra migración.
 */
export class PerfilPersonal1757002000000 implements MigrationInterface {
  name = 'PerfilPersonal1757002000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE usuarios
        ADD COLUMN biografia      varchar(600),
        ADD COLUMN redes_sociales jsonb NOT NULL DEFAULT '{}'::jsonb
    `);
    await q.query(`ALTER TABLE alumnos ADD COLUMN direccion varchar(200)`);
    await q.query(`
      ALTER TABLE docentes
        ADD COLUMN fecha_nacimiento date,
        ADD COLUMN direccion        varchar(200)
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE docentes
        DROP COLUMN IF EXISTS direccion,
        DROP COLUMN IF EXISTS fecha_nacimiento
    `);
    await q.query(`ALTER TABLE alumnos DROP COLUMN IF EXISTS direccion`);
    await q.query(`
      ALTER TABLE usuarios
        DROP COLUMN IF EXISTS redes_sociales,
        DROP COLUMN IF EXISTS biografia
    `);
  }
}
