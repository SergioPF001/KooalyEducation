import { Inject, Injectable } from '@nestjs/common';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { CacheService } from '../../../shared/cache/cache.service';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import {
  DatosInvalidos,
  NoEncontrado,
} from '../../../shared/common/errores/errores-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  cifrarDato,
  descifrarDato,
} from '../../../shared/seguridad/cifrado-datos';
import { ArchivosService } from '../../archivos/application/archivos.service';

/** Las redes que admite el perfil, en el orden en que se muestran. */
export const REDES = [
  'github',
  'linkedin',
  'instagram',
  'x',
  'discord',
] as const;
export type Red = (typeof REDES)[number];
export type RedesSociales = Partial<Record<Red, string>>;

/**
 * Un usuario de red, sin la dirección delante: letras, números, punto,
 * guion y guion bajo. Discord admite además el viejo `nombre#0000`.
 */
const USUARIO_DE_RED = /^[A-Za-z0-9._-]{1,60}(#\d{4})?$/;

/** Lo que enseña la página de perfil de quien está en sesión. */
export interface MiPerfil {
  papel: 'alumno' | 'docente' | 'apoderado' | 'otro';
  nombres: string;
  apellidos: string;
  email: string;
  /** `AAAA-MM-DD`. */
  fechaNacimiento: string | null;
  direccion: string | null;
  biografia: string;
  redes: RedesSociales;
  codigo: string | null;
  /** Solo alumnos: el grado que cursa este año. */
  nivelEducativo: string | null;
  /** Solo docentes. */
  especialidad: string | null;
  /** Solo apoderados: lo registra el colegio. */
  ocupacion: string | null;
  /** Solo apoderados. */
  distrito: string | null;
  /** Los estudiantes que el apoderado puede consultar en el portal. */
  pupilos: {
    id: string;
    nombre: string;
    grado: string | null;
    parentesco: string;
  }[];
}

export interface CambiosDePerfil {
  biografia?: string;
  redes?: Record<string, string>;
  fechaNacimiento?: string | null;
  direccion?: string | null;
  distrito?: string | null;
}

/**
 * El perfil que cada persona completa por su cuenta: biografía, redes, fecha
 * de nacimiento y dirección.
 *
 * El nombre, el código, el grado o la especialidad no se tocan desde acá: los
 * registra el colegio y se cambian desde Cuentas. Esto es lo que la persona
 * cuenta de sí misma.
 */
@Injectable()
export class PerfilService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly publicador: Publicador,
    private readonly archivos: ArchivosService,
  ) {}

  async miPerfil(actor: Actor): Promise<MiPerfil> {
    const base = await this.bd.uno<{
      nombres: string;
      apellidos: string;
      email: string;
      biografia: string | null;
      redes_sociales: RedesSociales | null;
    }>(
      `SELECT nombres, apellidos, email::text AS email, biografia, redes_sociales
         FROM usuarios
        WHERE id = $1 AND eliminado_en IS NULL`,
      [actor.usuarioId],
    );
    if (!base) throw new NoEncontrado('la cuenta', actor.usuarioId);

    const perfil: MiPerfil = {
      papel: 'otro',
      nombres: base.nombres,
      apellidos: base.apellidos,
      email: base.email,
      fechaNacimiento: null,
      direccion: null,
      biografia: base.biografia ?? '',
      redes: limpiarRedes(base.redes_sociales ?? {}),
      codigo: null,
      nivelEducativo: null,
      especialidad: null,
      ocupacion: null,
      distrito: null,
      pupilos: [],
    };

    if (actor.alumnoId) {
      /* Sin dirección propia se muestra la del apoderado principal: es donde
         vive, y hasta ahora era el único sitio donde estaba escrita. Al
         guardar queda como suya. */
      const alumno = await this.bd.uno<{
        codigo: string;
        fecha_nacimiento: string | null;
        direccion: string | null;
        grado: string | null;
      }>(
        `SELECT al.codigo,
                al.fecha_nacimiento::text AS fecha_nacimiento,
                COALESCE(al.direccion, (
                  SELECT ap.direccion
                    FROM apoderado_alumno v
                    JOIN apoderados ap ON ap.id = v.apoderado_id
                   WHERE v.alumno_id = al.id
                     AND v.eliminado_en IS NULL
                     AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
                   ORDER BY v.es_principal DESC
                   LIMIT 1)) AS direccion,
                g.nombre AS grado
           FROM alumnos al
           LEFT JOIN matriculas m ON m.alumno_id = al.id
                                 AND m.estado = 'activa'
                                 AND m.eliminado_en IS NULL
           LEFT JOIN aulas au ON au.id = m.aula_id
           LEFT JOIN grados g ON g.id = au.grado_id
          WHERE al.id = $1`,
        [actor.alumnoId],
      );
      if (alumno) {
        perfil.papel = 'alumno';
        perfil.codigo = alumno.codigo;
        perfil.fechaNacimiento = alumno.fecha_nacimiento;
        perfil.direccion = descifrarDato(alumno.direccion);
        perfil.nivelEducativo = alumno.grado;
      }
    } else if (actor.docenteId) {
      const docente = await this.bd.uno<{
        codigo: string;
        fecha_nacimiento: string | null;
        direccion: string | null;
        especialidad: string | null;
      }>(
        `SELECT codigo, fecha_nacimiento::text AS fecha_nacimiento,
                direccion, especialidad
           FROM docentes
          WHERE id = $1`,
        [actor.docenteId],
      );
      if (docente) {
        perfil.papel = 'docente';
        perfil.codigo = docente.codigo;
        perfil.fechaNacimiento = docente.fecha_nacimiento;
        perfil.direccion = descifrarDato(docente.direccion);
        perfil.especialidad = docente.especialidad;
      }
    } else if (actor.apoderadoId) {
      const [apoderado, pupilos] = await Promise.all([
        this.bd.uno<{
          codigo: string;
          ocupacion: string | null;
          direccion: string | null;
          distrito: string | null;
        }>(
          `SELECT codigo, ocupacion, direccion, distrito
             FROM apoderados
            WHERE id = $1`,
          [actor.apoderadoId],
        ),
        this.bd.consultar<{
          id: string;
          nombre: string;
          grado: string | null;
          parentesco: string;
        }>(
          `SELECT al.id,
                  concat_ws(' ', u.nombres, u.apellidos) AS nombre,
                  CASE WHEN au.id IS NULL THEN NULL ELSE g.nombre || ' ' || au.letra END AS grado,
                  v.parentesco
             FROM apoderado_alumno v
             JOIN alumnos al ON al.id = v.alumno_id
             JOIN usuarios u ON u.id = al.usuario_id
             LEFT JOIN matriculas m ON m.alumno_id = al.id
                                   AND m.estado = 'activa'
                                   AND m.eliminado_en IS NULL
             LEFT JOIN aulas au ON au.id = m.aula_id
             LEFT JOIN grados g ON g.id = au.grado_id
            WHERE v.apoderado_id = $1
              AND v.eliminado_en IS NULL
              AND v.desde <= CURRENT_DATE
              AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)
            ORDER BY v.es_principal DESC, u.apellidos, u.nombres`,
          [actor.apoderadoId],
        ),
      ]);
      if (apoderado) {
        perfil.papel = 'apoderado';
        perfil.codigo = apoderado.codigo;
        perfil.direccion = descifrarDato(apoderado.direccion);
        perfil.distrito = apoderado.distrito;
        perfil.ocupacion = apoderado.ocupacion;
        perfil.pupilos = pupilos;
      }
    }

    return perfil;
  }

  async actualizar(actor: Actor, cambios: CambiosDePerfil): Promise<MiPerfil> {
    const redes =
      cambios.redes === undefined ? undefined : validarRedes(cambios.redes);

    if (cambios.fechaNacimiento) {
      const fecha = new Date(`${cambios.fechaNacimiento}T00:00:00`);
      if (Number.isNaN(fecha.getTime()) || fecha > new Date()) {
        throw new DatosInvalidos('La fecha de nacimiento no es válida');
      }
    }

    await this.uow.ejecutar(async (gestor) => {
      if (cambios.biografia !== undefined || redes !== undefined) {
        await gestor.query(
          `UPDATE usuarios
              SET biografia      = CASE WHEN $2::boolean THEN $3 ELSE biografia END,
                  redes_sociales = COALESCE($4::jsonb, redes_sociales),
                  actualizado_en = now()
            WHERE id = $1`,
          [
            actor.usuarioId,
            cambios.biografia !== undefined,
            cambios.biografia?.trim() || null,
            redes === undefined ? null : JSON.stringify(redes),
          ],
        );
      }

      /* Cada papel guarda sus datos de contacto en su propia ficha. No se
         usa una tabla dinámica: apoderados no tienen fecha de nacimiento y
         una actualización genérica terminaría intentando escribir una
         columna que no existe. */
      const tocaDatosPersonales =
        cambios.fechaNacimiento !== undefined ||
        cambios.direccion !== undefined;
      if ((actor.alumnoId || actor.docenteId) && tocaDatosPersonales) {
        const tabla = actor.alumnoId
          ? { nombre: 'alumnos', id: actor.alumnoId }
          : { nombre: 'docentes', id: actor.docenteId! };
        await gestor.query(
          `UPDATE ${tabla.nombre}
              SET fecha_nacimiento = CASE WHEN $2::boolean THEN $3::date ELSE fecha_nacimiento END,
                  direccion        = CASE WHEN $4::boolean THEN $5 ELSE direccion END,
                  actualizado_en   = now()
            WHERE id = $1`,
          [
            tabla.id,
            cambios.fechaNacimiento !== undefined,
            cambios.fechaNacimiento || null,
            cambios.direccion !== undefined,
            cifrarDato(cambios.direccion?.trim() || null),
          ],
        );
      }

      if (
        actor.apoderadoId &&
        (cambios.direccion !== undefined || cambios.distrito !== undefined)
      ) {
        await gestor.query(
          `UPDATE apoderados
              SET direccion      = CASE WHEN $2::boolean THEN $3 ELSE direccion END,
                  distrito       = CASE WHEN $4::boolean THEN $5 ELSE distrito END,
                  actualizado_en = now()
            WHERE id = $1`,
          [
            actor.apoderadoId,
            cambios.direccion !== undefined,
            cifrarDato(cambios.direccion?.trim() || null),
            cambios.distrito !== undefined,
            cambios.distrito?.trim() || null,
          ],
        );
      }

      await this.publicador.publicar(
        evento(EVENTOS.CuentaActualizada, 'usuario', actor.usuarioId, {
          usuarioId: actor.usuarioId,
        }),
      );
    });

    await this.cache.invalidar('cuenta.modificada', {
      usuario: actor.usuarioId,
    });
    return this.miPerfil(actor);
  }

  async actualizarAvatar(
    actor: Actor,
    archivoId: string,
  ): Promise<{ avatarUrl: string }> {
    const archivo = await this.archivos.exigirAvatarPropio(archivoId, actor);
    const avatarUrl = `/archivos/${archivo.id}`;

    await this.uow.ejecutar(async (gestor) => {
      await gestor.query(
        `UPDATE usuarios SET avatar_url = $2, actualizado_en = now() WHERE id = $1`,
        [actor.usuarioId, avatarUrl],
      );
      await this.publicador.publicar(
        evento(EVENTOS.CuentaActualizada, 'usuario', actor.usuarioId, {
          usuarioId: actor.usuarioId,
        }),
      );
    });

    /* Las nóminas de Aulas, Notas y Cursos están cacheadas por aula. Sin
       invalidarlas, el socket sí pediría de nuevo la lista, pero Redis le
       devolvería la versión anterior hasta que venciera su TTL. */
    const aulas = await this.bd.consultar<{
      aula_id: string;
      anio_id: string;
    }>(
      `SELECT m.aula_id, m.anio_lectivo_id AS anio_id
         FROM alumnos al
         JOIN matriculas m ON m.alumno_id = al.id
        WHERE al.usuario_id = $1
          AND m.estado = 'activa'
          AND m.eliminado_en IS NULL`,
      [actor.usuarioId],
    );
    await Promise.all([
      this.cache.invalidar('cuenta.modificada', { usuario: actor.usuarioId }),
      ...aulas.map(({ aula_id, anio_id }) =>
        this.cache.invalidar('aula.modificada', {
          aula: aula_id,
          anio: anio_id,
        }),
      ),
    ]);
    return { avatarUrl };
  }
}

/**
 * Deja solo las redes conocidas y con valor. Quien pega la dirección entera
 * —«https://github.com/ana»— se queda con el usuario: es lo que se guarda.
 */
function validarRedes(redes: Record<string, string>): RedesSociales {
  const limpias: RedesSociales = {};
  for (const red of REDES) {
    const crudo = redes[red];
    if (typeof crudo !== 'string') continue;
    const valor = usuarioDe(red, crudo);
    if (!valor) continue;
    if (!USUARIO_DE_RED.test(valor)) {
      throw new DatosInvalidos(
        `El usuario de ${red} solo admite letras, números, punto, guion y guion bajo`,
      );
    }
    limpias[red] = valor;
  }
  return limpias;
}

/** Al leer, lo guardado pasa por el mismo filtro: nada fuera de las cinco. */
function limpiarRedes(redes: RedesSociales): RedesSociales {
  const limpias: RedesSociales = {};
  for (const red of REDES) {
    const valor = redes[red];
    if (typeof valor === 'string' && valor) limpias[red] = valor;
  }
  return limpias;
}

const DOMINIO: Record<Red, RegExp | null> = {
  github: /^(?:https?:\/\/)?(?:www\.)?github\.com\//i,
  linkedin: /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\//i,
  instagram: /^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i,
  x: /^(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\//i,
  discord: null,
};

function usuarioDe(red: Red, crudo: string): string {
  let valor = crudo.trim();
  const dominio = DOMINIO[red];
  if (dominio) valor = valor.replace(dominio, '');
  return valor
    .replace(/^@/, '')
    .replace(/[/?#].*$/, (resto) =>
      red === 'discord' && /^#\d{4}$/.test(resto) ? resto : '',
    );
}
