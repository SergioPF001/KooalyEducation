import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { In, IsNull, Not, type EntityManager } from 'typeorm';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { CacheService } from '../../../shared/cache/cache.service';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  Conflicto,
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  descifrarDato,
  huellaDocumento,
} from '../../../shared/seguridad/cifrado-datos';
import { ServicioContrasenas } from '../../iam/application/servicio-contrasenas';
import { MfaIpConfiableService } from '../../iam/application/mfa-ip-confiable.service';
import {
  Usuario,
  type TipoDocumento,
} from '../../iam/infrastructure/entities/usuario.entity';
import {
  Alumno,
  Apoderado,
  Docente,
  type CondicionDocente,
} from '../infrastructure/entities/personas.entity';

/** Los cuatro papeles que puede tener una cuenta del colegio. */
export const PAPELES = ['alumno', 'docente', 'apoderado', 'admin'] as const;
export type Papel = (typeof PAPELES)[number];

export interface DatosDeCuenta {
  nombres: string;
  apellidos: string;
  email: string;
  papel: Papel;
  /** Si no llega, se genera una provisional y se obliga a cambiarla. */
  contrasena?: string;
  docTipo?: TipoDocumento;
  docNumero?: string;
  telefono?: string;
  /** Solo para docentes. */
  especialidad?: string;
}

export interface CuentaCreada {
  usuarioId: string;
  email: string;
  papel: Papel;
  /** El código del perfil —`A2026-0001`, `D-0007`—; nulo para administración. */
  codigo: string | null;
  /** Solo cuando la generó el sistema: es la única vez que se puede leer. */
  contrasenaProvisional: string | null;
}

export interface CuentasEliminadas {
  usuarioIds: string[];
}

/**
 * Lo que administración puede cambiar de una cuenta ya creada.
 *
 * El papel no está: cambiarlo sería mover el perfil —y con él la matrícula, las
 * asignaciones o los vínculos— de una tabla a otra, y lo que en realidad se
 * quiere en ese caso es otra cuenta. Omitir un campo es «déjalo como está»,
 * que no es lo mismo que mandarlo vacío.
 */
export interface CambiosDeCuenta {
  nombres?: string;
  apellidos?: string;
  email?: string;
  docTipo?: TipoDocumento | null;
  docNumero?: string | null;
  telefono?: string | null;
  /** Docente. */
  especialidad?: string | null;
  condicion?: CondicionDocente | null;
  /** Apoderado; también la del alumno y la del docente. */
  ocupacion?: string | null;
  direccion?: string | null;
  distrito?: string | null;
  /** Alumno y docente. */
  fechaNacimiento?: string | null;
  sexo?: 'M' | 'F' | null;
}

/**
 * Una cuenta con lo que el colegio tiene registrado de ella.
 *
 * Los datos del perfil van en su propia rama y no sueltos en la raíz: sirve
 * para que la pantalla de edición sepa qué campos pedir sin adivinarlo por el
 * papel, y para que un docente no acabe con un campo de apoderado a medias.
 */
export interface DetalleCuenta {
  usuarioId: string;
  papel: Papel;
  /** La fila de `alumnos`, `docentes` o `apoderados`; nula en administración. */
  perfilId: string | null;
  codigo: string | null;
  nombres: string;
  apellidos: string;
  email: string;
  /** Ruta privada, resuelta por el portal con una descarga autenticada. */
  avatarUrl: string | null;
  docTipo: TipoDocumento | null;
  docNumero: string | null;
  telefono: string | null;
  activa: boolean;
  debeCambiarContrasena: boolean;
  creadoEn: string;
  ultimoAccesoEn: string | null;
  alumno?: {
    fechaNacimiento: string | null;
    sexo: 'M' | 'F' | null;
    /** La que la persona escribió en su perfil; nula si no puso ninguna. */
    direccion: string | null;
    /** Nulos si no tiene matrícula activa este año. */
    matriculaId: string | null;
    aulaId: string | null;
    aula: string | null;
    apoderados: {
      /** La fila de `apoderados`: con ella se desvincula. */
      apoderadoId: string;
      /** Su cuenta, para abrirla desde la del alumno. */
      usuarioId: string;
      nombre: string;
      parentesco: string;
      esPrincipal: boolean;
    }[];
  };
  docente?: {
    especialidad: string | null;
    condicion: CondicionDocente | null;
    ingresoEn: string | null;
    /* Los dos los puede cargar el propio docente desde su perfil: son los
       mismos campos, así que lo que cambie uno lo ve el otro. */
    fechaNacimiento: string | null;
    direccion: string | null;
    /** Cuántas asignaciones lleva; con alguna, la cuenta ya dicta. */
    clases: number;
  };
  apoderado?: {
    ocupacion: string | null;
    direccion: string | null;
    distrito: string | null;
    pupilos: {
      alumnoId: string;
      nombre: string;
      parentesco: string;
      esPrincipal: boolean;
    }[];
  };
}

/**
 * Alta de cuentas del colegio.
 *
 * Una cuenta no es solo una fila en `usuarios`: es el usuario, su rol y el
 * perfil que le corresponde —alumno, docente o apoderado—, y las tres cosas
 * tienen que aparecer juntas o no aparecer. Un usuario con rol de alumno y sin
 * fila en `alumnos` pasa el inicio de sesión y después se cae en cada pantalla
 * que busca su matrícula; por eso todo esto va en una transacción.
 *
 * Administración es el único camino de alta: no hay registro público. Es lo
 * que se espera de un colegio, donde las personas existen antes que sus
 * cuentas.
 */
@Injectable()
export class CuentasService {
  private readonly log = new Logger('Cuentas');

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly contrasenas: ServicioContrasenas,
    private readonly cache: CacheService,
    private readonly publicador: Publicador,
    private readonly mfaIps: MfaIpConfiableService,
  ) {}

  async crear(datos: DatosDeCuenta, actor: Actor): Promise<CuentaCreada> {
    const email = datos.email.trim().toLowerCase();
    const docNumero = normalizarDocumento(datos.docNumero);
    const docTipo = datos.docTipo ?? null;

    if (docNumero && !docTipo) {
      throw new ReglaViolada(
        'Elegí el tipo de documento antes de registrar su número',
      );
    }

    const repetido = await this.uow.repositorio(Usuario).findOne({
      where: {
        institucionId: actor.institucionId,
        email,
        eliminadoEn: IsNull(),
      },
    });

    if (repetido) {
      throw new Conflicto('Ya existe una cuenta activa con ese correo', {
        campo: 'email',
      });
    }

    /* El documento identifica a la persona, no su papel: alguien no puede
       aparecer como alumno nuevo si ya existe con el mismo DNI como docente
       o apoderado. El teléfono queda fuera porque una familia puede compartir
       uno legítimamente. La consulta mejora el mensaje; el índice único de
       PostgreSQL sigue siendo la garantía frente a dos altas simultáneas. */
    if (docTipo && docNumero) {
      const documentoRepetido = await this.uow.repositorio(Usuario).findOne({
        where: {
          institucionId: actor.institucionId,
          docTipo,
          docNumeroHuella: huellaDocumento(docTipo, docNumero),
          eliminadoEn: IsNull(),
        },
      });
      if (documentoRepetido) {
        throw new Conflicto(
          'El tipo y número de documento ya pertenecen a una cuenta activa',
          { campo: 'docNumero' },
        );
      }
    }

    /* Sin contraseña se genera una y se marca el cambio obligatorio: quien la
       recibe la usa una vez y pone la suya, y así la provisional no queda
       circulando por el colegio. */
    const generada = datos.contrasena ? null : this.nuevaContrasena();
    const enClaro = datos.contrasena ?? (generada as string);

    return this.uow.ejecutar(async (gestor) => {
      const usuario = gestor.getRepository(Usuario).create({
        institucionId: actor.institucionId,
        email,
        hashContrasena: await this.contrasenas.cifrar(enClaro),
        nombres: datos.nombres.trim(),
        apellidos: datos.apellidos.trim(),
        docTipo,
        docNumero,
        docNumeroHuella: huellaDocumento(docTipo, docNumero),
        telefono: datos.telefono ?? null,
        avatarUrl: null,
        estado: 'activo',
        debeCambiarContrasena: generada !== null,
      });
      await gestor.getRepository(Usuario).save(usuario);

      await this.darRol(gestor, usuario.id, datos.papel);
      const codigo = await this.crearPerfil(gestor, usuario.id, datos);
      await this.publicador.publicar(
        evento(EVENTOS.CuentaCreada, 'usuario', usuario.id, {
          usuarioId: usuario.id,
        }),
      );

      this.log.log(`Cuenta ${datos.papel} para ${email}`);

      return {
        usuarioId: usuario.id,
        email,
        papel: datos.papel,
        codigo,
        contrasenaProvisional: generada,
      };
    });
  }

  /**
   * Una cuenta con todo lo que el colegio tiene registrado de ella.
   *
   * Es lo que abre la pantalla de edición. Va en varias consultas porque el
   * perfil depende del papel y el vínculo es de uno a muchos: unirlo todo en
   * una sola multiplicaría las filas del usuario por las de sus pupilos para
   * después deshacer el producto aquí.
   */
  async detalle(usuarioId: string): Promise<DetalleCuenta> {
    const base = await this.bd.uno<{
      id: string;
      nombres: string;
      apellidos: string;
      email: string;
      avatar_url: string | null;
      doc_tipo: TipoDocumento | null;
      doc_numero: string | null;
      telefono: string | null;
      estado: string;
      debe_cambiar_contrasena: boolean;
      creado_en: Date;
      ultimo_acceso_en: Date | null;
      papel: Papel | null;
    }>(
      /* El papel sale del rol vigente y no de que exista el perfil: una cuenta
         puede tener perfil de docente de años pasados y ya no ejercer. */
      `SELECT u.id, u.nombres, u.apellidos, u.email::text AS email, u.avatar_url,
              u.doc_tipo, u.doc_numero, u.telefono, u.estado,
              u.debe_cambiar_contrasena, u.creado_en, u.ultimo_acceso_en,
              (SELECT r.codigo FROM usuario_roles ur
                 JOIN roles r ON r.id = ur.rol_id
                WHERE ur.usuario_id = u.id
                  AND ur.eliminado_en IS NULL
                  /* Un acceso delegado del panel no es un papel: el docente
                     que coordina las aulas sigue siendo docente. */
                  AND r.codigo NOT LIKE 'admin\\_%'
                  AND ur.desde <= CURRENT_DATE
                  AND (ur.hasta IS NULL OR ur.hasta >= CURRENT_DATE)
                ORDER BY ur.desde DESC
                LIMIT 1) AS papel
         FROM usuarios u
        WHERE u.id = $1 AND u.eliminado_en IS NULL`,
      [usuarioId],
    );

    if (!base) throw new NoEncontrado('la cuenta', usuarioId);

    const cuenta: DetalleCuenta = {
      usuarioId: base.id,
      /* Sin rol vigente se trata como administración: es el papel sin perfil,
         y así la pantalla enseña los datos personales en vez de romperse. */
      papel: base.papel ?? 'admin',
      perfilId: null,
      codigo: null,
      nombres: base.nombres,
      apellidos: base.apellidos,
      email: base.email,
      avatarUrl: base.avatar_url,
      docTipo: base.doc_tipo,
      docNumero: descifrarDato(base.doc_numero),
      telefono: descifrarDato(base.telefono),
      activa: base.estado === 'activo',
      debeCambiarContrasena: base.debe_cambiar_contrasena,
      creadoEn: base.creado_en.toISOString(),
      ultimoAccesoEn: base.ultimo_acceso_en?.toISOString() ?? null,
    };

    if (cuenta.papel === 'alumno') {
      const alumno = await this.bd.uno<{
        id: string;
        codigo: string;
        fecha_nacimiento: string | null;
        sexo: 'M' | 'F' | null;
        direccion: string | null;
        matricula_id: string | null;
        aula_id: string | null;
        aula: string | null;
      }>(
        `SELECT al.id, al.codigo, al.fecha_nacimiento::text AS fecha_nacimiento,
                al.sexo, al.direccion, m.id AS matricula_id, m.aula_id,
                CASE WHEN au.id IS NULL THEN NULL
                     ELSE g.nombre || ' ' || au.letra END AS aula
           FROM alumnos al
           LEFT JOIN matriculas m ON m.alumno_id = al.id
                                 AND m.estado = 'activa'
                                 AND m.eliminado_en IS NULL
           LEFT JOIN aulas au ON au.id = m.aula_id
           LEFT JOIN grados g ON g.id = au.grado_id
          WHERE al.usuario_id = $1 AND al.eliminado_en IS NULL`,
        [usuarioId],
      );

      if (alumno) {
        const apoderados = await this.bd.consultar<{
          apoderado_id: string;
          usuario_id: string;
          nombre: string;
          parentesco: string;
          es_principal: boolean;
        }>(
          `SELECT ap.id AS apoderado_id, u.id AS usuario_id,
                  u.nombres || ' ' || u.apellidos AS nombre,
                  v.parentesco, v.es_principal
             FROM apoderado_alumno v
             JOIN apoderados ap ON ap.id = v.apoderado_id
             JOIN usuarios u    ON u.id = ap.usuario_id
            WHERE v.alumno_id = $1
              AND v.eliminado_en IS NULL
              AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
            ORDER BY v.es_principal DESC, u.apellidos`,
          [alumno.id],
        );

        cuenta.perfilId = alumno.id;
        cuenta.codigo = alumno.codigo;
        cuenta.alumno = {
          fechaNacimiento: alumno.fecha_nacimiento,
          sexo: alumno.sexo,
          direccion: descifrarDato(alumno.direccion),
          matriculaId: alumno.matricula_id,
          aulaId: alumno.aula_id,
          aula: alumno.aula,
          apoderados: apoderados.map((a) => ({
            apoderadoId: a.apoderado_id,
            usuarioId: a.usuario_id,
            nombre: a.nombre,
            parentesco: a.parentesco,
            esPrincipal: a.es_principal,
          })),
        };
      }
    }

    if (cuenta.papel === 'docente') {
      const docente = await this.bd.uno<{
        id: string;
        codigo: string;
        especialidad: string | null;
        condicion: CondicionDocente | null;
        ingreso_en: string | null;
        fecha_nacimiento: string | null;
        direccion: string | null;
        clases: string;
      }>(
        `SELECT d.id, d.codigo, d.especialidad, d.condicion,
                d.ingreso_en::text AS ingreso_en,
                d.fecha_nacimiento::text AS fecha_nacimiento, d.direccion,
                (SELECT COUNT(*) FROM asignaciones a
                  WHERE a.docente_id = d.id AND a.eliminado_en IS NULL) AS clases
           FROM docentes d
          WHERE d.usuario_id = $1 AND d.eliminado_en IS NULL`,
        [usuarioId],
      );

      if (docente) {
        cuenta.perfilId = docente.id;
        cuenta.codigo = docente.codigo;
        cuenta.docente = {
          especialidad: docente.especialidad,
          condicion: docente.condicion,
          ingresoEn: docente.ingreso_en,
          fechaNacimiento: docente.fecha_nacimiento,
          direccion: descifrarDato(docente.direccion),
          clases: Number(docente.clases),
        };
      }
    }

    if (cuenta.papel === 'apoderado') {
      const apoderado = await this.bd.uno<{
        id: string;
        codigo: string;
        ocupacion: string | null;
        direccion: string | null;
        distrito: string | null;
      }>(
        `SELECT ap.id, ap.codigo, ap.ocupacion, ap.direccion, ap.distrito
           FROM apoderados ap
          WHERE ap.usuario_id = $1 AND ap.eliminado_en IS NULL`,
        [usuarioId],
      );

      if (apoderado) {
        const pupilos = await this.bd.consultar<{
          alumno_id: string;
          nombre: string;
          parentesco: string;
          es_principal: boolean;
        }>(
          `SELECT al.id AS alumno_id,
                  u.nombres || ' ' || u.apellidos AS nombre,
                  v.parentesco, v.es_principal
             FROM apoderado_alumno v
             JOIN alumnos al ON al.id = v.alumno_id
             JOIN usuarios u ON u.id = al.usuario_id
            WHERE v.apoderado_id = $1
              AND v.eliminado_en IS NULL
              AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
            ORDER BY v.es_principal DESC, u.apellidos`,
          [apoderado.id],
        );

        cuenta.perfilId = apoderado.id;
        cuenta.codigo = apoderado.codigo;
        cuenta.apoderado = {
          ocupacion: apoderado.ocupacion,
          direccion: descifrarDato(apoderado.direccion),
          distrito: apoderado.distrito,
          pupilos: pupilos.map((p) => ({
            alumnoId: p.alumno_id,
            nombre: p.nombre,
            parentesco: p.parentesco,
            esPrincipal: p.es_principal,
          })),
        };
      }
    }

    return cuenta;
  }

  /**
   * Cambia los datos de una cuenta.
   *
   * El usuario y su perfil se escriben en la misma transacción: son dos tablas
   * que describen a la misma persona, y dejar una actualizada y la otra no es
   * justo lo que hace que la ficha y el directorio digan cosas distintas.
   *
   * Los campos del perfil se aplican al que corresponde al papel y los demás
   * se ignoran: mandar `especialidad` de un apoderado no es un error del
   * cliente, es un campo que esa cuenta no tiene.
   */
  async editar(
    usuarioId: string,
    cambios: CambiosDeCuenta,
    actor: Actor,
  ): Promise<DetalleCuenta> {
    const email = cambios.email?.trim().toLowerCase();
    const usuario = await this.uow.repositorio(Usuario).findOne({
      where: {
        id: usuarioId,
        institucionId: actor.institucionId,
        eliminadoEn: IsNull(),
      },
    });
    if (!usuario) throw new NoEncontrado('la cuenta', usuarioId);
    const actual = await this.detalle(usuarioId);

    if (email) {
      /* El correo identifica la cuenta al entrar, así que se comprueba antes:
         el único parcial de la base lo impediría igual, pero un 500 de
         Postgres no le dice a nadie qué corregir. */
      const repetido = await this.uow.repositorio(Usuario).findOne({
        where: {
          institucionId: usuario.institucionId,
          email,
          id: Not(usuarioId),
          eliminadoEn: IsNull(),
        },
      });
      if (repetido) {
        throw new Conflicto('Ya existe una cuenta activa con ese correo', {
          campo: 'email',
        });
      }
    }

    const editaDocumento =
      cambios.docTipo !== undefined || cambios.docNumero !== undefined;
    const docTipo =
      cambios.docTipo === undefined ? actual.docTipo : cambios.docTipo;
    const docNumero =
      cambios.docNumero === undefined
        ? actual.docNumero
        : normalizarDocumento(cambios.docNumero);

    if (editaDocumento && docNumero && !docTipo) {
      throw new ReglaViolada(
        'Elegí el tipo de documento antes de registrar su número',
      );
    }

    if (editaDocumento && docTipo && docNumero) {
      const documentoRepetido = await this.uow.repositorio(Usuario).findOne({
        where: {
          institucionId: usuario.institucionId,
          docTipo,
          docNumeroHuella: huellaDocumento(docTipo, docNumero),
          id: Not(usuarioId),
          eliminadoEn: IsNull(),
        },
      });
      if (documentoRepetido) {
        throw new Conflicto(
          'El tipo y número de documento ya pertenecen a una cuenta activa',
          { campo: 'docNumero' },
        );
      }
    }

    await this.uow.ejecutar(async (gestor) => {
      const deUsuario = {
        ...(cambios.nombres !== undefined
          ? { nombres: cambios.nombres.trim() }
          : {}),
        ...(cambios.apellidos !== undefined
          ? { apellidos: cambios.apellidos.trim() }
          : {}),
        ...(email ? { email } : {}),
        ...(cambios.docTipo !== undefined ? { docTipo } : {}),
        ...(cambios.docNumero !== undefined ? { docNumero } : {}),
        /* La huella sigue al par tipo-número: cambia si cambia cualquiera. */
        ...(editaDocumento
          ? { docNumeroHuella: huellaDocumento(docTipo, docNumero) }
          : {}),
        ...(cambios.telefono !== undefined
          ? { telefono: cambios.telefono || null }
          : {}),
      };

      if (Object.keys(deUsuario).length > 0) {
        await gestor
          .getRepository(Usuario)
          .update({ id: usuarioId }, deUsuario);
      }

      if (actual.papel === 'alumno' && actual.perfilId) {
        const deAlumno = {
          ...(cambios.fechaNacimiento !== undefined
            ? { fechaNacimiento: cambios.fechaNacimiento || null }
            : {}),
          ...(cambios.sexo !== undefined ? { sexo: cambios.sexo } : {}),
          ...(cambios.direccion !== undefined
            ? { direccion: cambios.direccion || null }
            : {}),
        };
        if (Object.keys(deAlumno).length > 0) {
          await gestor
            .getRepository(Alumno)
            .update({ id: actual.perfilId }, deAlumno);
        }
      }

      if (actual.papel === 'docente' && actual.perfilId) {
        const deDocente = {
          ...(cambios.especialidad !== undefined
            ? { especialidad: cambios.especialidad || null }
            : {}),
          ...(cambios.condicion !== undefined
            ? { condicion: cambios.condicion }
            : {}),
          ...(cambios.fechaNacimiento !== undefined
            ? { fechaNacimiento: cambios.fechaNacimiento || null }
            : {}),
          ...(cambios.direccion !== undefined
            ? { direccion: cambios.direccion || null }
            : {}),
        };
        if (Object.keys(deDocente).length > 0) {
          await gestor
            .getRepository(Docente)
            .update({ id: actual.perfilId }, deDocente);
        }
      }

      if (actual.papel === 'apoderado' && actual.perfilId) {
        const deApoderado = {
          ...(cambios.ocupacion !== undefined
            ? { ocupacion: cambios.ocupacion || null }
            : {}),
          ...(cambios.direccion !== undefined
            ? { direccion: cambios.direccion || null }
            : {}),
          ...(cambios.distrito !== undefined
            ? { distrito: cambios.distrito || null }
            : {}),
        };
        if (Object.keys(deApoderado).length > 0) {
          await gestor
            .getRepository(Apoderado)
            .update({ id: actual.perfilId }, deApoderado);
        }
      }

      await this.publicador.publicar(
        evento(EVENTOS.CuentaActualizada, 'usuario', usuarioId, { usuarioId }),
      );
    });

    await this.cache.invalidar('cuenta.modificada', { usuario: usuarioId });
    this.log.log(`Cuenta ${usuarioId} actualizada`);

    return this.detalle(usuarioId);
  }

  /**
   * Retira cuentas del uso operativo sin destruir el historial escolar,
   * financiero ni de auditoría que las referencia. La baja es atómica aun
   * cuando administración marca varias filas: si una no puede retirarse,
   * ninguna queda a medio procesar.
   */
  async eliminarVarias(
    usuarioIds: readonly string[],
    actor: Actor,
  ): Promise<CuentasEliminadas> {
    const ids = [...new Set(usuarioIds)];
    if (ids.length === 0) return { usuarioIds: [] };
    if (ids.includes(actor.usuarioId)) {
      throw new ReglaViolada(
        'No podés eliminar la cuenta con la que estás operando',
      );
    }

    await this.uow.ejecutar(async (gestor) => {
      const usuarios = await gestor.getRepository(Usuario).find({
        where: {
          id: In(ids),
          institucionId: actor.institucionId,
          eliminadoEn: IsNull(),
        },
      });
      if (usuarios.length !== ids.length) {
        throw new NoEncontrado('una o más cuentas solicitadas');
      }

      for (const usuarioId of ids) {
        await this.eliminarUnaDentroDeTransaccion(gestor, usuarioId, actor);
      }
    });

    await Promise.all(
      ids.map((usuarioId) =>
        this.cache.invalidar('cuenta.modificada', { usuario: usuarioId }),
      ),
    );
    this.log.log(`${ids.length} cuenta(s) eliminada(s) por ${actor.usuarioId}`);
    return { usuarioIds: ids };
  }

  private async eliminarUnaDentroDeTransaccion(
    gestor: EntityManager,
    usuarioId: string,
    actor: Actor,
  ): Promise<void> {
    const [alumno, docente, apoderado] = await Promise.all([
      gestor.getRepository(Alumno).findOne({
        where: { usuarioId, eliminadoEn: IsNull() },
      }),
      gestor.getRepository(Docente).findOne({
        where: { usuarioId, eliminadoEn: IsNull() },
      }),
      gestor.getRepository(Apoderado).findOne({
        where: { usuarioId, eliminadoEn: IsNull() },
      }),
    ]);

    if (alumno) {
      const [[matricula], [vinculo]] = await Promise.all([
        gestor.query<{ existeMatricula: boolean }[]>(
          `SELECT EXISTS(
             SELECT 1 FROM matriculas
              WHERE alumno_id = $1 AND estado = 'activa' AND eliminado_en IS NULL
           ) AS "existeMatricula"`,
          [alumno.id],
        ),
        gestor.query<{ existeVinculo: boolean }[]>(
          `SELECT EXISTS(
             SELECT 1 FROM apoderado_alumno
              WHERE alumno_id = $1
                AND eliminado_en IS NULL
                AND (hasta IS NULL OR hasta >= CURRENT_DATE)
           ) AS "existeVinculo"`,
          [alumno.id],
        ),
      ]);
      if (matricula?.existeMatricula) {
        throw new ReglaViolada(
          'No se puede eliminar una cuenta de alumno con matrícula activa. Trasladalo o cerrá su matrícula primero.',
        );
      }
      if (vinculo?.existeVinculo) {
        throw new ReglaViolada(
          'No se puede eliminar un alumno con apoderados vinculados. Cerrá esos vínculos primero.',
        );
      }
      await gestor.getRepository(Alumno).softDelete(alumno.id);
    }

    if (docente) {
      const [asignacion] = await gestor.query<{ existe: boolean }[]>(
        `SELECT EXISTS(
           SELECT 1 FROM asignaciones
            WHERE docente_id = $1 AND eliminado_en IS NULL
         ) AS existe`,
        [docente.id],
      );
      if (asignacion?.existe) {
        throw new ReglaViolada(
          'No se puede eliminar un docente con cursos asignados. Reasigná o retirale sus cursos primero.',
        );
      }
      await gestor.getRepository(Docente).softDelete(docente.id);
    }

    if (apoderado) {
      const [vinculo] = await gestor.query<{ existe: boolean }[]>(
        `SELECT EXISTS(
           SELECT 1 FROM apoderado_alumno
            WHERE apoderado_id = $1
              AND eliminado_en IS NULL
              AND (hasta IS NULL OR hasta >= CURRENT_DATE)
         ) AS existe`,
        [apoderado.id],
      );
      if (vinculo?.existe) {
        throw new ReglaViolada(
          'No se puede eliminar un apoderado con alumnos vinculados. Cerrá esos vínculos primero.',
        );
      }
      await gestor.getRepository(Apoderado).softDelete(apoderado.id);
    }

    await gestor
      .getRepository(Usuario)
      .update(
        { id: usuarioId, eliminadoEn: IsNull() },
        { estado: 'suspendido', eliminadoEn: new Date() },
      );
    await gestor.query(
      `UPDATE sesiones_acceso
          SET revocado_en = now(), motivo_revocacion = 'admin'
        WHERE usuario_id = $1 AND revocado_en IS NULL`,
      [usuarioId],
    );
    await this.publicador.publicar(
      evento(
        EVENTOS.CuentaEliminada,
        'usuario',
        usuarioId,
        { usuarioId, institucionId: actor.institucionId },
        actor.usuarioId,
      ),
    );
  }

  /**
   * Le pone una contraseña nueva a una cuenta.
   *
   * Sin `contrasena` se genera una provisional y se obliga a cambiarla al
   * entrar, que es lo que se quiere cuando alguien la olvidó: secretaría se la
   * dicta una vez y no queda sabiendo la definitiva.
   *
   * En los dos casos se cierran las sesiones abiertas. Dejarlas vivas
   * significaría que quien tenía la cuenta tomada sigue dentro justo cuando se
   * está restableciendo el acceso, que es cuando más importa que no. Quien la
   * tenga abierta en ese momento queda fuera en el acto, y las IP que ya
   * habían pasado la verificación en dos pasos vuelven a pedir código: si la
   * cuenta estaba tomada, la de quien la tomó era una de ellas.
   */
  async restablecerContrasena(
    usuarioId: string,
    contrasena?: string,
    institucionId?: string,
    actorId?: string,
  ): Promise<{ contrasenaProvisional: string | null }> {
    const usuario = await this.uow.repositorio(Usuario).findOne({
      where: {
        id: usuarioId,
        ...(institucionId ? { institucionId } : {}),
        eliminadoEn: IsNull(),
      },
    });

    if (!usuario) throw new NoEncontrado('la cuenta', usuarioId);

    const generada = contrasena ? null : this.nuevaContrasena();
    const enClaro = contrasena ?? (generada as string);

    if (enClaro.length < 8) {
      throw new ReglaViolada('La contraseña necesita al menos 8 caracteres');
    }

    const hash = await this.contrasenas.cifrar(enClaro);

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Usuario).update(
        { id: usuarioId },
        {
          hashContrasena: hash,
          /* Una que puso administración siempre es provisional: la definitiva
             la pone quien va a usarla. */
          debeCambiarContrasena: true,
        },
      );

      await gestor.query(
        `UPDATE sesiones_acceso
            SET revocado_en = now(), motivo_revocacion = 'contrasena'
          WHERE usuario_id = $1 AND revocado_en IS NULL`,
        [usuarioId],
      );
      await this.publicador.publicar(
        evento(
          EVENTOS.SesionesRevocadas,
          'usuario',
          usuarioId,
          { usuarioId, motivo: 'contrasena' },
          actorId,
        ),
      );
    });

    /* Después de confirmar: la contraseña ya cambió y no se deshace porque
       Redis no responda. Las IP verificadas caducan solas a los 30 días. */
    try {
      await this.mfaIps.olvidarTodas(usuarioId);
    } catch (error) {
      this.log.warn(
        `No se pudieron olvidar las IP verificadas de ${usuarioId}: ${String(error)}`,
      );
    }
    await this.cache.invalidar('cuenta.modificada', { usuario: usuarioId });
    this.log.log(`Contraseña restablecida para ${usuarioId}`);

    return { contrasenaProvisional: generada };
  }

  /**
   * Le da el rol a la cuenta.
   *
   * `desde` es hoy y `hasta` queda abierto: un rol se retira quitándole la
   * vigencia, no borrando la fila, porque hace falta saber qué era alguien el
   * año pasado para leer sus notas.
   */
  private async darRol(
    gestor: EntityManager,
    usuarioId: string,
    papel: Papel,
  ): Promise<void> {
    const roles = await gestor.query<{ id: string }[]>(
      `SELECT id FROM roles WHERE codigo = $1 AND eliminado_en IS NULL`,
      [papel],
    );

    if (!roles[0]) {
      throw new ReglaViolada(`El rol «${papel}» no está en el catálogo`);
    }

    await gestor.query(
      `INSERT INTO usuario_roles (id, usuario_id, rol_id, desde)
       VALUES (gen_random_uuid(), $1, $2, CURRENT_DATE)`,
      [usuarioId, roles[0].id],
    );
  }

  /**
   * Crea el perfil que corresponde al papel.
   *
   * Administración no tiene perfil propio: su alcance es la institución
   * entera y no hay nada que guardar aparte del rol. Los otros tres sí, y de
   * ahí cuelga todo lo demás —la matrícula del alumno, las asignaciones del
   * docente, los pupilos del apoderado—.
   */
  private async crearPerfil(
    gestor: EntityManager,
    usuarioId: string,
    datos: DatosDeCuenta,
  ): Promise<string | null> {
    switch (datos.papel) {
      case 'alumno': {
        const codigo = await this.siguienteCodigo(gestor, 'alumnos', 'A', 6);
        const alumno = gestor
          .getRepository(Alumno)
          .create({ usuarioId, codigo });
        await gestor.getRepository(Alumno).save(alumno);
        return codigo;
      }

      case 'docente': {
        const codigo = await this.siguienteCodigo(gestor, 'docentes', 'P', 6);
        const docente = gestor.getRepository(Docente).create({
          usuarioId,
          codigo,
          especialidad: datos.especialidad ?? null,
          condicion: 'contratado',
          ingresoEn: new Date().toISOString().slice(0, 10),
        });
        await gestor.getRepository(Docente).save(docente);
        return codigo;
      }

      case 'apoderado': {
        const codigo = await this.siguienteCodigo(
          gestor,
          'apoderados',
          'AP-',
          4,
        );
        const apoderado = gestor
          .getRepository(Apoderado)
          .create({ usuarioId, codigo });
        await gestor.getRepository(Apoderado).save(apoderado);
        return codigo;
      }

      case 'admin':
        return null;
    }
  }

  /**
   * El siguiente código correlativo de una tabla de perfiles.
   *
   * Alumnos y docentes llevan una letra y seis cifras —`A000123`,
   * `P000007`—: caben en la cápsula «Código» de la libreta, y la base no
   * acepta más de diez caracteres. Se busca el mayor número entre los que
   * tienen el formato, contando también los dados de baja: el código es
   * único en toda la tabla. Dos altas simultáneas no pueden sacar el mismo
   * número: el candado transaccional hace que la segunda espere el cálculo de
   * la primera antes de leer el máximo.
   */
  private async siguienteCodigo(
    gestor: EntityManager,
    tabla: 'alumnos' | 'docentes' | 'apoderados',
    prefijo: string,
    digitos: number,
  ): Promise<string> {
    /* `MAX(...) + 1` no se serializa por sí solo en Read Committed. El lock
       es por tabla, vive solo durante esta transacción y evita que dos altas
       de alumnos/docentes/apoderados choquen en su código correlativo. */
    await gestor.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      `kooaly:codigo-perfil:${tabla}`,
    ]);
    const filas = await gestor.query<{ ultimo: string | null }[]>(
      `SELECT MAX(substring(codigo FROM $2::int)::bigint)::text AS ultimo
         FROM ${tabla}
        WHERE codigo ~ $1`,
      [`^${prefijo}[0-9]+$`, prefijo.length + 1],
    );

    const ultimo = filas[0]?.ultimo;
    const numero = ultimo ? Number(ultimo) + 1 : 1;

    return `${prefijo}${String(numero).padStart(digitos, '0')}`;
  }

  /**
   * Una contraseña provisional legible.
   *
   * Se dicta por teléfono o se escribe en un papel, así que se arma con
   * sílabas y no con caracteres al azar: `Kena-4821` se transcribe sin errores
   * y `x7#Qp2!v` no. La seguridad la da que solo sirve una vez —la cuenta nace
   * obligada a cambiarla—.
   */
  private nuevaContrasena(): string {
    const silabas = [
      'ka',
      'me',
      'ri',
      'so',
      'tu',
      'la',
      'ne',
      'pi',
      'do',
      'va',
    ];
    const parte = () => silabas[randomInt(silabas.length)];
    const palabra = `${parte()}${parte()}`;
    const numero = String(randomInt(1000, 10_000));

    return `${palabra[0].toUpperCase()}${palabra.slice(1)}-${numero}`;
  }
}

/** Evita que espacios accidentales creen documentos aparentemente distintos. */
function normalizarDocumento(valor: string | null | undefined): string | null {
  const normalizado = valor?.trim() ?? '';
  return normalizado || null;
}
