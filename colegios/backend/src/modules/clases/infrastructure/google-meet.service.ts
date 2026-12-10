import { Injectable, Logger } from '@nestjs/common';
import { google, type meet_v2 } from 'googleapis';
import { GoogleAuthService } from './google-auth.service';

/**
 * Lo que dice Meet de una reunión: quién está dentro ahora mismo.
 *
 * Es la única forma de saber que el docente salió: Meet no avisa a nadie.
 * Usa la Meet REST API, que pide el alcance `meetings.space.readonly` en el
 * token y la API habilitada en el proyecto de Google Cloud.
 */
@Injectable()
export class GoogleMeetService {
  private readonly log = new Logger('GoogleMeet');
  private readonly clientes = new Map<string, meet_v2.Meet>();
  /** Para no repetir el mismo aviso en cada vuelta del monitor. */
  private ultimoAviso = '';

  constructor(private readonly google: GoogleAuthService) {}

  /**
   * El cliente de Meet de quien organizó la reunión: el docente, si su
   * colegio conectó su Workspace, o la cuenta de Kooaly. Solo el organizador
   * puede ver quién estuvo dentro.
   */
  private meet(organizador: string | null): meet_v2.Meet {
    const clave = organizador ?? '';
    let cliente = this.clientes.get(clave);
    if (!cliente) {
      cliente = google.meet({
        version: 'v2',
        auth: organizador
          ? this.google.comoUsuario(organizador)
          : this.google.auth(),
      });
      this.clientes.set(clave, cliente);
    }
    return cliente;
  }

  /**
   * Dónde está el anfitrión —la cuenta organizadora— respecto de la reunión.
   *
   *  · `presente`: está dentro ahora mismo.
   *  · `ultimaSalida`: la última vez que salió, desde `desde`. Sale del
   *    registro de conferencias de Meet y no de una foto del momento: así una
   *    visita de pocos segundos entre dos consultas del monitor también cuenta.
   *    Nula si todavía no entró nunca.
   *
   * Devuelve `null` si no se pudo saber (la API sin habilitar, un token sin el
   * alcance, Google caído). Con `null` quien llama no decide nada: la clase
   * sigue hasta su hora de fin, como si no hubiera monitor.
   */
  async estadoAnfitrion(
    meetUrl: string,
    desde: Date,
    organizadorCorreo: string | null = null,
  ): Promise<{ presente: boolean; ultimaSalida: Date | null } | null> {
    const codigo = new URL(meetUrl).pathname.replace(/^\//, '');
    try {
      const meet = this.meet(organizadorCorreo);
      const { data: espacio } = await meet.spaces.get({
        name: `spaces/${codigo}`,
      });
      const organizador = organizadorCorreo
        ? await this.google.idDe(organizadorCorreo)
        : await this.google.idOrganizador();
      /* Sin saber quién es el anfitrión, lo mejor que se puede hacer es
         mirar a cualquiera que haya estado dentro. */
      const esAnfitrion = (p: meet_v2.Schema$Participant) =>
        !organizador || p.signedinUser?.user === `users/${organizador}`;

      const activa = espacio.activeConference?.conferenceRecord;
      if (activa) {
        const { data } = await meet.conferenceRecords.participants.list({
          parent: activa,
          filter: 'latest_end_time IS NULL',
          pageSize: 250,
        });
        if ((data.participants ?? []).some(esAnfitrion)) {
          return { presente: true, ultimaSalida: null };
        }
      }

      /* No está dentro: ¿estuvo? Se miran las conferencias de esta reunión
         desde que se creó la clase y se toma su salida más reciente. */
      const { data: registros } = await meet.conferenceRecords.list({
        filter: `space.name = "${espacio.name}" AND start_time >= "${desde.toISOString()}"`,
        pageSize: 25,
      });
      let ultimaSalida: Date | null = null;
      for (const registro of registros.conferenceRecords ?? []) {
        if (!registro.name) continue;
        const { data } = await meet.conferenceRecords.participants.list({
          parent: registro.name,
          pageSize: 250,
        });
        for (const p of (data.participants ?? []).filter(esAnfitrion)) {
          if (!p.latestEndTime) continue;
          const salida = new Date(p.latestEndTime);
          if (!ultimaSalida || salida > ultimaSalida) ultimaSalida = salida;
        }
      }
      return { presente: false, ultimaSalida };
    } catch (causa) {
      this.avisar(causa);
      return null;
    }
  }

  private avisar(causa: unknown) {
    const respuesta = (
      causa as { response?: { status?: number; data?: unknown } }
    )?.response;
    const texto = respuesta
      ? `HTTP ${respuesta.status} ${JSON.stringify(respuesta.data)}`
      : causa instanceof Error
        ? causa.message
        : String(causa);
    if (texto === this.ultimoAviso) return;
    this.ultimoAviso = texto;
    this.log.warn(
      `No se pudo consultar Meet; las clases terminan a su hora. ¿Está habilitada la Meet REST API y el token tiene el alcance meetings.space.readonly? ${texto}`,
    );
  }
}
