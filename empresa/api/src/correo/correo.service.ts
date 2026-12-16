import { Inject, Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';
import { Bd } from '../bd/bd.service';
import { CONFIG, type Config } from '../config';
import { marco, type Correo } from './plantillas';

/**
 * Envía los correos de la plataforma con Resend.
 *
 * Sin `RESEND_API_KEY` (desarrollo) no sale nada: el correo se escribe en el
 * log —con sus enlaces, para poder probar el restablecimiento— y queda
 * registrado como `simulado`. Un fallo de envío nunca tumba la operación que
 * lo pidió: se registra como `fallido` y el equipo lo ve en el historial.
 */
@Injectable()
export class CorreoService {
  private readonly log = new Logger('Correo');
  private readonly resend: Resend | null;

  constructor(
    @Inject(CONFIG) private readonly config: Config,
    private readonly bd: Bd,
  ) {
    this.resend = config.RESEND_API_KEY ? new Resend(config.RESEND_API_KEY) : null;
  }

  async enviar(tipo: string, destinatario: string, correo: Correo): Promise<boolean> {
    const html = marco(correo, this.config.URL_WEB);
    let estado: 'enviado' | 'simulado' | 'fallido' = 'simulado';
    let error: string | null = null;

    if (!this.resend) {
      this.log.log(
        // El enlace puede traer un token de restablecimiento: en producción no se escribe.
        `[simulado] ${tipo} → ${destinatario}: «${correo.asunto}»` +
          (correo.boton && !this.config.esProduccion ? ` · ${correo.boton.url}` : ''),
      );
    } else {
      try {
        const { error: fallo } = await this.resend.emails.send({
          from: this.config.CORREO_REMITENTE,
          to: destinatario,
          subject: correo.asunto,
          html,
          ...(this.config.CORREO_RESPONDER_A ? { replyTo: this.config.CORREO_RESPONDER_A } : {}),
        });
        if (fallo) throw new Error(fallo.message);
        estado = 'enviado';
      } catch (causa) {
        estado = 'fallido';
        error = causa instanceof Error ? causa.message : String(causa);
        this.log.error(`No se pudo enviar ${tipo} a ${destinatario}: ${error}`);
      }
    }

    await this.bd
      .comoSistema((s) =>
        s.ejecutar(
          `INSERT INTO correos (destinatario, asunto, tipo, estado, error) VALUES ($1, $2, $3, $4, $5)`,
          [destinatario, correo.asunto, tipo, estado, error],
        ),
      )
      .catch((e: unknown) => this.log.error(`No se pudo registrar el correo: ${String(e)}`));
    return estado !== 'fallido';
  }

  /** Aviso al buzón del equipo, si está configurado. */
  async avisarEquipo(tipo: string, correo: Correo): Promise<void> {
    if (this.config.CORREO_EQUIPO) await this.enviar(tipo, this.config.CORREO_EQUIPO, correo);
  }
}
