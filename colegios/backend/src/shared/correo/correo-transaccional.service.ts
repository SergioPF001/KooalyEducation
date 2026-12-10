import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';
import { DependenciaCaida } from '../common/errores/errores-dominio';
import { AppConfig } from '../config/config.module';
import { MarcaCorreoService, type MarcaCorreo } from './marca-correo.service';
import {
  plantillaOtp,
  type CorreoRenderizado,
  type PropositoOtp,
} from './plantillas-otp';
import {
  plantillaAvisoInicioSesion,
  type DatosAvisoInicioSesion,
} from './plantilla-aviso-inicio';

/** De qué colegio es el correo: su marca se lee al enviarlo, no al encolarlo. */
interface DelColegio {
  institucionId?: string;
  /** Respaldo para trabajos encolados antes de viajar el id. */
  nombreInstitucion?: string;
}

export interface EnvioOtp extends DelColegio {
  destinatario: string;
  nombre: string;
  codigo: string;
  proposito: PropositoOtp;
  expiraEnSegundos: number;
}

export type EnvioAvisoInicioSesion = Omit<DatosAvisoInicioSesion, 'marca'> &
  DelColegio;

/** Adaptador único hacia Resend; las reglas de seguridad no conocen la API externa. */
@Injectable()
export class CorreoTransaccionalService {
  private readonly log = new Logger('CorreoTransaccional');
  private readonly resend: Resend | null;

  constructor(
    private readonly config: AppConfig,
    private readonly marcas: MarcaCorreoService,
  ) {
    const apiKey = config.get('RESEND_API_KEY');
    this.resend =
      config.get('RESEND_ACTIVO') && apiKey ? new Resend(apiKey) : null;
  }

  /** Indica si el proveedor puede entregar correos en este proceso. */
  get estaHabilitado(): boolean {
    return this.resend !== null;
  }

  async enviarOtp(datos: EnvioOtp): Promise<void> {
    await this.enviar('un OTP', datos.destinatario, datos, (marca) =>
      plantillaOtp({
        ...datos,
        expiraEnMinutos: Math.ceil(datos.expiraEnSegundos / 60),
        marca,
      }),
    );
  }

  async enviarAvisoInicioSesion(datos: EnvioAvisoInicioSesion): Promise<void> {
    await this.enviar(
      'un aviso de inicio de sesión',
      datos.destinatario,
      datos,
      (marca) => plantillaAvisoInicioSesion({ ...datos, marca }),
    );
  }

  /**
   * Entrega un correo ya decidido. La marca del colegio se lee aquí, en el
   * momento de enviar: lo que administración cambió hace un segundo ya sale.
   */
  private async enviar(
    que: string,
    destinatario: string,
    colegio: DelColegio,
    componer: (marca: MarcaCorreo) => CorreoRenderizado,
  ): Promise<void> {
    if (!this.resend) {
      const motivo = this.config.get('RESEND_ACTIVO')
        ? 'RESEND_API_KEY no configurada'
        : 'servicio inhabilitado temporalmente';
      this.log.warn(`No se envió ${que}: ${motivo}`);
      throw new DependenciaCaida('Resend', motivo);
    }

    const marca = await this.marcas.de(
      colegio.institucionId,
      colegio.nombreInstitucion,
    );
    const correo = componer(marca);
    const imagenes = [marca.cabecera, marca.pie].filter(
      (imagen) => imagen !== null,
    );
    const from = `${this.config.get('RESEND_FROM_NAME')} <${this.config.get('RESEND_FROM_EMAIL')}>`;

    try {
      const respuesta = await this.resend.emails.send({
        from,
        to: [destinatario],
        ...(this.config.get('RESEND_REPLY_TO_EMAIL')
          ? { replyTo: this.config.get('RESEND_REPLY_TO_EMAIL') }
          : {}),
        subject: correo.asunto,
        html: correo.html,
        text: correo.texto,
        ...(imagenes.length > 0
          ? {
              attachments: imagenes.map((imagen) => ({
                filename: imagen.archivo,
                content: imagen.png,
                contentId: imagen.cid,
              })),
            }
          : {}),
      });

      if (respuesta.error) {
        throw new Error(respuesta.error.message);
      }
    } catch (error) {
      this.log.error(
        `Resend no aceptó ${que} para ${ocultarCorreo(destinatario)}: ${(error as Error).message}`,
      );
      throw new DependenciaCaida('Resend');
    }
  }
}

function ocultarCorreo(correo: string): string {
  const [local, dominio] = correo.split('@');
  if (!local || !dominio) return 'destinatario inválido';
  return `${local.slice(0, 2)}***@${dominio}`;
}
