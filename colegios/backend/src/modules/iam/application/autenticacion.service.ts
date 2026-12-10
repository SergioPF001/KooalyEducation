import { Inject, Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { v7 as uuidv7 } from 'uuid';
import { IsNull } from 'typeorm';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { AppConfig } from '../../../shared/config/config.module';
import {
  DependenciaCaida,
  NoAutorizado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import type { CargaToken } from '../../../shared/autorizacion/guardia-autenticacion';
import { Usuario } from '../infrastructure/entities/usuario.entity';
import { SesionAcceso } from '../infrastructure/entities/sesion-acceso.entity';
import { ServicioContrasenas } from './servicio-contrasenas';
import { ProteccionInicioSesionService } from './proteccion-inicio-sesion.service';
import { MfaIpConfiableService } from './mfa-ip-confiable.service';
import { SeguridadCuentaService } from './seguridad-cuenta.service';
import { politicaDosPasos, usaDosPasos } from './politica-dos-pasos';
import { OtpService } from '../../../shared/correo/otp.service';
import { Reloj } from '../../../shared/common/reloj';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';

export interface DatosSesion {
  ip: string | null;
  agente: string | null;
}

export interface ResultadoAcceso {
  tokenAcceso: string;
  tokenRefresco: string;
  expiraRefrescoEn: Date;
  usuario: {
    id: string;
    email: string;
    nombres: string;
    apellidos: string;
    avatarUrl: string | null;
    roles: string[];
    debeCambiarContrasena: boolean;
    superAdmin: boolean;
  };
}

/** La contraseña fue correcta, pero el rol exige completar el segundo factor. */
export interface ResultadoMfaPendiente {
  requiereMfa: true;
  /** UUID interno, válido solo junto con el OTP recién enviado al correo. */
  desafioId: string;
}

export type ResultadoInicioSesion = ResultadoAcceso | ResultadoMfaPendiente;

/** Perfiles y permisos de un usuario, resueltos de una vez al iniciar sesión. */
interface PerfilResuelto {
  roles: string[];
  permisos: string[];
  alumnoId: string | null;
  docenteId: string | null;
  apoderadoId: string | null;
}

@Injectable()
export class AutenticacionService {
  private readonly log = new Logger('Autenticacion');

  constructor(
    private readonly reloj: Reloj,
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
    private readonly contrasenas: ServicioContrasenas,
    private readonly proteccionInicio: ProteccionInicioSesionService,
    private readonly mfaIps: MfaIpConfiableService,
    private readonly otp: OtpService,
    private readonly seguridad: SeguridadCuentaService,
  ) {}

  /**
   * Inicio de sesión.
   *
   * Se comprueba la contraseña aunque el usuario no exista, contra un hash de
   * descarte. Sin eso, la respuesta llega mucho antes cuando el correo no está
   * registrado, y esa diferencia de tiempo permite averiguar qué correos son
   * usuarios del colegio.
   */
  async iniciarSesion(
    email: string,
    contrasena: string,
    datos: DatosSesion,
  ): Promise<ResultadoInicioSesion> {
    await this.proteccionInicio.exigirNoBloqueado(email, datos.ip);

    const usuario = await this.uow
      .repositorio(Usuario)
      .findOne({ where: { email, eliminadoEn: IsNull() } });

    const hashAComprobar = usuario?.hashContrasena ?? HASH_DESCARTE;
    const correcta = await this.contrasenas.comprobar(
      contrasena,
      hashAComprobar,
    );

    if (!usuario || !correcta) {
      await this.proteccionInicio.registrarFallo(email, datos.ip);
      throw new NoAutorizado('Correo o contraseña incorrectos');
    }
    if (!usuario.puedeIngresar) {
      await this.proteccionInicio.registrarFallo(email, datos.ip);
      throw new NoAutorizado('Correo o contraseña incorrectos');
    }

    const perfil = await this.resolverPerfil(usuario.id);
    const excepcionLocal =
      !this.config.esProduccion &&
      this.config.get('MFA_PERMITIR_SIN_CORREO_LOCAL') &&
      !this.otp.estaHabilitado;
    if (
      !excepcionLocal &&
      (await this.pideCodigo(usuario, perfil.roles, datos.ip))
    ) {
      if (!this.otp.estaHabilitado) {
        throw new DependenciaCaida('Correo de verificación');
      }
      await this.otp.emitir({
        destinatario: usuario.email,
        nombre: usuario.nombres,
        proposito: 'iniciar-sesion-mfa',
        sujeto: usuario.id,
        ip: datos.ip,
        institucionId: usuario.institucionId,
      });
      return { requiereMfa: true, desafioId: usuario.id };
    }
    await this.proteccionInicio.limpiarFallos(email, datos.ip);
    return this.abrirSesion(usuario, perfil, datos);
  }

  /** Completa el segundo factor antes de crear cualquier sesión o JWT. */
  async verificarMfa(
    desafioId: string,
    codigo: string,
    datos: DatosSesion,
  ): Promise<ResultadoAcceso> {
    const usuario = await this.uow
      .repositorio(Usuario)
      .findOne({ where: { id: desafioId, eliminadoEn: IsNull() } });
    if (!usuario?.puedeIngresar) {
      throw new NoAutorizado('El código es inválido o ya venció');
    }

    const perfil = await this.resolverPerfil(usuario.id);
    if (
      !usaDosPasos(
        politicaDosPasos(usuario.email, perfil.roles),
        usuario.dosPasosActivo,
      )
    ) {
      throw new NoAutorizado('Esta cuenta no requiere verificación adicional');
    }
    await this.proteccionInicio.exigirNoBloqueado(usuario.email, datos.ip);
    try {
      await this.otp.verificar('iniciar-sesion-mfa', usuario.id, codigo);
    } catch (error) {
      if (error instanceof ReglaViolada) {
        await this.proteccionInicio.registrarFallo(usuario.email, datos.ip);
      }
      throw error;
    }
    await this.proteccionInicio.limpiarFallos(usuario.email, datos.ip);
    /* Con el código correcto, esta IP queda verificada para la cuenta: la
       próxima vez que un alumno o docente entre desde ella no se le pide. Si
       no se pudo recordar, entra igual; solo se le volverá a pedir. */
    try {
      await this.mfaIps.recordar(usuario.id, datos.ip);
    } catch (error) {
      this.log.warn(`No se pudo recordar la IP verificada: ${String(error)}`);
    }
    return this.abrirSesion(usuario, perfil, datos);
  }

  /**
   * Refresco con rotación.
   *
   * El token usado se revoca y se emite otro. Si llega uno ya revocado, hay dos
   * explicaciones —un atacante con una copia, o el usuario legítimo al que se
   * la robaron— y no hay forma de distinguirlas, así que se corta la familia
   * entera y ambos vuelven a identificarse. Es molesto una vez; lo contrario es
   * una sesión robada que dura para siempre.
   */
  async refrescar(
    tokenRefresco: string,
    datos: DatosSesion,
  ): Promise<ResultadoAcceso> {
    const huella = this.contrasenas.huella(tokenRefresco);

    const resultado = await this.uow.ejecutar(async (gestor) => {
      const sesion = await gestor.getRepository(SesionAcceso).findOne({
        where: { tokenHash: huella },
        lock: { mode: 'pessimistic_write' },
      });

      if (!sesion) throw new NoAutorizado('Tu sesión no es válida');

      if (sesion.revocadoEn !== null) {
        await gestor
          .getRepository(SesionAcceso)
          .update(
            { familiaId: sesion.familiaId, revocadoEn: IsNull() },
            { revocadoEn: new Date(), motivoRevocacion: 'robo_detectado' },
          );
        this.log.warn(
          `Token de refresco reutilizado (familia ${sesion.familiaId}): familia revocada`,
        );
        // Confirmar la revocación antes de lanzar: una excepción aquí la revertiría.
        return null;
      }

      if (sesion.expiraEn <= this.reloj.ahora()) {
        throw new NoAutorizado('Tu sesión expiró. Vuelve a iniciar sesión.');
      }

      const usuario = await gestor
        .getRepository(Usuario)
        .findOne({ where: { id: sesion.usuarioId } });
      if (!usuario?.puedeIngresar)
        throw new NoAutorizado('Esta cuenta está deshabilitada');

      await gestor
        .getRepository(SesionAcceso)
        .update(
          { id: sesion.id },
          { revocadoEn: new Date(), motivoRevocacion: 'rotacion' },
        );

      const perfil = await this.resolverPerfil(usuario.id);
      return this.emitirSesion(usuario, perfil, sesion.familiaId, datos);
    });
    if (!resultado) {
      throw new NoAutorizado(
        'Tu sesión se cerró por seguridad. Vuelve a iniciar sesión.',
      );
    }
    return resultado;
  }

  /** Cierra una sesión concreta. Las demás del usuario siguen abiertas. */
  async cerrarSesion(tokenRefresco: string): Promise<void> {
    const huella = this.contrasenas.huella(tokenRefresco);
    await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(SesionAcceso);
      const sesion = await repo.findOne({
        where: { tokenHash: huella },
        lock: { mode: 'pessimistic_write' },
      });
      if (!sesion) return;
      await repo.update(
        {
          familiaId: sesion.familiaId,
          usuarioId: sesion.usuarioId,
          revocadoEn: IsNull(),
        },
        { revocadoEn: new Date(), motivoRevocacion: 'cierre' },
      );
    });
  }

  /** Cierra todas las sesiones del usuario: el «salir de todos los dispositivos». */
  async cerrarTodas(usuarioId: string): Promise<void> {
    await this.uow
      .repositorio(SesionAcceso)
      .update(
        { usuarioId, revocadoEn: IsNull() },
        { revocadoEn: new Date(), motivoRevocacion: 'admin' },
      );
  }

  /**
   * Cambio de contraseña. Cierra el resto de sesiones: si la cambió porque
   * sospechaba que se la habían visto, dejar las otras abiertas no serviría de
   * nada.
   */
  async cambiarContrasena(
    usuarioId: string,
    actual: string,
    nueva: string,
  ): Promise<void> {
    if (nueva.length < 10) {
      throw new ReglaViolada(
        'La contraseña nueva debe tener al menos 10 caracteres',
      );
    }

    await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Usuario);
      const usuario = await repo.findOne({ where: { id: usuarioId } });
      if (!usuario) throw new NoAutorizado();

      if (!(await this.contrasenas.comprobar(actual, usuario.hashContrasena))) {
        throw new NoAutorizado('La contraseña actual no es correcta');
      }

      await repo.update(
        { id: usuarioId },
        {
          hashContrasena: await this.contrasenas.cifrar(nueva),
          debeCambiarContrasena: false,
        },
      );

      await gestor
        .getRepository(SesionAcceso)
        .update(
          { usuarioId, revocadoEn: IsNull() },
          { revocadoEn: new Date(), motivoRevocacion: 'cierre' },
        );
    });
    await this.mfaIps.olvidarTodas(usuarioId);
  }

  /**
   * Restablecimiento ya autorizado por un OTP. No se pide la contraseña
   * anterior porque precisamente es el flujo para quien no puede usarla.
   * Como en el cambio ordinario, se invalidan todos los refrescos existentes.
   */
  async restablecerContrasena(usuarioId: string, nueva: string): Promise<void> {
    if (nueva.length < 10) {
      throw new ReglaViolada(
        'La contraseña nueva debe tener al menos 10 caracteres',
      );
    }

    await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Usuario);
      const usuario = await repo.findOne({
        where: { id: usuarioId, eliminadoEn: IsNull() },
      });
      if (!usuario?.puedeIngresar) throw new NoAutorizado();

      await repo.update(
        { id: usuarioId },
        {
          hashContrasena: await this.contrasenas.cifrar(nueva),
          debeCambiarContrasena: false,
        },
      );
      await gestor
        .getRepository(SesionAcceso)
        .update(
          { usuarioId, revocadoEn: IsNull() },
          { revocadoEn: new Date(), motivoRevocacion: 'cierre' },
        );
    });
    await this.mfaIps.olvidarTodas(usuarioId);
  }

  /**
   * Roles, permisos y perfiles en una sola consulta.
   *
   * Se resuelve al iniciar sesión y viaja dentro del token, para no repetirla
   * en cada petición. Los perfiles se traen con `LEFT JOIN` porque un usuario
   * puede tener varios: docente y apoderado a la vez es habitual.
   */
  private async resolverPerfil(usuarioId: string): Promise<PerfilResuelto> {
    const filas: {
      rol: string | null;
      permiso: string | null;
      alumno_id: string | null;
      docente_id: string | null;
      apoderado_id: string | null;
    }[] = await this.bd.consultar(
      `SELECT r.codigo                              AS rol,
              p.recurso || ':' || p.accion          AS permiso,
              al.id                                 AS alumno_id,
              d.id                                  AS docente_id,
              ap.id                                 AS apoderado_id
         FROM usuarios u
         LEFT JOIN usuario_roles ur ON ur.usuario_id = u.id
              AND ur.eliminado_en IS NULL
              AND ur.desde <= CURRENT_DATE
              AND (ur.hasta IS NULL OR ur.hasta >= CURRENT_DATE)
         LEFT JOIN roles r         ON r.id = ur.rol_id
         LEFT JOIN rol_permisos rp ON rp.rol_id = r.id AND rp.eliminado_en IS NULL
         LEFT JOIN permisos p      ON p.id = rp.permiso_id
         LEFT JOIN alumnos al      ON al.usuario_id = u.id AND al.eliminado_en IS NULL
         LEFT JOIN docentes d      ON d.usuario_id = u.id  AND d.eliminado_en IS NULL
         LEFT JOIN apoderados ap   ON ap.usuario_id = u.id AND ap.eliminado_en IS NULL
        WHERE u.id = $1`,
      [usuarioId],
    );

    const roles = new Set<string>();
    const permisos = new Set<string>();
    for (const fila of filas) {
      if (fila.rol) roles.add(fila.rol);
      if (fila.permiso) permisos.add(fila.permiso);
    }

    const primera = filas[0];
    return {
      roles: [...roles],
      permisos: [...permisos],
      alumnoId: primera?.alumno_id ?? null,
      docenteId: primera?.docente_id ?? null,
      apoderadoId: primera?.apoderado_id ?? null,
    };
  }

  /**
   * ¿Hay que pedir el código en este inicio de sesión?
   *
   * Lo decide `politicaDosPasos`: nunca a la cuenta principal de
   * administración, siempre al resto del personal con acceso administrativo
   * y, a alumnos, docentes y apoderados que no la apagaron, solo desde una IP
   * que la cuenta todavía no verificó con un código.
   *
   * Si no se puede consultar qué IP están verificadas, se pide: ante la
   * duda, el código y no la puerta abierta.
   */
  private async pideCodigo(
    usuario: Usuario,
    roles: readonly string[],
    ip: string | null,
  ): Promise<boolean> {
    const politica = politicaDosPasos(usuario.email, roles);
    if (!usaDosPasos(politica, usuario.dosPasosActivo)) return false;
    if (politica === 'obligatoria') return true;
    try {
      return !(await this.mfaIps.estaVerificada(usuario.id, ip));
    } catch (error) {
      this.log.warn(`No se pudo consultar la IP verificada: ${String(error)}`);
      return true;
    }
  }

  /**
   * Abre una sesión nueva tras un inicio de sesión completo y, si entró
   * desde una IP que la cuenta nunca usó, se lo avisa por correo.
   */
  private async abrirSesion(
    usuario: Usuario,
    perfil: PerfilResuelto,
    datos: DatosSesion,
  ): Promise<ResultadoAcceso> {
    const familiaId = uuidv7();
    const resultado = await this.emitirSesion(
      usuario,
      perfil,
      familiaId,
      datos,
    );
    await this.seguridad.avisarSiIpNueva(usuario, familiaId, datos);
    return resultado;
  }

  /** Emite el par de tokens y deja la sesión registrada. */
  private async emitirSesion(
    usuario: Usuario,
    perfil: PerfilResuelto,
    familiaId: string,
    datos: DatosSesion,
  ): Promise<ResultadoAcceso> {
    const sesionId = uuidv7();
    const carga: CargaToken = {
      sub: usuario.id,
      ins: usuario.institucionId,
      roles: perfil.roles,
      permisos: perfil.permisos,
      alu: perfil.alumnoId,
      doc: perfil.docenteId,
      apo: perfil.apoderadoId,
      sid: sesionId,
      fid: familiaId,
      sup: perfil.roles.includes('admin') && usuario.esSuperAdmin === true,
    };

    const tokenAcceso = await this.jwt.signAsync(carga, {
      algorithm: 'HS256',
      issuer: 'kooaly-api',
      audience: 'kooaly-portales',
    });
    const tokenRefresco = this.contrasenas.generarTokenRefresco();

    const dias = this.config.get('REFRESH_EXPIRA_DIAS');
    const expiraRefrescoEn = new Date(Date.now() + dias * 24 * 60 * 60 * 1000);

    const sesion = new SesionAcceso();
    sesion.id = sesionId;
    sesion.usuarioId = usuario.id;
    sesion.familiaId = familiaId;
    sesion.tokenHash = this.contrasenas.huella(tokenRefresco);
    sesion.expiraEn = expiraRefrescoEn;
    sesion.revocadoEn = null;
    sesion.motivoRevocacion = null;
    sesion.ip = datos.ip;
    sesion.agente = datos.agente?.slice(0, 300) ?? null;

    /* `repositorio` ya resuelve las dos situaciones: devuelve el de la
       transacción abierta si la hay y el de la conexión si no. El ternario
       que había aquí repetía a mano esa misma decisión. */
    await this.uow.repositorio(SesionAcceso).save(sesion);
    await this.uow
      .repositorio(Usuario)
      .update({ id: usuario.id }, { ultimoAccesoEn: new Date() });

    return {
      tokenAcceso,
      tokenRefresco,
      expiraRefrescoEn,
      usuario: {
        id: usuario.id,
        email: usuario.email,
        nombres: usuario.nombres,
        apellidos: usuario.apellidos,
        avatarUrl: usuario.avatarUrl,
        roles: perfil.roles,
        debeCambiarContrasena: usuario.debeCambiarContrasena,
        superAdmin:
          perfil.roles.includes('admin') && usuario.esSuperAdmin === true,
      },
    };
  }
}

/**
 * Hash de descarte para igualar el tiempo de respuesta cuando el correo no
 * existe. Es un Argon2id real sobre una cadena que nadie usa.
 */
const HASH_DESCARTE =
  '$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$8Y7VQrKiEZ3nFPr7MHk6gUqKHOLxqGRpBv1XKHQPvHA';
