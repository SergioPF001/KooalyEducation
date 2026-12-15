import { createHmac, createHash, randomBytes, randomInt } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import {
  DependenciaCaida,
  ReglaViolada,
} from '../common/errores/errores-dominio';
import { AppConfig } from '../config/config.module';
import { REDIS_CACHE } from '../cache/cache.module';
import { CorreoTransaccionalService } from './correo-transaccional.service';
import { CorreoOtpColaService } from './correo-otp-cola.service';
import type { PropositoOtp } from './plantillas-otp';
import { BASE_DE_DATOS, type BaseDeDatos } from '../database/base-de-datos';

export interface SolicitudOtp {
  destinatario: string;
  nombre: string;
  proposito: PropositoOtp;
  /** Identificador interno, nunca correo ni dato que pueda adivinarse. */
  sujeto: string;
  /** Solo se convierte a una huella para el límite anti-bombardeo. */
  ip?: string | null;
  /** La marca sale de la configuración de su propia institución. */
  institucionId?: string;
}

/**
 * Emite y consume códigos de un solo uso. Solo Redis conserva el estado, de
 * modo que funciona igual detrás de varias instancias y no añade códigos ni
 * secretos a la base de datos o a los registros.
 */
@Injectable()
export class OtpService {
  constructor(
    @Inject(REDIS_CACHE) private readonly redis: Redis,
    private readonly config: AppConfig,
    private readonly correo: CorreoTransaccionalService,
    private readonly cola: CorreoOtpColaService,
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
  ) {}

  /** MFA por correo solo puede exigirse cuando el proveedor está disponible. */
  get estaHabilitado(): boolean {
    return this.correo.estaHabilitado;
  }

  async emitir(datos: SolicitudOtp): Promise<void> {
    await this.exigirLimiteDeSolicitud(datos);
    const claveEnfriamiento = `${this.clave(datos.proposito, datos.sujeto)}:reenvio`;
    const habilitado = await this.escribirSiAusente(
      claveEnfriamiento,
      '1',
      this.config.get('OTP_REENVIO_SEGUNDOS'),
    );
    if (!habilitado) {
      throw new ReglaViolada(
        'Espera un momento antes de solicitar otro código',
      );
    }

    const codigo = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const expiraEnSegundos = Math.min(
      300,
      this.config.get('OTP_EXPIRA_SEGUNDOS'),
    );
    try {
      await this.redis.set(
        this.clave(datos.proposito, datos.sujeto),
        JSON.stringify({
          hash: this.huella(datos.proposito, datos.sujeto, codigo),
          intentos: 0,
        }),
        'EX',
        expiraEnSegundos,
      );
      await this.cola.encolar({
        ...datos,
        nombreInstitucion: await this.nombreInstitucion(datos.institucionId),
        codigo,
        expiraEnSegundos,
      });
    } catch (error) {
      await this.eliminarSilencioso(this.clave(datos.proposito, datos.sujeto));
      await this.eliminarSilencioso(claveEnfriamiento);
      if (error instanceof DependenciaCaida || error instanceof ReglaViolada)
        throw error;
      throw new DependenciaCaida('Redis', error);
    }
  }

  /** Verifica, cuenta el fallo y consume el código correcto en una sola operación atómica. */
  async verificar(
    proposito: PropositoOtp,
    sujeto: string,
    codigo: string,
  ): Promise<void> {
    let resultado: number;
    try {
      resultado = Number(
        await this.redis.eval(
          LUA_VERIFICAR_Y_CONSUMIR,
          1,
          this.clave(proposito, sujeto),
          this.huella(proposito, sujeto, codigo),
          String(Math.min(5, this.config.get('OTP_INTENTOS_MAXIMOS'))),
        ),
      );
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }

    if (resultado === 1) {
      /* La espera entre envíos protege a un código pendiente; uno ya usado no
         lo está. Si se queda, quien entra con su clave provisional y la cambia
         —lo que cierra su sesión— no puede volver a entrar hasta que pase el
         minuto del primer código. El tope por hora sigue contando igual. */
      await this.eliminarSilencioso(`${this.clave(proposito, sujeto)}:reenvio`);
      return;
    }
    if (resultado === 2) {
      throw new ReglaViolada('El código es incorrecto. Solicita uno nuevo.');
    }
    throw new ReglaViolada(
      'El código es inválido o ya venció. Solicita uno nuevo.',
    );
  }

  /**
   * Consume el OTP de notas y entrega una autorización opaca, corta y ligada
   * al docente, asignación y periodo. Permite que el botón Guadar envíe varias
   * celdas sin reutilizar el mismo OTP ni volverlo a mandar al cliente.
   */
  async autorizarGuardadoDeNotas(
    usuarioId: string,
    codigo: string,
    asignacionId: string,
    periodoId: string,
  ): Promise<string> {
    await this.verificar('confirmar-notas', usuarioId, codigo);
    const autorizacion = randomBytes(32).toString('base64url');
    const huella = createHash('sha256')
      .update(autorizacion)
      .digest('base64url');
    try {
      await this.redis.set(
        this.claveAutorizacionNotas(usuarioId, huella),
        JSON.stringify({ asignacionId, periodoId }),
        'EX',
        120,
      );
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }
    return autorizacion;
  }

  /**
   * El OTP de recuperación se consume al validar el código; a cambio se crea
   * una autorización opaca y corta que solo permite establecer la contraseña.
   * Así el cliente puede separar ambos pasos sin conservar ni reenviar el OTP.
   */
  async autorizarRestablecimientoContrasena(
    usuarioId: string,
    codigo: string,
  ): Promise<string> {
    await this.verificar('restablecer-contrasena', usuarioId, codigo);
    const autorizacion = randomBytes(32).toString('base64url');
    const huella = createHash('sha256')
      .update(autorizacion)
      .digest('base64url');
    try {
      await this.redis.set(
        this.claveAutorizacionRecuperacion(huella),
        usuarioId,
        'EX',
        300,
      );
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }
    return autorizacion;
  }

  /** Consume una autorización de recuperación: no puede reutilizarse. */
  async consumirAutorizacionRestablecimiento(
    autorizacion: string,
  ): Promise<string> {
    const huella = createHash('sha256')
      .update(autorizacion)
      .digest('base64url');
    try {
      /* GETDEL llegó después de la versión de Redis que el despliegue actual
         soporta. Este script conserva la misma operación atómica sin exigir
         una actualización de infraestructura para restablecer una clave. */
      const usuarioId = (await this.redis.eval(
        LUA_CONSUMIR_AUTORIZACION,
        1,
        this.claveAutorizacionRecuperacion(huella),
      )) as string | null;
      if (!usuarioId) {
        throw new ReglaViolada(
          'La confirmación de seguridad venció. Solicita un código nuevo.',
        );
      }
      return usuarioId;
    } catch (error) {
      if (error instanceof ReglaViolada) throw error;
      throw new DependenciaCaida('Redis', error);
    }
  }

  async exigirAutorizacionDeNotas(
    usuarioId: string,
    autorizacion: string | undefined,
    asignacionId: string,
    periodoId: string,
  ): Promise<void> {
    if (!autorizacion) {
      throw new ReglaViolada(
        'Confirma este guardado con el código enviado a tu correo',
      );
    }
    const huella = createHash('sha256')
      .update(autorizacion)
      .digest('base64url');
    try {
      const crudo = await this.redis.get(
        this.claveAutorizacionNotas(usuarioId, huella),
      );
      const contexto = crudo
        ? (JSON.parse(crudo) as { asignacionId: string; periodoId: string })
        : null;
      if (
        !contexto ||
        contexto.asignacionId !== asignacionId ||
        contexto.periodoId !== periodoId
      ) {
        throw new ReglaViolada(
          'La confirmación de seguridad venció. Solicita un código nuevo.',
        );
      }
    } catch (error) {
      if (error instanceof ReglaViolada) throw error;
      throw new DependenciaCaida('Redis', error);
    }
  }

  private clave(proposito: PropositoOtp, sujeto: string): string {
    /* Evita que las claves revelen UUID, correos u otros identificadores. */
    const id = createHash('sha256').update(sujeto).digest('base64url');
    return `otp:v1:${proposito}:${id}`;
  }

  /** Cuotas independientes: una cuenta y una red compartida no tienen el mismo límite. */
  private async exigirLimiteDeSolicitud(datos: SolicitudOtp): Promise<void> {
    const usuario = `${this.clave(datos.proposito, datos.sujeto)}:solicitudes-hora`;
    const origen = createHash('sha256')
      .update(datos.ip?.trim() || 'origen-desconocido')
      .digest('base64url');
    const ip = `otp:v1:${datos.proposito}:ip:${origen}:solicitudes-hora`;
    const limites: readonly [string, number][] = [
      [usuario, this.config.get('OTP_MAX_SOLICITUDES_HORA')],
      [ip, this.config.get('OTP_MAX_SOLICITUDES_IP_HORA')],
    ];
    try {
      for (const [clave, maximo] of limites) {
        const total = Number(
          await this.redis.eval(LUA_CONTAR_SOLICITUD, 1, clave),
        );
        if (total > maximo) {
          throw new ReglaViolada(
            'Se alcanzó el límite de solicitudes. Intentá de nuevo más tarde.',
          );
        }
      }
    } catch (error) {
      if (error instanceof ReglaViolada) throw error;
      throw new DependenciaCaida('Redis', error);
    }
  }

  private huella(
    proposito: PropositoOtp,
    sujeto: string,
    codigo: string,
  ): string {
    const secreto =
      this.config.get('OTP_SECRETO') ?? this.config.get('JWT_SECRETO');
    return createHmac('sha256', secreto)
      .update(`kooaly:otp:v1:${proposito}:${sujeto}:${codigo}`)
      .digest('base64url');
  }

  private claveAutorizacionNotas(usuarioId: string, huella: string): string {
    return `otp:v1:autorizacion-notas:${createHash('sha256').update(usuarioId).digest('base64url')}:${huella}`;
  }

  private claveAutorizacionRecuperacion(huella: string): string {
    return `otp:v1:autorizacion-restablecimiento:${huella}`;
  }

  /** La marca nunca impide una acción de seguridad: ante una lectura fallida
   * el correo conserva la identidad neutral de la plataforma. */
  private async nombreInstitucion(
    institucionId: string | undefined,
  ): Promise<string | undefined> {
    if (!institucionId) return undefined;
    try {
      const institucion = await this.bd.uno<{ nombre: string }>(
        `SELECT nombre FROM instituciones WHERE id = $1 AND eliminado_en IS NULL`,
        [institucionId],
      );
      return institucion?.nombre;
    } catch {
      return undefined;
    }
  }

  private async escribirSiAusente(
    clave: string,
    valor: string,
    ttl: number,
  ): Promise<boolean> {
    try {
      return (await this.redis.set(clave, valor, 'EX', ttl, 'NX')) === 'OK';
    } catch (error) {
      throw new DependenciaCaida('Redis', error);
    }
  }

  private async eliminarSilencioso(clave: string): Promise<void> {
    try {
      await this.redis.del(clave);
    } catch {
      // El enfriamiento expira solo; el error original es más útil para quien llama.
    }
  }
}

const LUA_VERIFICAR_Y_CONSUMIR = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 0 end
local ttl = redis.call('PTTL', KEYS[1])
if ttl <= 0 then redis.call('DEL', KEYS[1]); return 0 end
local otp = cjson.decode(raw)
if otp.hash == ARGV[1] then
  redis.call('DEL', KEYS[1])
  return 1
end
otp.intentos = (otp.intentos or 0) + 1
if otp.intentos >= tonumber(ARGV[2]) then
  redis.call('DEL', KEYS[1])
  return 2
end
redis.call('SET', KEYS[1], cjson.encode(otp), 'PX', ttl)
return 0`;

const LUA_CONTAR_SOLICITUD = `
local total = redis.call('INCR', KEYS[1])
if total == 1 then redis.call('EXPIRE', KEYS[1], 3600) end
return total`;

const LUA_CONSUMIR_AUTORIZACION = `
local valor = redis.call('GET', KEYS[1])
if valor then redis.call('DEL', KEYS[1]) end
return valor`;
