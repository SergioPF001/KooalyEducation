/**
 * Las tres cuentas de la demostración, con su cadena entera.
 *
 *   npm run semillas:demostracion
 *
 * Crea un administrador, un docente y un alumno, y los ata como se atan en el
 * colegio: se abre un aula con el docente de tutor, se da de alta un curso del
 * grado, se le asigna ese curso al docente en esa aula, y se matricula al
 * alumno. A partir de ahí los tres ven lo mismo desde su portal.
 *
 * Va por la API y no por SQL a propósito: si el circuito que usa el portal
 * está roto, esto falla, y entonces la semilla vale también de comprobación.
 * Escribiendo directo en las tablas podría quedar una base coherente con unos
 * endpoints que no lo están.
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../app.module';
import { AppConfig } from '../../config/config.module';
import { CuentasService } from '../../../modules/personas/application/cuentas.service';
import { CurriculoService } from '../../../modules/curriculo/application/curriculo.service';
import { MatriculaService } from '../../../modules/matricula/application/matricula.service';
import { ProgramacionService } from '../../../modules/programacion/application/programacion.service';
import { CalendarioService } from '../../../modules/institucion/application/calendario.service';
import { PersonasService } from '../../../modules/personas/application/personas.service';
import type { Actor } from '../../autorizacion/actor';

const CLAVE = 'Kooaly.2026';

const CUENTAS = {
  admin: {
    nombres: 'Elsa',
    apellidos: 'Bermúdez Lino',
    email: 'direccion@kooaly.edu.pe',
    papel: 'admin' as const,
  },
  docente: {
    nombres: 'Rosa',
    apellidos: 'Delgado Pinto',
    email: 'rosa.delgado@kooaly.edu.pe',
    papel: 'docente' as const,
    especialidad: 'Ciencias Sociales',
  },
  alumno: {
    nombres: 'Tomás',
    apellidos: 'Ibáñez Soto',
    email: 'tomas.ibanez@kooaly.edu.pe',
    papel: 'alumno' as const,
  },
};

async function principal(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['warn', 'error'],
  });

  try {
    const config = app.get(AppConfig);
    if (config.esProduccion) {
      throw new Error('Esta semilla no se corre en producción');
    }

    const cuentas = app.get(CuentasService);
    const curriculo = app.get(CurriculoService);
    const matricula = app.get(MatriculaService);
    const programacion = app.get(ProgramacionService);
    const calendario = app.get(CalendarioService);
    const personas = app.get(PersonasService);

    /* La institución sale de la cuenta que ya existe: la semilla no crea
       colegios, solo cuentas dentro del que hay. */
    const dataSource = app.get(DataSource);
    const instituciones = await dataSource.query<{ id: string }[]>(
      `SELECT id FROM instituciones WHERE eliminado_en IS NULL LIMIT 1`,
    );
    const institucionId = instituciones[0]?.id;
    if (!institucionId)
      throw new Error('No hay institución; corre las semillas');

    const anio = await calendario.anioActivo(institucionId);
    if (!anio) throw new Error('No hay año lectivo activo');

    /* Un actor de administración, que es quien firma todas las altas. Las
       semillas no tienen sesión, así que se arma con el alcance completo. */
    const actor: Actor = {
      usuarioId: '00000000-0000-0000-0000-000000000000',
      institucionId,
      roles: ['admin'],
      permisos: new Set(['usuario:gestionar', 'curso:gestionar']),
      alumnoId: null,
      docenteId: null,
      apoderadoId: null,
      /* Da de alta la cuenta de administración de la demo, y eso solo lo
         puede hacer la cuenta de dirección. */
      superAdmin: true,
    };

    console.log('\nSembrando la demostración…\n');

    // ── 1. Las tres cuentas ─────────────────────────────────
    const creadas = [];
    for (const datos of Object.values(CUENTAS)) {
      const cuenta = await cuentas.crear(
        { ...datos, contrasena: CLAVE },
        actor,
      );
      creadas.push(cuenta);
      console.log(
        `  cuenta ${cuenta.papel.padEnd(8)} ${cuenta.email}` +
          (cuenta.codigo ? ` · ${cuenta.codigo}` : ''),
      );
    }

    // los perfiles, que es con lo que se opera
    const docentes = await personas.directorio('docente', institucionId, 500);
    const docenteId = docentes.cuentas.find(
      (d) => d.email === CUENTAS.docente.email,
    )?.perfilId;

    const alumnos = await personas.directorio('alumno', institucionId, 500);
    const alumnoId = alumnos.cuentas.find(
      (a) => a.email === CUENTAS.alumno.email,
    )?.perfilId;

    if (!docenteId || !alumnoId) {
      throw new Error('No se resolvieron los perfiles recién creados');
    }

    // ── 2. El aula, con el docente de tutor ─────────────────
    const niveles = await calendario.catalogoNiveles();
    const secundaria =
      niveles.find((n) => n.nombre === 'Secundaria') ?? niveles[0];
    const grado = secundaria.grados[0];

    const aula = await matricula.crearAula({
      gradoId: grado.id,
      anioLectivoId: anio.id,
      letra: 'D',
      turno: 'mañana',
      cupo: 30,
      tutorDocenteId: docenteId,
    });
    console.log(
      `\n  aula     ${grado.nombre} D · tutor ${CUENTAS.docente.nombres} ${CUENTAS.docente.apellidos}`,
    );

    // ── 3. El curso del grado ───────────────────────────────
    const catalogo = await curriculo.catalogo(institucionId);
    const area =
      catalogo.find((a) => a.nombre === 'Ciencias Sociales') ?? catalogo[0];

    const curso = await curriculo.crearCurso(
      {
        areaId: area.id,
        gradoId: grado.id,
        nombre: 'Geografía del Perú',
        horasSemanales: 3,
      },
      institucionId,
    );
    console.log(`  curso    ${curso.nombre} (${area.nombre})`);

    // ── 4. La asignación: el curso, en esa aula, con ese docente
    await programacion.asignar({
      cursoId: curso.id,
      aulaId: aula.id,
      docenteId,
      anioLectivoId: anio.id,
    });
    console.log(`  asignado ${curso.nombre} → ${grado.nombre} D`);

    // ── 5. La matrícula del alumno ──────────────────────────
    await matricula.matricular({ alumnoId, aulaId: aula.id });
    console.log(
      `  matriculado ${CUENTAS.alumno.nombres} ${CUENTAS.alumno.apellidos} en ${grado.nombre} D`,
    );

    // ── Lo que ve cada uno ──────────────────────────────────
    const delAula = await programacion.asignacionesDeAula(aula.id);
    const delDocente = await programacion.asignacionesDeDocente(docenteId);

    console.log('\n  El aula dicta:');
    for (const a of delAula) console.log(`    · ${a.curso} — ${a.docente}`);

    console.log('\n  El docente lleva:');
    for (const c of delDocente) {
      console.log(`    · ${c.cursoNombre} — ${c.aula} (${c.alumnos} alumno/s)`);
    }

    console.log('\n── Cuentas ──────────────────────────────────────');
    console.log(`  Contraseña de las tres: ${CLAVE}\n`);
    for (const c of creadas) {
      console.log(`  ${c.papel.padEnd(8)} ${c.email}`);
    }
    console.log('');
  } finally {
    /* Cerrar el contexto suelta el pool de Postgres y las conexiones de
       Redis; sin esto el proceso se queda colgado. */
    await app.close();
  }
}

void principal().then(
  () => process.exit(0),
  (problema: unknown) => {
    console.error(problema instanceof Error ? problema.message : problema);
    process.exit(1);
  },
);
