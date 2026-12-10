import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_CACHE, crearRedis } from '../cache/cache.module';
import { DependenciaCaida } from '../common/errores/errores-dominio';
import { AppConfig } from '../config/config.module';
import {
  CorreoTransaccionalService,
  type EnvioAvisoInicioSesion,
  type EnvioOtp,
} from './correo-transaccional.service';

/**
 * Cola Redis para los correos de seguridad: los códigos OTP y los avisos de
 * inicio de sesión. Se usa una lista persistente en lugar de BullMQ porque la
 * instalación local de Redis 3 no soporta BullMQ; el contrato sigue siendo el
 * mismo: la petición solo encola y un trabajador independiente del ciclo HTTP
 * habla con Resend.
 *
 * El código nunca queda plano: el trabajo se cifra con AES-256-GCM antes de
 * entrar a Redis. La única representación verificable del OTP es su HMAC,
 * que administra OtpService en una clave con TTL. El aviso también va
 * cifrado: lleva la IP y el dispositivo de la persona.
 */
@Injectable()
export class CorreoOtpColaService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly log = new Logger('CorreoOtpCola');
  private readonly lector: Redis;
  private activo = false;

  private static readonly pendiente = 'correo:otp:pendientes';
  private static readonly enCurso = 'correo:otp:en-curso';
  private static readonly intentosMaximos = 5;
  /** Un aviso que llega un día tarde ya no sirve para reaccionar a tiempo. */
  private static readonly vigenciaAvisoMs = 24 * 60 * 60 * 1_000;

  constructor(
    @Inject(REDIS_CACHE) private readonly redis: Redis,
    private readonly config: AppConfig,
    private readonly correo: CorreoTransaccionalService,
  ) {
    this.lector = crearRedis(config, { nombre: 'correo-otp-trabajador' });
  }

  get estaHabilitado(): boolean {
    return this.correo.estaHabilitado;
  }

  async encolar(datos: EnvioOtp & { ip?: string | null }): Promise<void> {
    if (!this.correo.estaHabilitado) {
      throw new DependenciaCaida(
        'Resend',
        'servicio no configurado o inhabilitado',
      );
    }
    const trabajo: TrabajoOtp = {
      tipo: 'otp',
      destinatario: datos.destinatario,
      nombre: datos.nombre,
      /* La marca se lee al enviar con este id: sale la vigente. */
      institucionId: datos.institucionId,
      nombreInstitucion: datos.nombreInstitucion,
      codigo: datos.codigo,
      proposito: datos.proposito,
      expiraEnSegundos: datos.expiraEnSegundos,
      venceEn: Date.now() + datos.expiraEnSegundos * 1_000,
      intento: 0,
    };
    await this.meterEnCola(trabajo);
  }

  /**
   * Encola el aviso de un inicio de sesión desde una IP nueva. Sin proveedor
   * de correo no hay a quién encargárselo, y el aviso no es motivo para
   * frenar el acceso: quien llama decide si lo registra.
   */
  async encolarAvisoInicioSesion(datos: EnvioAvisoInicioSesion): Promise<void> {
    if (!this.correo.estaHabilitado) {
      throw new DependenciaCaida(
        'Resend',
        'servicio no configurado o inhabilitado',
      );
    }
    await this.meterEnCola({
      ...datos,
      tipo: 'aviso-inicio-sesion',
      venceEn: Date.now() + CorreoOtpColaService.vigenciaAvisoMs,
      intento: 0,
    });
  }

  private async meterEnCola(trabajo: Trabajo): Promise<void> {
    try {
      await this.redis.lpush(
        CorreoOtpColaService.pendiente,
        this.cifrar(trabajo),
      );
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }
  }

  onApplicationBootstrap(): void {
    if (this.config.esPrueba || !this.correo.estaHabilitado) return;
    this.activo = true;
    void this.recuperarTrabajosInterrumpidos().then(() => this.consumir());
  }

  onModuleDestroy(): void {
    this.activo = false;
  }

  private async consumir(): Promise<void> {
    while (this.activo) {
      try {
        const crudo = await this.lector.brpoplpush(
          CorreoOtpColaService.pendiente,
          CorreoOtpColaService.enCurso,
          2,
        );
        if (crudo) await this.procesar(crudo);
      } catch (error) {
        this.log.error(
          'El trabajador de correos no pudo leer la cola',
          error as Error,
        );
        await esperar(1_000);
      }
    }
  }

  private async procesar(crudo: string): Promise<void> {
    let trabajo: Trabajo;
    try {
      trabajo = this.descifrar(crudo);
    } catch {
      /* Un trabajo ilegible no debe bloquear el resto de la cola. */
      await this.redis.lrem(CorreoOtpColaService.enCurso, 1, crudo);
      this.log.error('Se descartó un trabajo OTP cifrado inválido');
      return;
    }

    if (trabajo.venceEn <= Date.now()) {
      await this.redis.lrem(CorreoOtpColaService.enCurso, 1, crudo);
      return;
    }

    try {
      if (trabajo.tipo === 'aviso-inicio-sesion') {
        await this.correo.enviarAvisoInicioSesion(trabajo);
      } else {
        await this.correo.enviarOtp(trabajo);
      }
      await this.redis.lrem(CorreoOtpColaService.enCurso, 1, crudo);
    } catch (error) {
      await this.redis.lrem(CorreoOtpColaService.enCurso, 1, crudo);
      if (trabajo.intento + 1 >= CorreoOtpColaService.intentosMaximos) {
        this.log.error(
          `Un correo (${trabajo.tipo}) agotó sus reintentos`,
          error as Error,
        );
        return;
      }
      trabajo.intento += 1;
      /* Retroceso corto: el correo expira pronto y no conviene prolongar el
         reintento hasta después de su TTL. */
      await esperar(Math.min(2 ** trabajo.intento * 1_000, 8_000));
      await this.redis.lpush(
        CorreoOtpColaService.pendiente,
        this.cifrar(trabajo),
      );
    }
  }

  private async recuperarTrabajosInterrumpidos(): Promise<void> {
    try {
      /* Si el proceso cayó a mitad de un envío, el trabajo vuelve a la cola.
         Un correo repetido lleva el mismo OTP y es preferible a perderlo. */
      for (;;) {
        const trabajo = await this.redis.rpoplpush(
          CorreoOtpColaService.enCurso,
          CorreoOtpColaService.pendiente,
        );
        if (!trabajo) break;
      }
    } catch (error) {
      this.log.warn(
        `No se recuperaron trabajos OTP pendientes: ${(error as Error).message}`,
      );
    }
  }

  private cifrar(trabajo: Trabajo): string {
    const iv = randomBytes(12);
    const cifrador = createCipheriv('aes-256-gcm', this.clave(), iv);
    const contenido = Buffer.concat([
      cifrador.update(JSON.stringify(trabajo), 'utf8'),
      cifrador.final(),
    ]);
    return JSON.stringify({
      v: 1,
      iv: iv.toString('base64url'),
      tag: cifrador.getAuthTag().toString('base64url'),
      contenido: contenido.toString('base64url'),
    });
  }

  private descifrar(crudo: string): Trabajo {
    const sobre = JSON.parse(crudo) as SobreCifrado;
    if (sobre.v !== 1 || !sobre.iv || !sobre.tag || !sobre.contenido) {
      throw new Error('Sobre OTP inválido');
    }
    const descifrador = createDecipheriv(
      'aes-256-gcm',
      this.clave(),
      Buffer.from(sobre.iv, 'base64url'),
    );
    descifrador.setAuthTag(Buffer.from(sobre.tag, 'base64url'));
    const texto = Buffer.concat([
      descifrador.update(Buffer.from(sobre.contenido, 'base64url')),
      descifrador.final(),
    ]).toString('utf8');
    const trabajo = JSON.parse(texto) as Trabajo | Omit<TrabajoOtp, 'tipo'>;
    /* Los trabajos encolados antes de existir los avisos no llevan `tipo`:
       todos eran códigos. */
    return 'tipo' in trabajo ? trabajo : { ...trabajo, tipo: 'otp' };
  }

  private clave(): Buffer {
    const secreto =
      this.config.get('OTP_SECRETO') ?? this.config.get('JWT_SECRETO');
    return createHash('sha256')
      .update(`kooaly:correo-otp:v1:${secreto}`)
      .digest();
  }
}

type Control = { venceEn: number; intento: number };
type TrabajoOtp = EnvioOtp & Control & { tipo: 'otp' };
type TrabajoAviso = EnvioAvisoInicioSesion &
  Control & { tipo: 'aviso-inicio-sesion' };
type Trabajo = TrabajoOtp | TrabajoAviso;
type SobreCifrado = { v: 1; iv: string; tag: string; contenido: string };

const esperar = (milisegundos: number) =>
  new Promise<void>((resolver) => setTimeout(resolver, milisegundos));
