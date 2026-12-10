import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { LimiteHttpGuard } from './shared/seguridad/limite-http.guard';
import { FiltroCamposInternos } from './shared/seguridad/filtro-campos-internos';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';

import { AppConfig, ConfiguracionModule } from './shared/config/config.module';
import { ComunModule } from './shared/common/comun.module';
import { DatabaseModule } from './shared/database/database.module';
import { EventosModule } from './shared/eventos/eventos.module';
import { CacheModule, opcionesRedis } from './shared/cache/cache.module';
import { CorreoModule } from './shared/correo/correo.module';
import { ColasModule } from './shared/colas/colas.module';
import { TiempoRealModule } from './shared/tiempo-real/tiempo-real.module';
import { FiltroExcepciones } from './shared/common/filtros/filtro-excepciones';
import { SaludModule } from './shared/salud/salud.module';
import { AutorizacionModule } from './shared/autorizacion/autorizacion.module';
import { GuardiaAutenticacion } from './shared/autorizacion/guardia-autenticacion';
import { GuardiaAlcanceRecursos } from './shared/autorizacion/guardia-alcance-recursos';
import {
  esLectura,
  LimitePorUsuarioGuard,
} from './shared/seguridad/limite-por-usuario.guard';
import { IamModule } from './modules/iam/iam.module';
import { PersonasModule } from './modules/personas/personas.module';
import { InstitucionModule } from './modules/institucion/institucion.module';
import { MatriculaModule } from './modules/matricula/matricula.module';
import { CurriculoModule } from './modules/curriculo/curriculo.module';
import { ProgramacionModule } from './modules/programacion/programacion.module';
import { ActividadesModule } from './modules/actividades/actividades.module';
import { EntregasModule } from './modules/entregas/entregas.module';
import { CalificacionModule } from './modules/calificacion/calificacion.module';
import { AsistenciaModule } from './modules/asistencia/asistencia.module';
import { TesoreriaModule } from './modules/tesoreria/tesoreria.module';
import { MensajeriaModule } from './modules/mensajeria/mensajeria.module';
import { ComunidadModule } from './modules/comunidad/comunidad.module';
import { NotificacionesModule } from './modules/notificaciones/notificaciones.module';
import { ContenidoModule } from './modules/contenido/contenido.module';
import { ArchivosModule } from './modules/archivos/archivos.module';
import { ReportesModule } from './modules/reportes/reportes.module';
import { TutoriaModule } from './modules/tutoria/tutoria.module';
import { CarteleraModule } from './modules/cartelera/cartelera.module';
import { ClasesModule } from './modules/clases/clases.module';
import { ResenasModule } from './modules/resenas/resenas.module';
import { NexaModule } from './modules/nexa/nexa.module';

/**
 * Composición de la aplicación.
 *
 * Aquí no hay lógica: solo se enchufan módulos. Los de dominio se irán sumando
 * por debajo del núcleo compartido, que tiene que estar entero antes de que
 * exista el primero.
 */
@Module({
  imports: [
    // ── Núcleo compartido ─────────────────────────────────
    ConfiguracionModule,
    ComunModule,
    DatabaseModule,
    CacheModule,
    CorreoModule,
    EventosModule,
    ColasModule,
    TiempoRealModule,
    AutorizacionModule,
    SaludModule,

    /* El limitador guarda los contadores en Redis. Por instancia, el límite se
       multiplicaría por el número de instancias y dejaría de significar nada. */
    ThrottlerModule.forRootAsync({
      imports: [ConfiguracionModule],
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        /* Dos cercos por IP: uno estrecho para escrituras —y para el
           acceso, que afina el suyo con `@Throttle`— y otro holgado para
           lecturas. Con uno solo, navegar el panel agotaba el cupo de
           guardar y viceversa. Cada petición cuenta solo en el suyo. */
        throttlers: [
          {
            name: 'default',
            ttl: config.get('THROTTLE_TTL_MS'),
            limit: config.get('THROTTLE_LIMITE'),
            skipIf: esLectura,
          },
          {
            name: 'lecturas',
            ttl: config.get('THROTTLE_TTL_MS'),
            limit: config.get('THROTTLE_LECTURAS_LIMITE'),
            skipIf: (contexto) => !esLectura(contexto),
          },
        ],
        /* Con opciones y no con un cliente nuestro: el almacén compara con
           `instanceof` contra su propia copia de ioredis, y un cliente de
           otra versión lo hacía conectarse a los valores por omisión. */
        storage: new ThrottlerStorageRedisService(
          opcionesRedis(config, { nombre: 'throttler' }),
        ),
      }),
    }),

    // ── Módulos de dominio ────────────────────────────────
    IamModule,
    PersonasModule,
    InstitucionModule,
    MatriculaModule,
    CurriculoModule,
    ProgramacionModule,
    ActividadesModule,
    EntregasModule,
    CalificacionModule,
    AsistenciaModule,
    TesoreriaModule,
    MensajeriaModule,
    ComunidadModule,
    NotificacionesModule,
    ContenidoModule,
    ArchivosModule,
    ReportesModule,
    TutoriaModule,
    CarteleraModule,
    ClasesModule,
    ResenasModule,
    NexaModule,
  ],
  providers: [
    /* El contexto se abre antes que nada: el filtro de errores y la auditoría
       lo leen, así que debe existir incluso si la petición acaba fallando. */
    { provide: APP_FILTER, useClass: FiltroExcepciones },
    { provide: APP_GUARD, useClass: LimiteHttpGuard },
    /* Protege por defecto: sin `@Publico()` el endpoint exige token. Al revés
       —proteger solo lo marcado— cualquier endpoint nuevo nacería abierto. */
    { provide: APP_GUARD, useClass: GuardiaAutenticacion },
    { provide: APP_GUARD, useClass: GuardiaAlcanceRecursos },
    /* Tras autenticar, limita por identidad además del límite global por IP. */
    { provide: APP_GUARD, useClass: LimitePorUsuarioGuard },
    /* Ningún hash ni llave sale en una respuesta, aunque se devuelva una
       entidad entera por descuido. */
    { provide: APP_INTERCEPTOR, useClass: FiltroCamposInternos },
  ],
})
export class AppModule {}
