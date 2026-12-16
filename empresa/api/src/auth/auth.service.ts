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
import { comoSistema } from '../bd/contexto';
import { BloqueoIngreso } from './bloqueo';
import { exigirContrasenaFuerte } from './contrasena';
import { verificarAccesoGoogle, type IdentidadGoogle } from './google';
import { huella, nuevoToken, type Rol, type Usuario } from './sesion';

interface FilaUsuario extends Usuario {
  hash_contrasena: string;
  activo: boolean;
}

/** Contra esta huella se compara cuando el correo no existe: así tarda lo mismo. */
let huellaFicticia: Promise<string> | null = null;
const ficticia = () => (huellaFicticia ??= hash('contrasena-que-nadie-usa-123'));

const MINUTOS_RESTABLECER = 30;
/** Aunque se use a diario, una sesión no dura más que esto: hay que volver a ingresar. */
const DIAS_SESION_TOTAL = 30;

/**
 * Cuentas y sesiones.
 *
 * Lo que ocurre antes de saber quién es la persona —registrarse, ingresar,
 * recuperar la contraseña, reconocer una sesión— corre como «sistema»: todavía
 * no hay un usuario cuyas filas aislar. Todo lo demás va con su identidad.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly bd: Bd,
    private readonly correo: CorreoService,
    private readonly bloqueo: BloqueoIngreso,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  /** El ID de cliente de Google, si el ingreso con Google está habilitado. */
  get googleClienteId(): string | null {
    return this.config.GOOGLE_CLIENT_ID?.trim() || null;
  }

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
    exigirContrasenaFuerte(datos.contrasena, datos.email);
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
    const usuario = await comoSistema(() => this.crearUsuario({ ...datos, rol: 'cliente' }));
    this.bienvenida(usuario);
    return usuario;
  }

  private bienvenida(usuario: Usuario) {
    void this.correo.enviar('bienvenida', usuario.email, {
      asunto: 'Bienvenido a Kooaly',
      titulo: `Hola, ${usuario.nombre.split(' ')[0]}`,
      parrafos: [
        'Tu cuenta en Kooaly ya está creada.',
        'El siguiente paso es completar la solicitud de tu institución: con esos datos un asesor se pondrá en contacto contigo para resolver tus dudas y acordar los detalles del servicio.',
      ],
      boton: { texto: 'Completar mi solicitud', url: `${this.config.URL_WEB}/` },
    });
  }

  /**
   * Ingreso (o registro) con una cuenta de Google ya verificada.
   *
   * Se busca primero por el `sub` de Google; si no, por el correo —que Google
   * verificó— y se vincula. Si no hay cuenta, se crea una de cliente con una
   * contraseña aleatoria que nadie conoce: podrá definir una con «¿Olvidaste
   * tu contraseña?».
   */
  async ingresarConGoogle(token: string): Promise<{ usuario: Usuario; nuevo: boolean }> {
    const clienteId = this.googleClienteId;
    if (!clienteId) throw new BadRequestException('El ingreso con Google no está habilitado');
    const google = await verificarAccesoGoogle(token, clienteId);
    return comoSistema(() => this.entrarConGoogle(google));
  }

  private async entrarConGoogle(google: IdentidadGoogle): Promise<{ usuario: Usuario; nuevo: boolean }> {
    const fila = await this.bd.uno<Usuario & { activo: boolean; google_sub: string | null }>(
      `SELECT id, email, nombre, telefono, rol, activo, google_sub FROM usuarios
        WHERE google_sub = $1 OR email = $2
        ORDER BY (google_sub = $1) DESC NULLS LAST LIMIT 1`,
      [google.sub, google.email],
    );
    if (fila) {
      if (!fila.activo) throw new UnauthorizedException('Esta cuenta está desactivada');
      if (fila.google_sub && fila.google_sub !== google.sub) {
        throw new ConflictException('Ese correo ya está vinculado a otra cuenta de Google');
      }
      /* Al registrarse con contraseña el correo no se comprueba: alguien pudo
         abrir esta cuenta con un correo ajeno y esperar. Google sí prueba de
         quién es, así que la contraseña y las sesiones anteriores se anulan. */
      if (!fila.google_sub) {
        await this.bd.ejecutar(`UPDATE usuarios SET hash_contrasena = $2 WHERE id = $1`, [
          fila.id,
          await hash(nuevoToken()),
        ]);
        await this.bd.ejecutar(`DELETE FROM sesiones WHERE usuario_id = $1`, [fila.id]);
      }
      await this.bd.ejecutar(`UPDATE usuarios SET google_sub = $2, ultimo_acceso = now() WHERE id = $1`, [
        fila.id,
        google.sub,
      ]);
      const { activo: _a, google_sub: _g, ...usuario } = fila;
      return { usuario, nuevo: false };
    }

    const nombre = google.nombre && google.nombre.length >= 3 ? google.nombre : google.email.split('@')[0];
    const usuario = await this.crearUsuario({
      nombre,
      email: google.email,
      contrasena: nuevoToken(),
      rol: 'cliente',
    });
    await this.bd.ejecutar(`UPDATE usuarios SET google_sub = $2, ultimo_acceso = now() WHERE id = $1`, [
      usuario.id,
      google.sub,
    ]);
    this.bienvenida(usuario);
    return { usuario, nuevo: true };
  }

  async ingresar(email: string, contrasena: string, ip?: string): Promise<Usuario> {
    this.bloqueo.exigirLibre(ip, email);
    const fila = await this.bd.comoSistema((s) =>
      s.uno<FilaUsuario>(
        `SELECT id, email, nombre, telefono, rol, hash_contrasena, activo FROM usuarios WHERE email = $1`,
        [email],
      ),
    );
    const valida = await verify(fila?.hash_contrasena ?? (await ficticia()), contrasena).catch(() => false);
    if (!fila || !valida) {
      this.bloqueo.registrarFallo(ip, email);
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }
    this.bloqueo.limpiar(ip, email);
    if (!fila.activo) throw new UnauthorizedException('Esta cuenta está desactivada');
    await this.bd.comoSistema((s) =>
      s.ejecutar(`UPDATE usuarios SET ultimo_acceso = now() WHERE id = $1`, [fila.id]),
    );
    return { id: fila.id, email: fila.email, nombre: fila.nombre, telefono: fila.telefono, rol: fila.rol };
  }

  async abrirSesion(usuarioId: string, ip?: string, agente?: string): Promise<string> {
    const token = nuevoToken();
    await this.bd.comoSistema((s) =>
      s.ejecutar(
        `INSERT INTO sesiones (usuario_id, token_hash, expira_en, ip, agente)
         VALUES ($1, $2, now() + make_interval(days => $3), $4, $5)`,
        [usuarioId, huella(token), this.config.SESION_DIAS, ip ?? null, agente?.slice(0, 300) ?? null],
      ),
    );
    return token;
  }

  /**
   * La sesión de un token, o nada. La caducidad se desliza: cada uso la
   * renueva (como mucho una escritura cada cinco minutos).
   */
  async sesionDe(token: string): Promise<{ usuario: Usuario; sesionId: string } | null> {
    if (token.length > 100) return null;
    return this.bd.comoSistema(async (bd) => {
      const fila = await bd.uno<Usuario & { sesion_id: string; refrescar: boolean }>(
        `SELECT u.id, u.email, u.nombre, u.telefono, u.rol, s.id AS sesion_id,
                s.ultimo_uso < now() - interval '5 minutes' AS refrescar
           FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
          WHERE s.token_hash = $1 AND s.expira_en > now() AND u.activo
            AND s.creado_en > now() - make_interval(days => $2)`,
        [huella(token), DIAS_SESION_TOTAL],
      );
      if (!fila) return null;
      if (fila.refrescar) {
        await bd.ejecutar(
          `UPDATE sesiones SET ultimo_uso = now(), expira_en = now() + make_interval(days => $2) WHERE id = $1`,
          [fila.sesion_id, this.config.SESION_DIAS],
        );
      }
      const { sesion_id, refrescar: _r, ...usuario } = fila;
      return { usuario, sesionId: sesion_id };
    });
  }

  /** Los datos de la cuenta para «Mi cuenta». */
  async cuenta(id: string) {
    return this.bd.uno(
      `SELECT id, email, nombre, telefono, rol, creado_en, ultimo_acceso, google_sub IS NOT NULL AS google
         FROM usuarios WHERE id = $1`,
      [id],
    );
  }

  /** Las sesiones abiertas de la cuenta, la actual primero. */
  sesiones(usuarioId: string, actual: string) {
    return this.bd.consultar(
      `SELECT id, ip, agente, creado_en, ultimo_uso, expira_en, id = $2 AS actual
         FROM sesiones WHERE usuario_id = $1 AND expira_en > now()
        ORDER BY (id = $2) DESC, ultimo_uso DESC`,
      [usuarioId, actual],
    );
  }

  async cerrarSesionPropia(usuarioId: string, sesionId: string) {
    const n = await this.bd.ejecutar(`DELETE FROM sesiones WHERE id = $1 AND usuario_id = $2`, [
      sesionId,
      usuarioId,
    ]);
    if (!n) throw new BadRequestException('Esa sesión ya no está abierta');
  }

  async cerrarOtrasSesiones(usuarioId: string, actual: string) {
    return this.bd.ejecutar(`DELETE FROM sesiones WHERE usuario_id = $1 AND id <> $2`, [usuarioId, actual]);
  }

  async cerrarSesion(sesionId: string) {
    await this.bd.comoSistema((s) => s.ejecutar(`DELETE FROM sesiones WHERE id = $1`, [sesionId]));
  }

  /** Siempre responde igual, exista o no la cuenta: no revela quién está registrado. */
  olvide(email: string): Promise<void> {
    return comoSistema(() => this.mandarEnlace(email));
  }

  private async mandarEnlace(email: string): Promise<void> {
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
    // Sin esperar al envío: lo que tarda delataría que la cuenta existe.
    void this.correo.enviar('restablecer', email, {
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

  restablecer(token: string, contrasena: string): Promise<void> {
    return comoSistema(() => this.aplicarRestablecimiento(token, contrasena));
  }

  private async aplicarRestablecimiento(token: string, contrasena: string): Promise<void> {
    await this.bd.transaccion(async (tx) => {
      const pedido = await tx.uno<{ id: string; usuario_id: string; email: string }>(
        `SELECT r.id, r.usuario_id, u.email FROM restablecimientos r JOIN usuarios u ON u.id = r.usuario_id
          WHERE r.token_hash = $1 AND r.usado_en IS NULL AND r.expira_en > now() AND u.activo FOR UPDATE OF r`,
        [huella(token)],
      );
      if (!pedido) throw new BadRequestException('El enlace venció o ya se usó. Pide uno nuevo.');
      exigirContrasenaFuerte(contrasena, pedido.email);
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
    const fila = await this.bd.uno<{ hash_contrasena: string; email: string }>(
      `SELECT hash_contrasena, email FROM usuarios WHERE id = $1`,
      [id],
    );
    if (!fila || !(await verify(fila.hash_contrasena, actual).catch(() => false))) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }
    exigirContrasenaFuerte(nueva, fila.email);
    await this.bd.ejecutar(`UPDATE usuarios SET hash_contrasena = $2 WHERE id = $1`, [id, await hash(nueva)]);
    // Las demás sesiones se cierran; la de este navegador sigue.
    await this.bd.ejecutar(`DELETE FROM sesiones WHERE usuario_id = $1 AND id <> $2`, [id, sesionId]);
  }
}
