import 'reflect-metadata';
import { Redis } from 'ioredis';
import type { EntityManager } from 'typeorm';
import dataSource from '../data-source';
import { sembrarDemo } from './demo.seed';

/**
 * Punto de entrada de los datos de demostración: `npm run semillas:demo`.
 *
 * Separado de `semillas` porque son cosas distintas: aquélla siembra los
 * catálogos que cualquier despliegue necesita, ésta inventa un colegio entero
 * y no debe correrse nunca contra producción.
 *
 * Todo en una transacción: si algo falla a mitad, no queda un colegio con
 * alumnos pero sin horario.
 */

/**
 * Tablas que la demo llena y que hay que vaciar para volver a sembrarla.
 *
 * No se listan las que sí valen en cualquier despliegue —niveles, grados,
 * roles, permisos, instituciones, años y periodos—: son catálogo, las siembra
 * `npm run semillas` y borrarlas obligaría a rehacer ese paso.
 *
 * El orden da igual porque va con `CASCADE`, pero la lista se mantiene
 * explícita: un `TRUNCATE` que se autodescubra acabaría llevándose la tabla de
 * migraciones el día que alguien añada una nueva.
 */
const TABLAS_DEMO = [
  'calificacion_criterios',
  'calificaciones',
  'entrega_archivos',
  'entregas',
  'respuestas',
  'intentos_evaluacion',
  'opciones',
  'preguntas',
  'evaluaciones',
  'actividad_criterios',
  'actividades',
  'leccion_progreso',
  'bloques_contenido',
  'lecciones',
  'unidades',
  'asistencias',
  'justificaciones',
  'sesiones',
  'bloques_horario',
  'asignaciones',
  'notas_periodo',
  'pago_aplicaciones',
  'comprobantes',
  'pagos',
  'cargos',
  'becas_asignadas',
  'becas',
  'conceptos_cobrables',
  'medios_pago',
  'mensaje_adjuntos',
  'mensajes',
  'conversacion_participantes',
  'conversaciones',
  'notificaciones',
  'preferencias_notificacion',
  'foro_votos',
  'foro_respuestas',
  'foro_post_categorias',
  'foro_posts',
  'foro_categorias',
  'archivos',
  'matriculas',
  'aulas',
  'criterios',
  'competencias',
  'cursos',
  'areas',
  'apoderado_alumno',
  'apoderados',
  'alumnos',
  'docentes',
  'outbox_eventos',
];

/**
 * Vacía lo que sembró la demo y deja las cuentas de catálogo.
 *
 * Los usuarios no se truncan: eso se llevaría por delante la cuenta de
 * administración que creó `npm run semillas`. Se borran solo los del colegio
 * de ejemplo, reconocibles por su dominio.
 */
async function reiniciar(manager: EntityManager): Promise<void> {
  await manager.query(`TRUNCATE TABLE ${TABLAS_DEMO.join(', ')} CASCADE`);
  await manager.query(
    `DELETE FROM usuario_roles
      WHERE usuario_id IN (
        SELECT id FROM usuarios
         WHERE email LIKE '%@kooaly.edu.pe' AND email <> 'admin@kooaly.edu.pe')`,
  );
  await manager.query(
    `DELETE FROM usuarios
      WHERE email LIKE '%@kooaly.edu.pe' AND email <> 'admin@kooaly.edu.pe'`,
  );
}

/**
 * Vacía la caché de lectura.
 *
 * La semilla escribe con SQL directo, sin pasar por los servicios, así que las
 * versiones que la aplicación usa para invalidar no se enteran: sin esto el
 * tablero seguiría sirviendo las cifras de antes de sembrar, y parecería que
 * la demo no hizo nada. Se vacía la base entera de caché porque es justo eso,
 * caché: se vuelve a llenar sola en la siguiente petición.
 */
async function vaciarCache(): Promise<void> {
  const redis = new Redis({
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    db: Number(process.env.REDIS_DB ?? 0),
    lazyConnect: true,
    maxRetriesPerRequest: 1,
  });

  try {
    await redis.connect();
    await redis.flushdb();
    console.log('Caché vaciada.');
  } catch {
    /* Sin Redis la demo sigue siendo válida: el portal leerá de Postgres. */
    console.log('No se pudo vaciar la caché (¿Redis apagado?); no es crítico.');
  } finally {
    redis.disconnect();
  }
}

async function main(): Promise<void> {
  const rehacer = process.argv.includes('--reiniciar');
  await dataSource.initialize();

  try {
    const { creado, resumen } = await dataSource.transaction(
      async (manager) => {
        if (rehacer) {
          console.log('Vaciando la demo anterior…');
          await reiniciar(manager);
        }
        return sembrarDemo(manager);
      },
    );

    /* Fuera de la transacción a propósito: `REFRESH MATERIALIZED VIEW` no
       puede correr dentro de una, y sin esto el tablero de administración
       enseña ceros aunque la base esté llena —las vistas se refrescan por
       evento, y la semilla escribe con SQL directo, sin publicar ninguno—. */
    for (const vista of [
      'mv_recaudacion_mensual',
      'mv_deuda_por_matricula',
      'mv_ocupacion_aulas',
    ]) {
      await dataSource.query(`REFRESH MATERIALIZED VIEW ${vista}`);
    }

    await vaciarCache();

    if (!creado) {
      console.log(
        'La demo ya estaba sembrada; no se tocó nada.\n' +
          'Para rehacerla: npm run semillas:demo -- --reiniciar',
      );
      return;
    }

    console.log('Colegio de demostración creado:');
    for (const [que, cuantos] of Object.entries(resumen).sort()) {
      console.log(`  ${String(cuantos).padStart(5)}  ${que}`);
    }
    console.log('\nCuentas (contraseña: Kooaly.2026)');
    console.log('  admin       admin@kooaly.edu.pe');
    console.log('  profesora   lucia.ramirez@kooaly.edu.pe');
    console.log('  alumno      carlos.garcia@kooaly.edu.pe');
    console.log('  apoderada   marta.fernandez@kooaly.edu.pe');
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error('Falló la demo:', error);
  process.exit(1);
});
