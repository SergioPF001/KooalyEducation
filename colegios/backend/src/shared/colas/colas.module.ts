import { Global, Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AppConfig, ConfiguracionModule } from '../config/config.module';

/**
 * Colas de trabajo.
 *
 * Lo que va aquí es el trabajo en abanico: publicar una actividad genera avisos
 * para los treinta y cinco alumnos de la sección, y el cronograma mensual, un
 * cargo por cada una de las más de mil matrículas. Hacerlo dentro de la
 * petición la convierte en un tiempo de espera que crece con el tamaño del
 * colegio; encolado, la petición responde y el reparto ocurre detrás.
 */
export const COLAS = {
  /** Reparto de avisos a muchos destinatarios. */
  Notificaciones: 'notificaciones',
  /** Generación mensual de cargos y recordatorios de vencimiento. */
  Tesoreria: 'tesoreria',
  /** Refresco de las vistas que alimentan los tableros. */
  Reportes: 'reportes',
  /** Verificación y postproceso de archivos subidos. */
  Archivos: 'archivos',
  /** Trabajos del calendario escolar: la ventana diaria de comentarios de tutoría. */
  Calendario: 'calendario',
} as const;

export type NombreCola = (typeof COLAS)[keyof typeof COLAS];

/**
 * Se monta solo si `COLAS_ACTIVAS`.
 *
 * La comprobación es del entorno y no del módulo de configuración porque Nest
 * resuelve los `imports` antes de tener inyección disponible: aquí todavía no
 * existe `AppConfig`. Es el único sitio del backend que lee `process.env` a
 * pelo, y por eso queda dicho.
 */
export function colasActivas(): boolean {
  const valor = process.env.COLAS_ACTIVAS;
  return valor === undefined || valor === 'true' || valor === '1';
}

@Global()
@Module({
  imports: !colasActivas()
    ? []
    : ([
        BullModule.forRootAsync({
          imports: [ConfiguracionModule],
          inject: [AppConfig],
          useFactory: (config: AppConfig) => {
            const password = config.get('REDIS_PASSWORD');
            return {
              connection: {
                host: config.get('REDIS_HOST'),
                port: config.get('REDIS_PORT'),
                ...(password ? { password } : {}),
                /* Base lógica aparte de la caché: así vaciar la caché en un
               incidente no se lleva por delante los trabajos pendientes. */
                db: config.get('REDIS_DB') + 1,
              },
              prefix: `${config.get('REDIS_PREFIJO')}:cola`,
              defaultJobOptions: {
                attempts: 5,
                backoff: { type: 'exponential', delay: 2_000 },
                /* Los completados se retiran solos; sin esto Redis crece sin techo. */
                removeOnComplete: { age: 3_600, count: 1_000 },
                /* Los fallidos se conservan más: son los que hay que poder mirar. */
                removeOnFail: { age: 7 * 24 * 3_600 },
              },
            };
          },
        }),
        ...Object.values(COLAS).map((name) =>
          BullModule.registerQueue({ name }),
        ),
      ] as DynamicModule[]),
  exports: !colasActivas() ? [] : [BullModule],
})
export class ColasModule {}
