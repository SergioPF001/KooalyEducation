import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { descifrarDato } from '../../../shared/seguridad/cifrado-datos';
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
} from '../../../shared/common/errores/errores-dominio';
import {
  Alumno,
  Apoderado,
  ApoderadoAlumno,
  type Parentesco,
} from '../infrastructure/entities/personas.entity';

/** Un pupilo, tal como lo pinta el selector del portal de padres. */
export type RolDirectorio = 'alumno' | 'docente' | 'apoderado';

export interface CuentaDirectorio {
  usuarioId: string;
  /**
   * El identificador del **perfil**: la fila de `alumnos`, `docentes` o
   * `apoderados`.
   *
   * Es con lo que se opera —matricular, poner de tutor, asignar un curso—,
   * porque las relaciones del dominio cuelgan del perfil y no del usuario.
   * Sin él, administración podía ver la lista pero no hacer nada con ella.
   */
  perfilId: string;
  /** Solo en los listados de alumnos; es con lo que se matricula. */
  alumnoId?: string;
  nombre: string;
  email: string;
  /** Ruta privada: el portal la descarga autenticada antes de mostrarla. */
  avatarUrl: string | null;
  /** Aula para un alumno, especialidad para un docente, pupilos para un apoderado. */
  meta: string;
  telefono: string | null;
  /** Alta de la cuenta, en ISO; la tabla la formatea y ordena por ella. */
  creadoEn: string;
  /** `estado` distinto de «activo» es una cuenta suspendida o egresada. */
  activa: boolean;
}

export interface PaginaDirectorio {
  total: number;
  cuentas: CuentaDirectorio[];
}

export interface FichaDocente {
  docenteId: string;
  codigo: string;
  especialidad: string | null;
  condicion: string | null;
  ingresoEn: string | null;
  /** Secciones de las que es tutor; vacío si no tutela ninguna. */
  tutorias: { aulaId: string; grado: string; seccion: string; turno: string }[];
  /** Cuántas asignaciones lleva este año. */
  clases: number;
}

export interface FichaAlumno {
  alumnoId: string;
  codigo: string;
  nombres: string;
  apellidos: string;
  /** Datos de la cuenta del alumno, fuente de verdad también para Reportes. */
  email: string;
  telefono: string | null;
  docTipo: string | null;
  docNumero: string | null;
  fechaNacimiento: string | null;
  /** Dirección propia; no depende de que tenga apoderado asignado. */
  direccion: string | null;
  /** Nulos si no hay matrícula activa en el año en curso. */
  matriculaId: string | null;
  aulaId: string | null;
  grado: string | null;
  nivel: string | null;
  seccion: string | null;
  turno: string | null;
  tutor: string | null;
  apoderados: {
    nombre: string;
    parentesco: string;
    esPrincipal: boolean;
    email: string;
    telefono: string | null;
    direccion: string | null;
    distrito: string | null;
  }[];
}

export interface PupiloResumen {
  alumnoId: string;
  nombres: string;
  apellidos: string;
  codigo: string;
  avatarUrl: string | null;
  parentesco: Parentesco;
  esPrincipal: boolean;
  /** Nulos si el alumno no tiene matrícula activa en el año en curso. */
  matriculaId: string | null;
  aulaId: string | null;
  aulaNombre: string | null;
}

@Injectable()
export class PersonasService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly publicador: Publicador,
  ) {}

  /**
   * Los pupilos de un apoderado, con lo justo para el selector de la barra.
   *
   * Devuelve solo los vínculos vigentes: un cambio de tutela retira el acceso
   * sin borrar el histórico de quién pudo ver qué.
   */
  async pupilosDe(apoderadoId: string): Promise<PupiloResumen[]> {
    const filas: {
      alumno_id: string;
      nombres: string;
      apellidos: string;
      codigo: string;
      avatar_url: string | null;
      parentesco: Parentesco;
      es_principal: boolean;
      matricula_id: string | null;
      aula_id: string | null;
      aula_nombre: string | null;
    }[] = await this.bd.consultar(
      /* La matrícula y el aula van en el mismo viaje porque el portal de
         padres las necesita acto seguido para el estado de cuenta y el
         horario; pedirlas aparte serían dos llamadas más por cada hijo. */
      `SELECT al.id AS alumno_id, u.nombres, u.apellidos, al.codigo,
              u.avatar_url, v.parentesco, v.es_principal,
              m.id AS matricula_id, m.aula_id,
              CASE WHEN au.id IS NULL THEN NULL
                   ELSE g.nombre || ' ' || au.letra END AS aula_nombre
         FROM apoderado_alumno v
         JOIN alumnos  al ON al.id = v.alumno_id
         JOIN usuarios u  ON u.id  = al.usuario_id
         LEFT JOIN matriculas m ON m.alumno_id = al.id
                               AND m.estado = 'activa'
                               AND m.eliminado_en IS NULL
         LEFT JOIN aulas  au ON au.id = m.aula_id
         LEFT JOIN grados g  ON g.id = au.grado_id
        WHERE v.apoderado_id = $1
          AND v.eliminado_en IS NULL
          AND v.desde <= CURRENT_DATE
          AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
        ORDER BY v.es_principal DESC, u.apellidos, u.nombres`,
      [apoderadoId],
    );

    return filas.map((f) => ({
      alumnoId: f.alumno_id,
      nombres: f.nombres,
      apellidos: f.apellidos,
      codigo: f.codigo,
      avatarUrl: f.avatar_url,
      parentesco: f.parentesco,
      esPrincipal: f.es_principal,
      matriculaId: f.matricula_id,
      aulaId: f.aula_id,
      aulaNombre: f.aula_nombre,
    }));
  }

  /**
   * Ficha escolar del alumno: dónde estudia y quién responde por él.
   *
   * Va en dos consultas y no en una con `JOIN` a apoderados porque el alumno
   * puede tener varios: unir las dos cosas multiplicaría las filas del aula
   * por las del vínculo y habría que deshacer el producto aquí.
   */
  async fichaDe(alumnoId: string): Promise<FichaAlumno> {
    const [base]: {
      alumno_id: string;
      codigo: string;
      nombres: string;
      apellidos: string;
      email: string;
      telefono: string | null;
      doc_tipo: string | null;
      doc_numero: string | null;
      fecha_nacimiento: string | null;
      direccion: string | null;
      matricula_id: string | null;
      aula_id: string | null;
      grado: string | null;
      nivel: string | null;
      seccion: string | null;
      turno: string | null;
      tutor: string | null;
    }[] = await this.bd.consultar(
      `SELECT al.id AS alumno_id, al.codigo, u.nombres, u.apellidos,
              u.email::text AS email, u.telefono, u.doc_tipo, u.doc_numero,
              al.fecha_nacimiento::text AS fecha_nacimiento, al.direccion,
              m.id AS matricula_id, m.aula_id,
              g.nombre AS grado, n.nombre AS nivel,
              au.letra AS seccion, au.turno,
              tu.nombres || ' ' || tu.apellidos AS tutor
         FROM alumnos al
         JOIN usuarios u ON u.id = al.usuario_id
         LEFT JOIN matriculas m ON m.alumno_id = al.id
                               AND m.estado = 'activa'
                               AND m.eliminado_en IS NULL
         LEFT JOIN aulas au ON au.id = m.aula_id
         LEFT JOIN grados g ON g.id = au.grado_id
         LEFT JOIN niveles n ON n.id = g.nivel_id
         LEFT JOIN docentes d ON d.id = au.tutor_docente_id
         LEFT JOIN usuarios tu ON tu.id = d.usuario_id
        WHERE al.id = $1 AND al.eliminado_en IS NULL`,
      [alumnoId],
    );

    if (!base) throw new NoEncontrado('el alumno', alumnoId);

    const vinculos: {
      nombre: string;
      parentesco: string;
      es_principal: boolean;
      email: string;
      telefono: string | null;
      direccion: string | null;
      distrito: string | null;
    }[] = await this.bd.consultar(
      `SELECT u.nombres || ' ' || u.apellidos AS nombre,
              v.parentesco, v.es_principal,
              u.email::text AS email, u.telefono,
              ap.direccion, ap.distrito
         FROM apoderado_alumno v
         JOIN apoderados ap ON ap.id = v.apoderado_id
         JOIN usuarios u    ON u.id = ap.usuario_id
        WHERE v.alumno_id = $1
          AND v.eliminado_en IS NULL
          AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
        ORDER BY v.es_principal DESC, u.apellidos`,
      [alumnoId],
    );

    return {
      alumnoId: base.alumno_id,
      codigo: base.codigo,
      nombres: base.nombres,
      apellidos: base.apellidos,
      email: base.email,
      telefono: descifrarDato(base.telefono),
      docTipo: base.doc_tipo,
      docNumero: descifrarDato(base.doc_numero),
      fechaNacimiento: base.fecha_nacimiento,
      direccion: descifrarDato(base.direccion),
      matriculaId: base.matricula_id,
      aulaId: base.aula_id,
      grado: base.grado,
      nivel: base.nivel,
      seccion: base.seccion,
      turno: base.turno,
      tutor: base.tutor,
      apoderados: vinculos.map((v) => ({
        nombre: v.nombre,
        parentesco: v.parentesco,
        esPrincipal: v.es_principal,
        email: v.email,
        telefono: descifrarDato(v.telefono),
        direccion: descifrarDato(v.direccion),
        distrito: v.distrito,
      })),
    };
  }

  /**
   * Directorio de cuentas por rol, para el panel de administración.
   *
   * Un `meta` distinto por rol y no un campo genérico: quien administra busca
   * al alumno por su aula, al docente por su especialidad y al apoderado por
   * de quién responde. Un mismo campo para los tres no serviría para ninguno.
   *
   * Con `LIMIT` y `total` aparte: la lista es para ojear, no para recorrer;
   * quien necesite el listado completo va a la pantalla de cuentas.
   */
  async directorio(
    rol: RolDirectorio,
    institucionId: string,
    limite = 5,
  ): Promise<PaginaDirectorio> {
    const consultas: Record<RolDirectorio, { lista: string; total: string }> = {
      alumno: {
        lista: `SELECT u.id AS usuario_id, al.id AS perfil_id,
                       u.nombres || ' ' || u.apellidos AS nombre,
                       u.email::text AS email,
                       u.avatar_url,
                       u.telefono, u.creado_en, u.estado,
                       COALESCE(g.nombre || ' ' || au.letra, 'Sin aula') AS meta
                  FROM alumnos al
                  JOIN usuarios u ON u.id = al.usuario_id
                  LEFT JOIN matriculas m ON m.alumno_id = al.id
                                        AND m.estado = 'activa'
                                        AND m.eliminado_en IS NULL
                  LEFT JOIN aulas au ON au.id = m.aula_id
                  LEFT JOIN grados g ON g.id = au.grado_id
                 WHERE al.eliminado_en IS NULL AND u.eliminado_en IS NULL AND u.institucion_id = $2
                 ORDER BY u.apellidos, u.nombres
                 LIMIT $1`,
        total: `SELECT COUNT(*) AS total
                  FROM alumnos al JOIN usuarios u ON u.id = al.usuario_id
                 WHERE al.eliminado_en IS NULL AND u.eliminado_en IS NULL AND u.institucion_id = $1`,
      },
      docente: {
        lista: `SELECT u.id AS usuario_id, d.id AS perfil_id,
                       u.nombres || ' ' || u.apellidos AS nombre,
                       u.email::text AS email,
                       u.avatar_url,
                       u.telefono, u.creado_en, u.estado,
                       COALESCE(d.especialidad, 'Sin especialidad') AS meta
                  FROM docentes d
                  JOIN usuarios u ON u.id = d.usuario_id
                 WHERE d.eliminado_en IS NULL AND u.eliminado_en IS NULL AND u.institucion_id = $2
                 ORDER BY u.apellidos, u.nombres
                 LIMIT $1`,
        total: `SELECT COUNT(*) AS total
                  FROM docentes d JOIN usuarios u ON u.id = d.usuario_id
                 WHERE d.eliminado_en IS NULL AND u.eliminado_en IS NULL AND u.institucion_id = $1`,
      },
      apoderado: {
        lista: `SELECT u.id AS usuario_id, ap.id AS perfil_id,
                       u.nombres || ' ' || u.apellidos AS nombre,
                       u.email::text AS email,
                       u.avatar_url,
                       u.telefono, u.creado_en, u.estado,
                       COALESCE(
                         (SELECT string_agg(au.nombres, ', ')
                            FROM apoderado_alumno v
                            JOIN alumnos al ON al.id = v.alumno_id
                            JOIN usuarios au ON au.id = al.usuario_id
                           WHERE v.apoderado_id = ap.id AND v.eliminado_en IS NULL
                             AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)),
                         'Sin pupilos') AS meta
                  FROM apoderados ap
                  JOIN usuarios u ON u.id = ap.usuario_id
                 WHERE ap.eliminado_en IS NULL AND u.eliminado_en IS NULL AND u.institucion_id = $2
                 ORDER BY u.apellidos, u.nombres
                 LIMIT $1`,
        total: `SELECT COUNT(*) AS total
                  FROM apoderados ap JOIN usuarios u ON u.id = ap.usuario_id
                 WHERE ap.eliminado_en IS NULL AND u.eliminado_en IS NULL AND u.institucion_id = $1`,
      },
    };

    const { lista, total } = consultas[rol];

    /* El tipo va en el genérico de `consultar` y no en una anotación del
       destino: así el compilador comprueba que los nombres de columna que se
       leen abajo son los que pide el SELECT. Con una anotación suelta,
       cualquier arreglo automático del linter la borra y nada falla hasta que
       alguien lee `f.usuarioId` en vez de `f.usuario_id`. */
    const [filas, conteo] = await Promise.all([
      this.bd.consultar<{
        usuario_id: string;
        perfil_id: string;
        nombre: string;
        email: string;
        avatar_url: string | null;
        meta: string;
        telefono: string | null;
        creado_en: Date;
        estado: string;
      }>(lista, [limite, institucionId]),
      this.bd.consultar<{ total: string }>(total, [institucionId]),
    ]);

    return {
      total: Number(conteo[0]?.total ?? 0),
      cuentas: filas.map((f) => ({
        usuarioId: f.usuario_id,
        perfilId: f.perfil_id,
        nombre: f.nombre,
        email: f.email,
        avatarUrl: f.avatar_url,
        meta: f.meta,
        telefono: descifrarDato(f.telefono),
        creadoEn: f.creado_en.toISOString(),
        activa: f.estado === 'activo',
      })),
    };
  }

  /**
   * Alumnos sin matrícula activa en el año en curso.
   *
   * Es la lista de la que tira la pantalla de matricular: quien ya está en un
   * aula no puede aparecer, o se acabaría matriculando dos veces —lo impide un
   * índice único, pero enterarse por un error de la base es mal servicio—.
   */
  async alumnosSinAula(institucionId: string): Promise<CuentaDirectorio[]> {
    const filas = await this.bd.consultar<CuentaDirectorio>(
      `SELECT u.id AS "usuarioId",
              al.id AS "alumnoId",
              u.nombres || ' ' || u.apellidos AS nombre,
              u.email::text AS email,
              u.avatar_url AS "avatarUrl",
              u.telefono,
              u.creado_en AS "creadoEn",
              (u.estado = 'activo') AS activa,
              al.codigo AS meta
         FROM alumnos al
         JOIN usuarios u ON u.id = al.usuario_id
        WHERE al.eliminado_en IS NULL AND u.eliminado_en IS NULL
          AND u.institucion_id = $1
          AND NOT EXISTS (
            SELECT 1 FROM matriculas m
             JOIN anios_lectivos a ON a.id = m.anio_lectivo_id
            WHERE m.alumno_id = al.id
              AND m.estado = 'activa'
              AND m.eliminado_en IS NULL
              AND a.estado = 'activo')
        ORDER BY u.apellidos, u.nombres`,
      [institucionId],
    );
    return filas.map((f) => ({ ...f, telefono: descifrarDato(f.telefono) }));
  }

  /**
   * Suspende o reactiva una cuenta.
   *
   * No borra: una cuenta suspendida conserva sus notas, sus pagos y su
   * historial, que es lo que un colegio necesita cuando alguien se va a mitad
   * de año y vuelve, o cuando hay que responder por un expediente viejo.
   *
   * Suspender cierra además todas sus sesiones: dejar los tokens vivos
   * significaría que quien acaba de ser suspendido sigue dentro hasta que le
   * caduque el de acceso. Quien la tenga abierta queda fuera en el acto.
   */
  async cambiarEstadoCuenta(
    usuarioId: string,
    activa: boolean,
    institucionId: string,
  ): Promise<{ usuarioId: string; activa: boolean }> {
    return this.uow.ejecutar(async (gestor) => {
      /* `ejecutar` devuelve cuántas filas tocó, que es lo que distingue «se
         suspendió» de «esa cuenta no existe» sin una segunda consulta. Antes
         había que sacarlo a mano contando el `RETURNING`. */
      const afectadas = await this.bd.ejecutar(
        `UPDATE usuarios SET estado = $2, actualizado_en = now()
          WHERE id = $1 AND institucion_id = $3 AND eliminado_en IS NULL`,
        [usuarioId, activa ? 'activo' : 'suspendido', institucionId],
      );

      if (!afectadas) throw new NoEncontrado('la cuenta', usuarioId);

      if (!activa) {
        await gestor.query(
          `UPDATE sesiones_acceso
              SET revocado_en = now(), motivo_revocacion = 'suspension'
            WHERE usuario_id = $1 AND revocado_en IS NULL`,
          [usuarioId],
        );
        await this.publicador.publicar(
          evento(EVENTOS.SesionesRevocadas, 'usuario', usuarioId, {
            usuarioId,
            motivo: 'suspension',
          }),
        );
      }

      await this.cache.invalidar('cuenta.modificada', {
        usuario: usuarioId,
      });
      return { usuarioId, activa };
    });
  }

  /** Ficha del docente: su legajo y de qué secciones es tutor. */
  async fichaDocenteDe(docenteId: string): Promise<FichaDocente> {
    const [base]: {
      id: string;
      codigo: string;
      especialidad: string | null;
      condicion: string | null;
      ingreso_en: string | null;
      clases: string;
    }[] = await this.bd.consultar(
      `SELECT d.id, d.codigo, d.especialidad, d.condicion,
              d.ingreso_en::text AS ingreso_en,
              (SELECT COUNT(*) FROM asignaciones a
                WHERE a.docente_id = d.id AND a.eliminado_en IS NULL) AS clases
         FROM docentes d
        WHERE d.id = $1 AND d.eliminado_en IS NULL`,
      [docenteId],
    );

    if (!base) throw new NoEncontrado('el docente', docenteId);

    const tutorias: {
      aula_id: string;
      grado: string;
      seccion: string;
      turno: string;
    }[] = await this.bd.consultar(
      `SELECT au.id AS aula_id, g.nombre AS grado, au.letra AS seccion, au.turno
         FROM aulas au
         JOIN grados g ON g.id = au.grado_id
         JOIN anios_lectivos al ON al.id = au.anio_lectivo_id
        WHERE au.tutor_docente_id = $1
          AND au.eliminado_en IS NULL
          AND al.estado = 'activo'`,
      [docenteId],
    );

    return {
      docenteId: base.id,
      codigo: base.codigo,
      especialidad: base.especialidad,
      condicion: base.condicion,
      ingresoEn: base.ingreso_en,
      clases: Number(base.clases),
      tutorias: tutorias.map((t) => ({
        aulaId: t.aula_id,
        grado: t.grado,
        seccion: t.seccion,
        turno: t.turno,
      })),
    };
  }

  /**
   * Vincula un apoderado con un alumno.
   *
   * Al terminar invalida el alcance del apoderado: si no, el guarda seguiría
   * usando la lista de pupilos cacheada y el acceso tardaría hasta diez minutos
   * en aparecer —o, peor en el caso de una revocación, en desaparecer.
   */
  async vincular(datos: {
    apoderadoId: string;
    alumnoId: string;
    parentesco: Parentesco;
    esPrincipal: boolean;
  }): Promise<ApoderadoAlumno> {
    return this.uow.ejecutar(async (gestor) => {
      const [apoderado, alumno] = await Promise.all([
        gestor
          .getRepository(Apoderado)
          .findOne({ where: { id: datos.apoderadoId } }),
        gestor.getRepository(Alumno).findOne({ where: { id: datos.alumnoId } }),
      ]);
      if (!apoderado) throw new NoEncontrado('el apoderado', datos.apoderadoId);
      if (!alumno) throw new NoEncontrado('el alumno', datos.alumnoId);

      const repo = gestor.getRepository(ApoderadoAlumno);
      /* Hay una sola fila por pareja (`uq_apoderado_alumno`), también para
         los vínculos ya cerrados: volver a vincular reabre esa fila en vez de
         chocar contra la restricción. Uno vigente sí es un conflicto. */
      const existente = await repo.findOne({
        where: { apoderadoId: datos.apoderadoId, alumnoId: datos.alumnoId },
        withDeleted: true,
      });
      const hoy = new Date().toISOString().slice(0, 10);
      const vigente =
        existente &&
        !existente.eliminadoEn &&
        (existente.hasta === null || existente.hasta >= hoy);
      if (vigente)
        throw new Conflicto('Este apoderado ya está vinculado a este alumno');

      /* Solo un principal por alumno. La base lo garantiza con un único
         parcial; aquí se retira el anterior para que la operación funcione en
         vez de chocar contra la restricción. */
      if (datos.esPrincipal) {
        await repo.update(
          { alumnoId: datos.alumnoId, esPrincipal: true, hasta: IsNull() },
          { esPrincipal: false },
        );
      }

      const vinculo = existente ?? new ApoderadoAlumno();
      if (!existente) {
        vinculo.id = uuidv7();
        vinculo.apoderadoId = datos.apoderadoId;
        vinculo.alumnoId = datos.alumnoId;
      }
      vinculo.parentesco = datos.parentesco;
      vinculo.esPrincipal = datos.esPrincipal;
      vinculo.autorizadoRecoger = true;
      vinculo.desde = hoy;
      vinculo.hasta = null;
      vinculo.eliminadoEn = null;

      await repo.save(vinculo);
      await this.cache.invalidar('vinculo.modificado', {
        apoderado: datos.apoderadoId,
      });
      await this.publicador.publicar(
        evento(
          EVENTOS.VinculoApoderadoActualizado,
          'apoderado_alumno',
          vinculo.id,
          {
            apoderadoId: datos.apoderadoId,
            alumnoId: datos.alumnoId,
          },
        ),
      );
      return vinculo;
    });
  }

  /**
   * Cierra el vínculo. No se borra: el histórico de accesos debe sobrevivir.
   *
   * Todas las consultas dan un vínculo por vigente mientras `hasta` sea hoy o
   * después; cerrarlo con la fecha de hoy le dejaba al apoderado el acceso
   * hasta la medianoche. Por eso se cierra con la de ayer: deja de ver al
   * alumno en el acto. Si el vínculo empezó hoy, el inicio también pasa a
   * ayer, porque `hasta` no puede ser anterior a `desde`.
   */
  async desvincular(apoderadoId: string, alumnoId: string): Promise<void> {
    await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(ApoderadoAlumno);
      const hoy = new Date().toISOString().slice(0, 10);
      const vinculo = await repo.findOne({
        where: { apoderadoId, alumnoId, eliminadoEn: IsNull() },
      });
      if (!vinculo || (vinculo.hasta !== null && vinculo.hasta < hoy))
        throw new NoEncontrado('el vínculo entre ese apoderado y ese alumno');
      const ayer = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
      vinculo.hasta = ayer;
      if (vinculo.desde > ayer) vinculo.desde = ayer;
      vinculo.esPrincipal = false;
      await repo.save(vinculo);
      await this.cache.invalidar('vinculo.modificado', {
        apoderado: apoderadoId,
      });
      await this.publicador.publicar(
        evento(
          EVENTOS.VinculoApoderadoActualizado,
          'apoderado_alumno',
          vinculo.id,
          {
            apoderadoId,
            alumnoId,
          },
        ),
      );
    });
  }
}
