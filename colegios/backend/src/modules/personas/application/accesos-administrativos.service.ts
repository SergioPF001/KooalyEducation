import { Inject, Injectable } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import {
  DatosInvalidos,
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  CLAVES_MODULOS,
  esModuloAdmin,
  rolDeModulo,
  type ModuloAdmin,
} from '../../../shared/autorizacion/modulos';

/** Una cuenta con algún acceso al panel, tal como la lista la dirección. */
export interface AccesoAdministrativo {
  usuarioId: string;
  nombre: string;
  email: string;
  /** Su papel en el colegio —docente, apoderado…—, o `admin` si no tiene otro. */
  papel: string;
  /** Administración completa: todos los módulos, por su rol y no delegados. */
  completo: boolean;
  /** La cuenta de dirección, la que reparte los accesos. */
  superAdmin: boolean;
  /** Los módulos que administra; con acceso completo, todos. */
  modulos: ModuloAdmin[];
  /** Desde cuándo tiene acceso, en `AAAA-MM-DD`. */
  desde: string;
  activa: boolean;
}

/** Una cuenta a la que se le puede dar acceso. */
export interface CandidatoAdministracion {
  usuarioId: string;
  nombre: string;
  email: string;
  papel: string;
  /** Lo que ya administra, para que el formulario arranque marcado. */
  modulos: ModuloAdmin[];
}

/** Los papeles que se pueden mostrar como «qué es» una cuenta. */
const PAPELES_BASE = ['docente', 'apoderado', 'tesoreria', 'alumno'];

/**
 * Accesos administrativos delegados.
 *
 * La cuenta de dirección —admin y con correo que empieza por «admin»— puede
 * darle a otra cuenta una parte del panel: Aulas y Cursos a la coordinadora,
 * Pagos al de caja. Cada módulo es un rol `admin_<módulo>` en
 * `usuario_roles`, así que el resto del sistema lo trata como cualquier otro
 * rol: se expande en el token al iniciar sesión y los guardas de permisos lo
 * hacen cumplir sin saber que es una delegación.
 *
 * Solo la dirección reparte. Un admin completo con otro correo administra el
 * colegio, pero no decide quién más lo hace: si pudiera, cualquier cuenta
 * con acceso a Cuentas podría acabar dándose el resto.
 */
@Injectable()
export class AccesosAdministrativosService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly publicador: Publicador,
  ) {}

  /** Todas las cuentas con algún acceso al panel. */
  async listar(actor: Actor): Promise<AccesoAdministrativo[]> {
    this.exigirDireccion(actor);
    return this.consultar(null, actor.institucionId);
  }

  /**
   * Las cuentas a las que se les puede dar acceso: docentes y apoderados
   * activos. Ni alumnos —un alumno no administra su colegio— ni quien ya
   * tiene la administración completa, que no tiene nada que recibir.
   */
  async candidatos(actor: Actor): Promise<CandidatoAdministracion[]> {
    this.exigirDireccion(actor);

    const filas = await this.bd.consultar<{
      id: string;
      nombre: string;
      email: string;
      roles: string[];
    }>(
      `SELECT u.id,
              u.nombres || ' ' || u.apellidos AS nombre,
              u.email::text AS email,
              array_agg(DISTINCT r.codigo) AS roles
         FROM usuarios u
         JOIN usuario_roles ur ON ur.usuario_id = u.id
              AND ur.eliminado_en IS NULL
              AND ur.desde <= CURRENT_DATE
              AND (ur.hasta IS NULL OR ur.hasta >= CURRENT_DATE)
         JOIN roles r ON r.id = ur.rol_id
        WHERE u.eliminado_en IS NULL
          AND u.estado = 'activo'
          AND u.institucion_id = $1
        GROUP BY u.id
       HAVING bool_or(r.codigo IN ('docente', 'apoderado'))
          AND NOT bool_or(r.codigo IN ('admin', 'alumno'))
        ORDER BY nombre`,
      [actor.institucionId],
    );

    return filas.map((f) => ({
      usuarioId: f.id,
      nombre: f.nombre,
      email: f.email,
      papel: papelDe(f.roles),
      modulos: modulosDe(f.roles),
    }));
  }

  /**
   * Deja a una cuenta con exactamente estos módulos.
   *
   * Es una sustitución y no una suma: el formulario manda el estado final de
   * las casillas, y así desmarcar una es quitarla. Sin módulos, la cuenta
   * pierde el acceso al panel. Lo que se quita se da de baja con fecha, no se
   * borra: queda quién tuvo qué y hasta cuándo.
   */
  async asignar(
    actor: Actor,
    usuarioId: string,
    modulos: string[],
  ): Promise<AccesoAdministrativo | null> {
    this.exigirDireccion(actor);

    const pedidos = [...new Set(modulos)];
    const invalidos = pedidos.filter((m) => !esModuloAdmin(m));
    if (invalidos.length > 0) {
      throw new DatosInvalidos(
        `Módulos desconocidos: ${invalidos.join(', ')}. Los válidos son: ${CLAVES_MODULOS.join(', ')}`,
      );
    }
    const deseados = new Set((pedidos as ModuloAdmin[]).map(rolDeModulo));

    if (usuarioId === actor.usuarioId) {
      throw new ReglaViolada(
        'La cuenta de dirección ya administra todo: no se asigna módulos a sí misma',
      );
    }

    const destino = await this.bd.uno<{ id: string; roles: string[] | null }>(
      `SELECT u.id,
              array_agg(r.codigo) FILTER (WHERE r.codigo IS NOT NULL) AS roles
         FROM usuarios u
         LEFT JOIN usuario_roles ur ON ur.usuario_id = u.id
              AND ur.eliminado_en IS NULL
              AND ur.desde <= CURRENT_DATE
              AND (ur.hasta IS NULL OR ur.hasta >= CURRENT_DATE)
         LEFT JOIN roles r ON r.id = ur.rol_id
        WHERE u.id = $1 AND u.eliminado_en IS NULL AND u.institucion_id = $2
        GROUP BY u.id`,
      [usuarioId, actor.institucionId],
    );
    if (!destino) throw new NoEncontrado('la cuenta', usuarioId);

    const roles = destino.roles ?? [];
    if (roles.includes('admin')) {
      throw new ReglaViolada(
        'Esa cuenta ya tiene la administración completa: no hay módulos que darle',
      );
    }
    if (roles.includes('alumno')) {
      throw new ReglaViolada(
        'Una cuenta de alumno no puede recibir acceso administrativo',
      );
    }

    await this.uow.ejecutar(async (gestor) => {
      const vigentes: { id: string; codigo: string }[] = await gestor.query(
        `SELECT ur.id, r.codigo
           FROM usuario_roles ur
           JOIN roles r ON r.id = ur.rol_id
          WHERE ur.usuario_id = $1
            AND ur.eliminado_en IS NULL
            AND (ur.hasta IS NULL OR ur.hasta >= CURRENT_DATE)
            AND r.codigo LIKE 'admin\\_%'`,
        [usuarioId],
      );

      const sobran = vigentes.filter((v) => !deseados.has(v.codigo));
      if (sobran.length > 0) {
        await gestor.query(
          `UPDATE usuario_roles
              SET eliminado_en = now(), actualizado_en = now()
            WHERE id = ANY($1::uuid[])`,
          [sobran.map((v) => v.id)],
        );
      }

      const tiene = new Set(vigentes.map((v) => v.codigo));
      for (const codigo of deseados) {
        if (tiene.has(codigo)) continue;
        const insertadas: unknown[] = await gestor.query(
          `INSERT INTO usuario_roles (id, usuario_id, rol_id, desde, creado_por)
           SELECT $1, $2, r.id, CURRENT_DATE, $3
             FROM roles r
            WHERE r.codigo = $4 AND r.eliminado_en IS NULL
           RETURNING id`,
          [uuidv7(), usuarioId, actor.usuarioId, codigo],
        );
        /* El rol de cada módulo lo crea una migración; sin ella, el INSERT no
           encuentra nada y la casilla se guardaría sin efecto. Mejor decirlo. */
        if (insertadas.length === 0) {
          throw new ReglaViolada(
            `Falta el rol ${codigo} en la base: corré las migraciones`,
          );
        }
      }

      await this.publicador.publicar(
        evento(
          EVENTOS.AccesosAdministrativosActualizados,
          'usuario',
          usuarioId,
          { usuarioId, modulos: [...deseados] },
          actor.usuarioId,
        ),
      );
    });

    const [actualizado] = await this.consultar(usuarioId, actor.institucionId);
    return actualizado ?? null;
  }

  /**
   * Frena que alguien que no es la dirección toque una cuenta con acceso al
   * panel: editarla, suspenderla o cambiarle la contraseña.
   *
   * Sin esto, delegar Cuentas sería delegarlo todo: quien lo recibe podría
   * cambiarle el correo y la contraseña a la cuenta de dirección y entrar
   * como ella.
   */
  async exigirPuedeTocar(actor: Actor, usuarioId: string): Promise<void> {
    if (actor.superAdmin) return;

    const conAcceso = await this.bd.uno<{ id: string }>(
      `SELECT ur.id
         FROM usuario_roles ur
         JOIN roles r ON r.id = ur.rol_id
        WHERE ur.usuario_id = $1
          AND ur.eliminado_en IS NULL
          AND (ur.hasta IS NULL OR ur.hasta >= CURRENT_DATE)
          AND (r.codigo = 'admin' OR r.codigo LIKE 'admin\\_%')
        LIMIT 1`,
      [usuarioId],
    );
    if (conAcceso) {
      throw new SinPermiso(
        'Solo la cuenta de dirección puede modificar una cuenta con acceso administrativo',
      );
    }
  }

  private exigirDireccion(actor: Actor): void {
    if (!actor.superAdmin) {
      throw new SinPermiso(
        'Solo la cuenta de dirección reparte los accesos administrativos',
      );
    }
  }

  /** Las cuentas con acceso al panel; con `usuarioId`, solo esa. */
  private async consultar(
    usuarioId: string | null,
    institucionId: string,
  ): Promise<AccesoAdministrativo[]> {
    const filas = await this.bd.consultar<{
      id: string;
      nombre: string;
      email: string;
      estado: string;
      es_super_admin: boolean;
      roles: string[];
      desde: string;
    }>(
      `SELECT u.id,
              u.nombres || ' ' || u.apellidos AS nombre,
              u.email::text AS email,
              u.estado,
              u.es_super_admin,
              array_agg(DISTINCT r.codigo) AS roles,
              to_char(
                MIN(ur.desde) FILTER (
                  WHERE r.codigo = 'admin' OR r.codigo LIKE 'admin\\_%'),
                'YYYY-MM-DD') AS desde
         FROM usuarios u
         JOIN usuario_roles ur ON ur.usuario_id = u.id
              AND ur.eliminado_en IS NULL
              AND ur.desde <= CURRENT_DATE
              AND (ur.hasta IS NULL OR ur.hasta >= CURRENT_DATE)
         JOIN roles r ON r.id = ur.rol_id
        WHERE u.eliminado_en IS NULL
          AND ($1::uuid IS NULL OR u.id = $1::uuid)
          AND u.institucion_id = $2
        GROUP BY u.id
       HAVING bool_or(r.codigo = 'admin' OR r.codigo LIKE 'admin\\_%')`,
      [usuarioId, institucionId],
    );

    return filas
      .map((f) => {
        const completo = f.roles.includes('admin');
        return {
          usuarioId: f.id,
          nombre: f.nombre,
          email: f.email,
          papel: papelDe(f.roles),
          completo,
          superAdmin: completo && f.es_super_admin,
          modulos: completo ? [...CLAVES_MODULOS] : modulosDe(f.roles),
          desde: f.desde,
          activa: f.estado === 'activo',
        };
      })
      .sort(
        (a, b) =>
          Number(b.superAdmin) - Number(a.superAdmin) ||
          Number(b.completo) - Number(a.completo) ||
          a.nombre.localeCompare(b.nombre, 'es'),
      );
  }
}

/** Qué es la cuenta en el colegio, dejando de lado los accesos al panel. */
function papelDe(roles: readonly string[]): string {
  return PAPELES_BASE.find((p) => roles.includes(p)) ?? 'admin';
}

/** Los módulos delegados que asoman en sus roles. */
function modulosDe(roles: readonly string[]): ModuloAdmin[] {
  return CLAVES_MODULOS.filter((m) => roles.includes(rolDeModulo(m)));
}
