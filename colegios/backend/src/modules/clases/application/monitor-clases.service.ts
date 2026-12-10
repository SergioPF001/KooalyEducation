import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { AppConfig } from '../../../shared/config/config.module';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { GoogleAuthService } from '../infrastructure/google-auth.service';
import { GoogleCalendarService } from '../infrastructure/google-calendar.service';
import { GoogleMeetService } from '../infrastructure/google-meet.service';

/** Cada cuánto se mira quién está en las reuniones abiertas. */
const INTERVALO_MS = 20_000;
/**
 * Cuánto puede faltar el anfitrión antes de dar la clase por terminada. Un
 * margen para que una recarga de la pestaña o un corte de red no la cierre.
 */
const AUSENCIA_TOLERADA_S = 45;
/** Si el anfitrión nunca entra, la clase se cierra pasado este tiempo. */
const ESPERA_INICIAL_MIN = 10;
/** Mientras el anfitrión sigue dentro, la clase se estira de a este tanto. */
const PRORROGA_MIN = 5;

interface ClaseAbierta {
  id: string;
  asignacion_id: string;
  meet_url: string;
  google_evento_id: string;
  /** El docente si la clase va en su Workspace; nulo si va en la cuenta de Kooaly. */
  google_organizador: string | null;
  creado_en: Date;
  anfitrion_visto_en: Date | null;
}

/**
 * Sigue las clases en vivo abiertas: una clase dura lo que el docente está
 * dentro de la reunión.
 *
 * Meet no avisa cuando alguien sale, así que se pregunta cada veinte
 * segundos, y no solo «¿está ahora?»: también el registro de conferencias,
 * que dice cuándo salió aunque haya estado unos segundos entre dos consultas.
 * Mientras el anfitrión está dentro, la clase se estira aunque se pase de su
 * bloque del horario; cuando sale y no vuelve en un rato, la clase termina,
 * su evento se borra del calendario y los portales lo saben al instante —el
 * botón «Unirte» se apaga y la tarjeta vuelve a su estado de siempre—.
 *
 * Si Meet no responde (la API sin habilitar, un token viejo), no se toca
 * nada: la clase termina a su hora, como antes de que existiera el monitor.
 */
@Injectable()
export class MonitorClasesService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly log = new Logger('MonitorClases');
  private temporizador: NodeJS.Timeout | null = null;
  private corriendo = false;

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly publicador: Publicador,
    private readonly config: AppConfig,
    private readonly google: GoogleAuthService,
    private readonly meet: GoogleMeetService,
    private readonly calendario: GoogleCalendarService,
  ) {}

  onApplicationBootstrap(): void {
    if (
      this.config.esPrueba ||
      (!this.google.configurado && !this.google.delegacionDisponible)
    ) {
      return;
    }
    this.temporizador = setInterval(() => void this.revisar(), INTERVALO_MS);
    this.temporizador.unref();
    this.log.log(
      `Monitor de clases en vivo activo · cada ${INTERVALO_MS / 1000} s`,
    );
  }

  onModuleDestroy(): void {
    if (this.temporizador) clearInterval(this.temporizador);
  }

  /** Una vuelta: mira cada clase abierta. Público para poder probarlo. */
  async revisar(): Promise<void> {
    /* Una vuelta lenta no se solapa con la siguiente. */
    if (this.corriendo) return;
    this.corriendo = true;
    try {
      const abiertas = await this.bd.consultar<ClaseAbierta>(
        `SELECT id, asignacion_id, meet_url, google_evento_id, google_organizador,
                creado_en, anfitrion_visto_en
           FROM clases_en_vivo
          WHERE eliminado_en IS NULL AND termina_en > now()`,
      );
      for (const clase of abiertas) await this.revisarUna(clase);
    } catch (causa) {
      this.log.error('Fallo al revisar las clases en vivo', causa as Error);
    } finally {
      this.corriendo = false;
    }
  }

  private async revisarUna(clase: ClaseAbierta): Promise<void> {
    const estado = await this.meet.estadoAnfitrion(
      clase.meet_url,
      /* Un minuto de margen: el reloj de Google y el nuestro no coinciden. */
      new Date(new Date(clase.creado_en).getTime() - 60_000),
      clase.google_organizador,
    );
    if (estado === null) return;

    if (estado.presente) {
      /* Sigue dando clase: se anota y, si se acerca la hora de fin, se
         estira, para que la clase no se apague con el docente dentro. */
      await this.bd.consultar(
        `UPDATE clases_en_vivo
            SET anfitrion_visto_en = now(),
                termina_en = GREATEST(termina_en, now() + ($2 || ' minutes')::interval),
                actualizado_en = now()
          WHERE id = $1`,
        [clase.id, PRORROGA_MIN],
      );
      return;
    }

    /* La última vez que estuvo: lo que dice el registro de Meet o, si todavía
       no aparece ahí, lo que vio el propio monitor. */
    const salida = estado.ultimaSalida ?? clase.anfitrion_visto_en;
    const ahora = Date.now();
    const termino = salida
      ? ahora - new Date(salida).getTime() > AUSENCIA_TOLERADA_S * 1000
      : ahora - new Date(clase.creado_en).getTime() >
        ESPERA_INICIAL_MIN * 60_000;
    if (termino) await this.terminar(clase, Boolean(salida));
  }

  private async terminar(clase: ClaseAbierta, entro: boolean): Promise<void> {
    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE clases_en_vivo
            SET termina_en = now(), actualizado_en = now()
          WHERE id = $1`,
        [clase.id],
      );
      await this.publicador.publicar(
        evento(EVENTOS.ClaseEnVivoTerminada, 'clase_en_vivo', clase.id, {
          asignacionId: clase.asignacion_id,
        }),
      );
    });
    /* El evento se borra del calendario: la clase ya no está en la agenda
       de nadie y Kooaly deja de ofrecer su enlace. Si falla, la clase igual
       quedó terminada. */
    await this.calendario.eliminarEvento(
      clase.google_evento_id,
      clase.google_organizador,
    );
    this.log.log(
      `Clase en vivo ${clase.id} terminada: ${
        entro ? 'el anfitrión salió de la reunión' : 'el anfitrión nunca entró'
      }`,
    );
  }
}
