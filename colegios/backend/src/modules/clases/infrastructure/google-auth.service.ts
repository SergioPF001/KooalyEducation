import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { google } from 'googleapis';
import { AppConfig } from '../../../shared/config/config.module';
import { ALCANCES_WORKSPACE } from '../application/google-workspace.reglas';

type OAuth2Client = InstanceType<typeof google.auth.OAuth2>;
type JwtClient = InstanceType<typeof google.auth.JWT>;

/**
 * Con qué cuenta se habla con Google.
 *
 *  · La cuenta organizadora de Kooaly, con OAuth2 y su refresh token: la de
 *    respaldo, para los colegios que no conectaron su Google Workspace.
 *  · La cuenta de servicio de Kooaly actuando como un docente: la del
 *    colegio que autorizó la delegación en su consola de Google. La reunión
 *    queda en el calendario del docente y él es el anfitrión.
 *
 * Las comparten Calendar —crear la reunión— y Meet —saber quién está
 * dentro—; `googleapis` renueva solo los tokens de acceso.
 */
@Injectable()
export class GoogleAuthService {
  private readonly log = new Logger('GoogleAuth');
  private cliente: OAuth2Client | null = null;
  private organizador: Promise<string | null> | null = null;
  /** Un cliente por docente: así cada uno reutiliza su token mientras dura. */
  private readonly delegados = new Map<string, JwtClient>();
  private readonly idsDelegados = new Map<string, Promise<string | null>>();

  constructor(private readonly config: AppConfig) {}

  /** Si Kooaly tiene su cuenta de servicio para el Workspace de los colegios. */
  get delegacionDisponible(): boolean {
    return Boolean(
      this.config.get('GOOGLE_SA_EMAIL') &&
      this.config.get('GOOGLE_SA_CLAVE_PRIVADA'),
    );
  }

  /** El ID de cliente que el colegio pega en su consola de Google. */
  get clienteIdDelegacion(): string | null {
    return this.config.get('GOOGLE_SA_CLIENT_ID') ?? null;
  }

  /**
   * La cuenta de servicio actuando como `correo`. Quien la pide ya comprobó
   * que el correo es de un docente del colegio y de su dominio autorizado:
   * acá no se decide a quién se representa.
   */
  comoUsuario(correo: string): JwtClient {
    const clave = correo.trim().toLowerCase();
    const guardado = this.delegados.get(clave);
    if (guardado) return guardado;
    if (!this.delegacionDisponible) {
      throw new ServiceUnavailableException(
        'Kooaly todavía no tiene configurada su cuenta de servicio de Google en el servidor',
      );
    }
    const auth = new google.auth.JWT({
      email: this.config.get('GOOGLE_SA_EMAIL'),
      /* En el .env la clave va en una línea, con los saltos como `\n`. */
      key: this.config.get('GOOGLE_SA_CLAVE_PRIVADA')?.replace(/\\n/g, '\n'),
      scopes: [...ALCANCES_WORKSPACE],
      subject: clave,
    });
    this.delegados.set(clave, auth);
    return auth;
  }

  /**
   * El id de Google del docente, si el token lo dice. Sirve para reconocerlo
   * dentro de la reunión; nulo si no se sabe, y entonces el monitor mira a
   * cualquiera que haya estado dentro.
   */
  idDe(correo: string): Promise<string | null> {
    const clave = correo.trim().toLowerCase();
    let id = this.idsDelegados.get(clave);
    if (!id) {
      id = (async () => {
        try {
          const auth = this.comoUsuario(clave);
          const { token } = await auth.getAccessToken();
          if (!token) return null;
          const info = await auth.getTokenInfo(token);
          return info.sub ?? info.user_id ?? null;
        } catch {
          this.idsDelegados.delete(clave);
          return null;
        }
      })();
      this.idsDelegados.set(clave, id);
    }
    return id;
  }

  /** Si están las tres credenciales; sin ellas no se puede hablar con Google. */
  get configurado(): boolean {
    return Boolean(
      this.config.get('GOOGLE_CLIENT_ID') &&
      this.config.get('GOOGLE_CLIENT_SECRET') &&
      this.config.get('GOOGLE_REFRESH_TOKEN'),
    );
  }

  auth(): OAuth2Client {
    if (this.cliente) return this.cliente;
    if (!this.configurado) {
      throw new ServiceUnavailableException(
        'Las clases en vivo no están configuradas: faltan las credenciales de Google en el servidor',
      );
    }
    const auth = new google.auth.OAuth2(
      this.config.get('GOOGLE_CLIENT_ID'),
      this.config.get('GOOGLE_CLIENT_SECRET'),
    );
    auth.setCredentials({
      refresh_token: this.config.get('GOOGLE_REFRESH_TOKEN'),
    });
    this.cliente = auth;
    return auth;
  }

  /**
   * El id de Google de la cuenta organizadora —el `sub` de su token—. Es el
   * mismo número con que Meet nombra a un participante (`users/{id}`), y así
   * se reconoce al anfitrión dentro de la reunión. Nulo si el token no trae
   * el alcance `openid`.
   */
  idOrganizador(): Promise<string | null> {
    this.organizador ??= (async () => {
      try {
        const { token } = await this.auth().getAccessToken();
        if (!token) return null;
        const info = await this.auth().getTokenInfo(token);
        return info.sub ?? info.user_id ?? null;
      } catch (causa) {
        this.log.warn(
          `No se pudo saber qué cuenta organiza las clases: ${causa instanceof Error ? causa.message : String(causa)}`,
        );
        /* Se vuelve a intentar en la próxima consulta. */
        this.organizador = null;
        return null;
      }
    })();
    return this.organizador;
  }
}
