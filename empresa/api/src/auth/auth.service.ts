import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { Bd } from '../bd/bd.service';
import { CONFIG, type Config } from '../config';
import { CorreoService } from '../correo/correo.service';
import { huella, nuevoToken, type Rol, type Usuario } from './sesion';

interface FilaUsuario extends Usuario {
  hash_contrasena: string;
  activo: boolean;
}

/** Contra esta huella se compara cuando el correo no existe: así tarda lo mismo. */
let huellaFicticia: Promise<string> | null = null;
const ficticia = () => (huellaFicticia ??= hash('contrasena-que-nadie-usa-123'));

const MINUTOS_RESTABLECER = 30;

@Injectable()
export class AuthService {
  constructor(
    private readonly bd: Bd,
    private readonly correo: CorreoService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  get diasSesion() {
    return this.config.SESION_DIAS;
  }

  async crearUsuario(datos: {
    nombre: string;
    email: string;
    telefono?: string | null;
    contrasena: string;
    rol: Rol;
  }): Promise<Usuario> {
    const existe = await this.bd.uno(`SELECT 1 FROM usuarios WHERE email = $1`, [datos.email]);
    if (existe) throw new ConflictException('Ya existe una cuenta con ese correo');
    const fila = await this.bd.uno<Usuario>(
      `INSERT INTO usuarios (email, nombre, telefono, hash_contrasena, rol)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, nombre, telefono, rol`,
      [datos.email, datos.nombre, datos.telefono ?? null, await hash(datos.contrasena), datos.rol],
    );
    return fila!;
  }

  async registrar(datos: { nombre: string; email: string; telefono?: string; contrasena: string }) {
    const usuario = await this.crearUsuario({ ...datos, rol: 'cliente' });
    void this.correo.enviar('bienvenida', usuario.email, {
      asunto: 'Bienvenido a Kooaly',
      titulo: `Hola, ${usuario.nombre.split(' ')[0]}`,
      parrafos: [
        'Tu cuenta en Kooaly ya está creada.',
        'El siguiente paso es completar la solicitud de tu institución: con esos datos un asesor se pondrá en contacto contigo para resolver tus dudas y acordar los detalles del servicio.',
      ],
      boton: { texto: 'Completar mi solicitud', url: `${this.config.URL_WEB}/` },
    });
    return usuario;
  }

  async ingresar(email: string, contrasena: string): Promise<Usuario> {
    const fila = await this.bd.uno<FilaUsuario>(
      `SELECT id, email, nombre, telefono, rol, hash_contrasena, activo FROM usuarios WHERE email = $1`,
      [email],
    );
    const valida = await verify(fila?.hash_contrasena ?? (await ficticia()), contrasena).catch(() => false);
    if (!fila || !valida) throw new UnauthorizedException('Correo o contraseña incorrectos');
    if (!fila.activo) throw new UnauthorizedException('Esta cuenta está desactivada');
    await this.bd.ejecutar(`UPDATE usuarios SET ultimo_acceso = now() WHERE id = $1`, [fila.id]);
    return { id: fila.id, email: fila.email, nombre: fila.nombre, telefono: fila.telefono, rol: fila.rol };
  }

  async abrirSesion(usuarioId: string, ip?: string, agente?: string): Promise<string> {
    const token = nuevoToken();
    await this.bd.ejecutar(
      `INSERT INTO sesiones (usuario_id, token_hash, expira_en, ip, agente)
       VALUES ($1, $2, now() + make_interval(days => $3), $4, $5)`,
      [usuarioId, huella(token), this.config.SESION_DIAS, ip ?? null, agente?.slice(0, 300) ?? null],
    );
    return token;
  }

  /**
   * La sesión de un token, o nada. La caducidad se desliza: cada uso la
   * renueva (como mucho una escritura cada cinco minutos).
   */
  async sesionDe(token: string): Promise<{ usuario: Usuario; sesionId: string } | null> {
    if (token.length > 100) return null;
    const fila = await this.bd.uno<Usuario & { sesion_id: string; refrescar: boolean }>(
      `SELECT u.id, u.email, u.nombre, u.telefono, u.rol, s.id AS sesion_id,
              s.ultimo_uso < now() - interval '5 minutes' AS refrescar
         FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
        WHERE s.token_hash = $1 AND s.expira_en > now() AND u.activo`,
      [huella(token)],
    );
    if (!fila) return null;
    if (fila.refrescar) {
      await this.bd.ejecutar(
        `UPDATE sesiones SET ultimo_uso = now(), expira_en = now() + make_interval(days => $2) WHERE id = $1`,
        [fila.sesion_id, this.config.SESION_DIAS],
      );
    }
    const { sesion_id, refrescar: _r, ...usuario } = fila;
    return { usuario, sesionId: sesion_id };
  }

  async cerrarSesion(sesionId: string) {
    await this.bd.ejecutar(`DELETE FROM sesiones WHERE id = $1`, [sesionId]);
  }

  /** Siempre responde igual, exista o no la cuenta: no revela quién está registrado. */
  async olvide(email: string): Promise<void> {
    const usuario = await this.bd.uno<{ id: string; nombre: string }>(
      `SELECT id, nombre FROM usuarios WHERE email = $1 AND activo`,
      [email],
    );
    if (!usuario) return;
    const reciente = await this.bd.uno(
      `SELECT 1 FROM restablecimientos WHERE usuario_id = $1 AND creado_en > now() - interval '1 minute'`,
      [usuario.id],
    );
    if (reciente) return;
    const token = nuevoToken();
    await this.bd.ejecutar(
      `INSERT INTO restablecimientos (usuario_id, token_hash, expira_en)
       VALUES ($1, $2, now() + make_interval(mins => $3))`,
      [usuario.id, huella(token), MINUTOS_RESTABLECER],
    );
    await this.correo.enviar('restablecer', email, {
      asunto: 'Restablece tu contraseña de Kooaly',
      titulo: 'Restablece tu contraseña',
      parrafos: [
        `Hola, ${usuario.nombre.split(' ')[0]}. Recibimos un pedido para cambiar la contraseña de tu cuenta.`,
        `El enlace vence en ${MINUTOS_RESTABLECER} minutos. Si no lo pediste tú, ignora este correo: tu contraseña sigue igual.`,
      ],
      boton: {
        texto: 'Elegir una contraseña nueva',
        url: `${this.config.URL_WEB}/restablecer?token=${token}`,
      },
    });
  }

  async restablecer(token: string, contrasena: string): Promise<void> {
    await this.bd.transaccion(async (tx) => {
      const pedido = await tx.uno<{ id: string; usuario_id: string }>(
        `SELECT id, usuario_id FROM restablecimientos
          WHERE token_hash = $1 AND usado_en IS NULL AND expira_en > now() FOR UPDATE`,
        [huella(token)],
      );
      if (!pedido) throw new BadRequestException('El enlace venció o ya se usó. Pide uno nuevo.');
      await tx.ejecutar(`UPDATE restablecimientos SET usado_en = now() WHERE id = $1`, [pedido.id]);
      await tx.ejecutar(`UPDATE usuarios SET hash_contrasena = $2 WHERE id = $1`, [
        pedido.usuario_id,
        await hash(contrasena),
      ]);
      // Quien tuviera la contraseña anterior pierde sus sesiones abiertas.
      await tx.ejecutar(`DELETE FROM sesiones WHERE usuario_id = $1`, [pedido.usuario_id]);
    });
  }

  async actualizarPerfil(id: string, nombre: string, telefono?: string): Promise<Usuario> {
    const fila = await this.bd.uno<Usuario>(
      `UPDATE usuarios SET nombre = $2, telefono = $3 WHERE id = $1
       RETURNING id, email, nombre, telefono, rol`,
      [id, nombre, telefono || null],
    );
    return fila!;
  }

  async cambiarContrasena(id: string, sesionId: string, actual: string, nueva: string) {
    const fila = await this.bd.uno<{ hash_contrasena: string }>(
      `SELECT hash_contrasena FROM usuarios WHERE id = $1`,
      [id],
    );
    if (!fila || !(await verify(fila.hash_contrasena, actual).catch(() => false))) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }
    await this.bd.ejecutar(`UPDATE usuarios SET hash_contrasena = $2 WHERE id = $1`, [id, await hash(nueva)]);
    // Las demás sesiones se cierran; la de este navegador sigue.
    await this.bd.ejecutar(`DELETE FROM sesiones WHERE usuario_id = $1 AND id <> $2`, [id, sesionId]);
  }
}
