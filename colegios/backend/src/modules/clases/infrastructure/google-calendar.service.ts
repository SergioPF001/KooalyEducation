import {
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { google, type calendar_v3 } from 'googleapis';
import { v4 as uuidv4 } from 'uuid';
import { AppConfig } from '../../../shared/config/config.module';
import { SIN_MEET, textoDe } from '../application/google-workspace.reglas';
import { GoogleAuthService } from './google-auth.service';

/** Lo que hace falta para crear la reunión. */
export interface DatosReunion {
  titulo: string;
  descripcion?: string;
  inicia: Date;
  termina: Date;
  /**
   * Correos que entran sin pedir permiso. En una cuenta @gmail, quien no está
   * invitado tiene que «pedir unirse» y esperar a que el organizador lo
   * admita; invitados, el docente y los alumnos entran directo.
   */
  invitados?: string[];
}

export interface ReunionCreada {
  eventoId: string;
  meetUrl: string;
}

/**
 * Google no pudo crear la reunión. Lleva la causa original para que quien
 * llama decida —probar con la cuenta de respaldo, contárselo al colegio— sin
 * volver a leer el error de `googleapis`.
 */
export class ErrorGoogle extends InternalServerErrorException {
  constructor(
    mensaje: string,
    readonly causa: unknown,
  ) {
    super(mensaje);
  }
}

/**
 * Único punto del backend que crea y borra eventos en Google.
 *
 * Crea el evento en un calendario y le pide a Meet que genere el enlace. El
 * calendario es el del docente si su colegio conectó su Google Workspace
 * (`organizador` es su correo) o el de la cuenta organizadora de Kooaly si no
 * (`organizador` nulo). Nada más sabe de `googleapis`.
 */
@Injectable()
export class GoogleCalendarService {
  private readonly log = new Logger('GoogleCalendar');
  private readonly clientes = new Map<string, calendar_v3.Calendar>();

  constructor(
    private readonly config: AppConfig,
    private readonly google: GoogleAuthService,
  ) {}

  /** Si hay cuenta organizadora de Kooaly para cuando el colegio no usa la suya. */
  get respaldoDisponible(): boolean {
    return this.google.configurado;
  }

  /** El cliente de Calendar de esa cuenta. */
  private calendario(organizador: string | null): calendar_v3.Calendar {
    const clave = organizador ?? '';
    let cliente = this.clientes.get(clave);
    if (!cliente) {
      cliente = google.calendar({
        version: 'v3',
        auth: organizador
          ? this.google.comoUsuario(organizador)
          : this.google.auth(),
      });
      this.clientes.set(clave, cliente);
    }
    return cliente;
  }

  /** El calendario del docente es el suyo; el de Kooaly, el configurado. */
  private calendarId(organizador: string | null): string {
    return organizador ? 'primary' : this.config.get('GOOGLE_CALENDAR_ID');
  }

  /**
   * Crea el evento con su Meet y devuelve el enlace.
   *
   * `conferenceDataVersion: 1` y el `createRequest` con un `requestId` único
   * son los dos requisitos para que Google genere la reunión; sin ellos el
   * evento se crea igual, pero sin enlace.
   */
  async crearReunion(
    datos: DatosReunion,
    organizador: string | null = null,
  ): Promise<ReunionCreada> {
    let reunion: ReunionCreada;
    try {
      reunion = await this.insertar(datos, organizador);
    } catch (causa) {
      /* Sin credenciales en el servidor: ese aviso ya es claro y sale tal cual. */
      if (causa instanceof ServiceUnavailableException) throw causa;
      /* Credenciales vencidas, delegación revocada, cuota agotada: el detalle
         va al registro del servidor, no a la pantalla del docente. */
      const detalle = textoDe(causa);
      this.log.error(
        `Google rechazó el evento${organizador ? ` de ${organizador}` : ''}: ${detalle}`,
      );
      if (!organizador && detalle.includes('invalid_grant')) {
        this.log.error(
          'El GOOGLE_REFRESH_TOKEN de la cuenta organizadora venció o fue revocado: renuévalo con `npm run google:token -w backend` y reinicia el backend.',
        );
        throw new ErrorGoogle(
          'La conexión de Kooaly con Google Meet venció. Avisa a administración para que la renueven.',
          causa,
        );
      }
      throw new ErrorGoogle(
        'No se pudo crear la reunión en Google Meet. Prueba de nuevo en un momento.',
        causa,
      );
    }
    return reunion;
  }

  /**
   * Prueba la conexión del Workspace de un colegio como `correo`: crea un
   * evento corto con Meet en su calendario y lo borra en el acto. Lanza el
   * error de Google tal cual, para que se pueda explicar qué falta.
   */
  async probarDelegacion(correo: string): Promise<void> {
    const inicia = new Date(Date.now() + 24 * 3_600_000);
    const { eventoId } = await this.insertar(
      {
        titulo: 'Prueba de conexión de Kooaly',
        descripcion:
          'Evento de prueba creado por Kooaly al verificar la conexión con Google Workspace. Se borra solo en el momento.',
        inicia,
        termina: new Date(inicia.getTime() + 15 * 60_000),
      },
      correo,
    );
    await this.eliminarEvento(eventoId, correo);
  }

  /** El alta del evento en sí; lanza el error de Google sin envolver. */
  private async insertar(
    datos: DatosReunion,
    organizador: string | null,
  ): Promise<ReunionCreada> {
    const respuesta = await this.calendario(organizador).events.insert({
      calendarId: this.calendarId(organizador),
      conferenceDataVersion: 1,
      /* Sin correos de invitación: el enlace lo reparte el portal. */
      sendUpdates: 'none',
      requestBody: {
        summary: datos.titulo,
        description: datos.descripcion,
        start: { dateTime: datos.inicia.toISOString() },
        end: { dateTime: datos.termina.toISOString() },
        attendees: datos.invitados?.map((email) => ({ email })),
        guestsCanSeeOtherGuests: false,
        conferenceData: {
          createRequest: {
            requestId: uuidv4(),
            conferenceSolutionKey: { type: 'hangoutsMeet' },
          },
        },
      },
    });
    const evento = respuesta.data;
    const meetUrl =
      evento.hangoutLink ??
      evento.conferenceData?.entryPoints?.find(
        (p) => p.entryPointType === 'video',
      )?.uri;

    if (!evento.id || !meetUrl) {
      /* El evento quedó creado pero sin reunión: se borra para no dejar
         basura en el calendario, y se avisa como fallo. */
      if (evento.id) await this.eliminarEvento(evento.id, organizador);
      throw new Error(
        `${SIN_MEET}: Google creó el evento sin enlace de Meet (estado: ${evento.conferenceData?.createRequest?.status?.statusCode ?? 'desconocido'})`,
      );
    }
    return { eventoId: evento.id, meetUrl };
  }

  /**
   * Borra un evento, con la misma cuenta que lo creó. Es la compensación
   * cuando la base no pudo guardar la clase y el cierre de una clase
   * terminada. No lanza: quien la llama ya está manejando otra cosa.
   */
  async eliminarEvento(
    eventoId: string,
    organizador: string | null = null,
  ): Promise<void> {
    try {
      await this.calendario(organizador).events.delete({
        calendarId: this.calendarId(organizador),
        eventId: eventoId,
        sendUpdates: 'none',
      });
    } catch (causa) {
      this.log.warn(
        `No se pudo borrar el evento ${eventoId}: ${textoDe(causa)}`,
      );
    }
  }
}
