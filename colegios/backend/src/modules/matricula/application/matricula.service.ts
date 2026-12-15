import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { CacheService } from '../../../shared/cache/cache.service';
import { ID_UNICO } from '../../../shared/cache/claves';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import {
  Conflicto,
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import { CalendarioService } from '../../institucion/application/calendario.service';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  Aula,
  Matricula,
  type Turno,
} from '../infrastructure/entities/matricula.entity';

/** Aula con su ocupación, tal como la pinta el explorador de administración. */
export interface AulaConOcupacion {
  id: string;
  letra: string;
  turno: Turno;
  cupo: number;
  matriculados: number;
  gradoNombre: string;
  nivelNombre: string;
  gradoId: string;
  anioLectivoId: string;
  /** Si recibe matrículas nuevas; la cierra administración a mano. */
  matriculaAbierta: boolean;
  tutorDocenteId: string | null;
  /** Nombre del tutor; null si el aula todavía no tiene uno. */
  tutorNombre: string | null;
}

@Injectable()
export class MatriculaService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly publicador: Publicador,
    private readonly calendario: CalendarioService,
  ) {}

  /** Aulas del año con su ocupación real. Se cachea: cambia poco y se lee mucho. */
  async aulasDelAnio(anioLectivoId: string): Promise<AulaConOcupacion[]> {
    return this.cache.envolver({
      lectura: 'anio:aulas',
      de: { anio: anioLectivoId },
      cargar: async () => {
        const filas: {
          id: string;
          letra: string;
          turno: Turno;
          cupo: number;
          matriculados: string;
          grado_nombre: string;
          nivel_nombre: string;
          grado_id: string;
          anio_lectivo_id: string;
          matricula_abierta: boolean;
          tutor_docente_id: string | null;
          tutor_nombre: string | null;
        }[] = await this.bd.consultar(
          /* El nombre del tutor viaja con el aula: la tarjeta lo enseña y
             resolverlo en el navegador obligaba a cruzar el id de docente con
             un directorio indexado por id de usuario, que no es el mismo. */
          `SELECT a.id, a.letra, a.turno, a.cupo, a.tutor_docente_id,
                  a.grado_id, a.anio_lectivo_id, a.matricula_abierta,
                  g.nombre AS grado_nombre,
                  n.nombre AS nivel_nombre,
                  tu.nombres || ' ' || tu.apellidos AS tutor_nombre,
                  COUNT(m.id) FILTER (WHERE m.estado = 'activa') AS matriculados
             FROM aulas a
             JOIN grados g  ON g.id = a.grado_id
             JOIN niveles n ON n.id = g.nivel_id
             LEFT JOIN docentes d ON d.id = a.tutor_docente_id
             LEFT JOIN usuarios tu ON tu.id = d.usuario_id
             LEFT JOIN matriculas m ON m.aula_id = a.id AND m.eliminado_en IS NULL
            WHERE a.anio_lectivo_id = $1 AND a.eliminado_en IS NULL
            GROUP BY a.id, g.nombre, n.nombre, n.orden, g.numero,
                     tu.nombres, tu.apellidos
            ORDER BY n.orden, g.numero, a.letra`,
          [anioLectivoId],
        );

        return filas.map((f) => ({
          id: f.id,
          letra: f.letra,
          turno: f.turno,
          cupo: f.cupo,
          matriculados: Number(f.matriculados),
          gradoNombre: f.grado_nombre,
          nivelNombre: f.nivel_nombre,
          gradoId: f.grado_id,
          anioLectivoId: f.anio_lectivo_id,
          matriculaAbierta: f.matricula_abierta,
          tutorDocenteId: f.tutor_docente_id,
          tutorNombre: f.tutor_nombre,
        }));
      },
    });
  }

  /** La nómina de un aula: la comparten notas, asistencia y mensajería. */
  async nominaDe(aulaId: string): Promise<
    {
      matriculaId: string;
      alumnoId: string;
      codigo: string;
      nombres: string;
      apellidos: string;
    }[]
  > {
    return this.cache.envolver({
      lectura: 'panel:nomina',
      de: { aula: aulaId },
      cargar: async () => {
        const filas: {
          matricula_id: string;
          alumno_id: string;
          codigo: string;
          nombres: string;
          apellidos: string;
          email: string;
          avatar_url: string | null;
          apoderado: string | null;
          matriculado_en: string;
          ultimo_acceso_en: Date | null;
        }[] = await this.bd.consultar(
          /* El apoderado principal y el último acceso van en el mismo viaje:
             la nómina del panel los lista en columnas, y pedirlos aparte
             serían dos consultas por cada aula que alguien abre. */
          `SELECT m.id AS matricula_id, al.id AS alumno_id, al.codigo,
                  u.nombres, u.apellidos, u.email::text AS email,
                  u.avatar_url,
                  u.ultimo_acceso_en,
                  m.matriculado_en::text AS matriculado_en,
                  (SELECT au.nombres || ' ' || au.apellidos
                     FROM apoderado_alumno v
                     JOIN apoderados ap ON ap.id = v.apoderado_id
                     JOIN usuarios au   ON au.id = ap.usuario_id
                    WHERE v.alumno_id = al.id AND v.eliminado_en IS NULL
                    ORDER BY v.es_principal DESC
                    LIMIT 1) AS apoderado
             FROM matriculas m
             JOIN alumnos  al ON al.id = m.alumno_id
             JOIN usuarios u  ON u.id  = al.usuario_id
            WHERE m.aula_id = $1 AND m.estado = 'activa' AND m.eliminado_en IS NULL
            ORDER BY u.apellidos, u.nombres`,
          [aulaId],
        );
        return filas.map((f) => ({
          matriculaId: f.matricula_id,
          alumnoId: f.alumno_id,
          codigo: f.codigo,
          nombres: f.nombres,
          apellidos: f.apellidos,
          email: f.email,
          avatarUrl: f.avatar_url,
          apoderado: f.apoderado,
          matriculadoEn: f.matriculado_en,
          ultimoAccesoEn: f.ultimo_acceso_en?.toISOString() ?? null,
        }));
      },
    });
  }

  /** Crea un aula del año en curso. */
  /**
   * Cambia la ficha de un aula: su nombre —grado y sección—, su nivel, su
   * ciclo, el turno, el cupo, el tutor y si recibe matrículas.
   *
   * Dos cambios tienen condiciones, porque arrastran lo que cuelga del aula:
   *  · De grado (y con él de nivel) solo sin cursos asignados: son cursos del
   *    plan del grado actual, y en el nuevo no existen. Los alumnos sí pasan
   *    con el aula: es corregir un aula mal creada, no un traslado.
   *  · De ciclo solo vacía: las matrículas y las asignaciones son de su año,
   *    con sus pensiones y sus notas, y no se mudan de año por editar una ficha.
   */
  async editarAula(
    aulaId: string,
    cambios: {
      letra?: string;
      turno?: Turno;
      cupo?: number;
      tutorDocenteId?: string | null;
      gradoId?: string;
      anioLectivoId?: string;
      matriculaAbierta?: boolean;
    },
  ): Promise<Aula> {
    let anioAnterior = '';
    const editada = await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Aula);
      const aula = await repo.findOne({ where: { id: aulaId } });
      if (!aula) throw new NoEncontrado('el aula', aulaId);
      const tutorAnteriorId = aula.tutorDocenteId;
      anioAnterior = aula.anioLectivoId;

      const contar = async (sql: string): Promise<number> => {
        const [fila] = await gestor.query<{ n: string }[]>(sql, [aulaId]);
        return Number(fila?.n ?? 0);
      };

      if (cambios.gradoId !== undefined && cambios.gradoId !== aula.gradoId) {
        const grado: unknown[] = await gestor.query(
          `SELECT 1 FROM grados WHERE id = $1`,
          [cambios.gradoId],
        );
        if (grado.length === 0)
          throw new NoEncontrado('el grado', cambios.gradoId);
        const cursos = await contar(
          `SELECT COUNT(*) AS n FROM asignaciones
            WHERE aula_id = $1 AND eliminado_en IS NULL`,
        );
        if (cursos > 0) {
          throw new ReglaViolada(
            `El aula tiene ${cursos} curso${cursos === 1 ? '' : 's'} asignado${cursos === 1 ? '' : 's'} de su grado actual: retiralos antes de cambiarla de grado o de nivel`,
          );
        }
        aula.gradoId = cambios.gradoId;
      }

      if (
        cambios.anioLectivoId !== undefined &&
        cambios.anioLectivoId !== aula.anioLectivoId
      ) {
        const [anio] = await gestor.query<{ estado: string }[]>(
          `SELECT estado FROM anios_lectivos WHERE id = $1`,
          [cambios.anioLectivoId],
        );
        if (!anio) throw new NoEncontrado('el ciclo', cambios.anioLectivoId);
        if (anio.estado === 'cerrado') {
          throw new ReglaViolada('Ese ciclo ya está cerrado');
        }
        const ocupada =
          (await contar(
            `SELECT COUNT(*) AS n FROM matriculas
              WHERE aula_id = $1 AND eliminado_en IS NULL`,
          )) +
          (await contar(
            `SELECT COUNT(*) AS n FROM asignaciones
              WHERE aula_id = $1 AND eliminado_en IS NULL`,
          ));
        if (ocupada > 0) {
          throw new ReglaViolada(
            'Solo un aula sin matrículas ni cursos puede cambiar de ciclo: lo que tiene pertenece a su año',
          );
        }
        aula.anioLectivoId = cambios.anioLectivoId;
      }

      if (cambios.letra !== undefined) {
        aula.letra = cambios.letra.trim().toUpperCase();
      }

      /* Grado, sección y ciclo identifican el aula: no puede haber dos «5.º B»
         en el mismo año. Se dice con el nombre y no con el 500 de la base. */
      const repetida: { nombre: string }[] = await gestor.query(
        `SELECT g.nombre || ' ' || a.letra AS nombre
           FROM aulas a JOIN grados g ON g.id = a.grado_id
          WHERE a.anio_lectivo_id = $1 AND a.grado_id = $2 AND a.letra = $3
            AND a.id <> $4 AND a.eliminado_en IS NULL`,
        [aula.anioLectivoId, aula.gradoId, aula.letra, aulaId],
      );
      if (repetida.length > 0) {
        throw new Conflicto(
          `Ya existe el aula ${repetida[0].nombre} en ese ciclo`,
        );
      }

      if (cambios.matriculaAbierta !== undefined) {
        aula.matriculaAbierta = cambios.matriculaAbierta;
      }

      if (cambios.cupo !== undefined) {
        const [{ matriculados }] = await gestor.query<
          { matriculados: string }[]
        >(
          `SELECT COUNT(*) AS matriculados FROM matriculas
            WHERE aula_id = $1 AND estado = 'activa' AND eliminado_en IS NULL`,
          [aulaId],
        );
        /* Bajar el cupo por debajo de lo ya matriculado dejaría el aula en un
           estado que ninguna otra parte del sistema sabe interpretar. */
        if (Number(matriculados) > cambios.cupo) {
          throw new ReglaViolada(
            `El aula ya tiene ${matriculados} matriculados; el cupo no puede ser menor`,
          );
        }
        aula.cupo = cambios.cupo;
      }

      if (cambios.turno !== undefined) aula.turno = cambios.turno;
      if (cambios.tutorDocenteId !== undefined) {
        aula.tutorDocenteId = cambios.tutorDocenteId;
      }

      await repo.save(aula);
      await this.publicador.publicar(
        evento(EVENTOS.AulaActualizada, 'aula', aula.id, {
          aulaId: aula.id,
          docenteId: aula.tutorDocenteId,
          docenteAnteriorId: tutorAnteriorId,
        }),
      );
      return aula;
    });

    /* Fuera de la transacción, ya confirmada. Si cambió de ciclo, también el
       listado del año que dejó: si no, seguiría apareciendo ahí. */
    for (const anio of new Set([editada.anioLectivoId, anioAnterior])) {
      await this.cache.invalidar('aula.modificada', { aula: aulaId, anio });
    }
    return editada;
  }

  async crearAula(datos: {
    anioLectivoId: string;
    gradoId: string;
    letra: string;
    turno: Turno;
    cupo: number;
    tutorDocenteId?: string;
  }): Promise<Aula> {
    return this.uow.ejecutar(async (gestor) => {
      const aula = new Aula();
      aula.id = uuidv7();
      aula.anioLectivoId = datos.anioLectivoId;
      aula.gradoId = datos.gradoId;
      aula.letra = datos.letra.toUpperCase();
      aula.turno = datos.turno;
      aula.cupo = datos.cupo;
      aula.tutorDocenteId = datos.tutorDocenteId ?? null;

      await gestor.getRepository(Aula).save(aula);
      await this.publicador.publicar(
        evento(EVENTOS.AulaCreada, 'aula', aula.id, {
          aulaId: aula.id,
          docenteId: aula.tutorDocenteId,
        }),
      );
      await this.cache.invalidar('aula.creada', {
        anio: datos.anioLectivoId,
      });
      return aula;
    });
  }

  /**
   * Confirma la matrícula de un alumno.
   *
   * Emite `MatriculaConfirmada`, que es lo que dispara el cronograma de
   * pensiones del año y da de alta al alumno en las secciones. El evento se
   * escribe en la misma transacción: si la matrícula se deshace, no queda un
   * cargo huérfano reclamando dinero por un alumno que nunca entró.
   */
  async matricular(datos: {
    alumnoId: string;
    aulaId: string;
    codigo?: string;
  }): Promise<Matricula> {
    return this.uow.ejecutar(async (gestor) => {
      /* La fila del aula se bloquea hasta confirmar: dos matrículas a la vez
         en la misma aula esperan una a la otra, y la segunda cuenta ya con la
         primera. Sin el bloqueo, las dos veían el mismo lugar libre y el aula
         terminaba con un alumno por encima del cupo. */
      const aula = await gestor.getRepository(Aula).findOne({
        where: { id: datos.aulaId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!aula) throw new NoEncontrado('el aula', datos.aulaId);
      if (!aula.matriculaAbierta) {
        throw new ReglaViolada('La matrícula de esta aula está cerrada');
      }

      const repo = gestor.getRepository(Matricula);

      const yaMatriculado = await repo.findOne({
        where: {
          alumnoId: datos.alumnoId,
          anioLectivoId: aula.anioLectivoId,
          estado: 'activa',
          eliminadoEn: IsNull(),
        },
      });
      if (yaMatriculado) {
        throw new Conflicto(
          'El alumno ya tiene una matrícula activa este año',
          {
            matriculaId: yaMatriculado.id,
          },
        );
      }

      /* El cupo se comprueba dentro de la transacción, contando lo ya escrito.
         Fuera de ella, dos matrículas simultáneas podrían pasar ambas la
         comprobación y dejar el aula por encima de su capacidad. */
      const ocupadas = await repo.count({
        where: {
          aulaId: datos.aulaId,
          estado: 'activa',
          eliminadoEn: IsNull(),
        },
      });
      if (ocupadas >= aula.cupo) {
        throw new ReglaViolada('El aula no tiene cupo disponible', {
          cupo: aula.cupo,
          ocupadas,
        });
      }

      const matricula = new Matricula();
      matricula.id = uuidv7();
      matricula.alumnoId = datos.alumnoId;
      matricula.aulaId = datos.aulaId;
      matricula.anioLectivoId = aula.anioLectivoId;
      matricula.codigo =
        datos.codigo ??
        `MAT-${new Date().getFullYear()}-${matricula.id.slice(-8)}`;
      matricula.estado = 'activa';
      matricula.matriculadoEn = new Date().toISOString().slice(0, 10);
      matricula.retiradoEn = null;

      await repo.save(matricula);

      await this.publicador.publicar(
        evento(EVENTOS.MatriculaConfirmada, 'matricula', matricula.id, {
          alumnoId: matricula.alumnoId,
          aulaId: matricula.aulaId,
          anioLectivoId: matricula.anioLectivoId,
        }),
      );

      /* Tambien al alumno: sus cursos salen de esta matricula, y antes se
         quedaban doce horas sin el aula recien asignada. */
      await this.cache.invalidar('alumno.matriculado', {
        aula: datos.aulaId,
        anio: aula.anioLectivoId,
        alumno: datos.alumnoId,
        tablero: ID_UNICO,
      });

      return matricula;
    });
  }

  /**
   * Saca al alumno del aula: su matrícula queda **retirada**, con la fecha.
   *
   * Es la baja de verdad —deja de estar en la nómina, en los cursos y en las
   * listas de cada portal— pero no borra su historia: las notas, la
   * asistencia y los pagos siguen colgando de esa matrícula, y el alumno puede
   * volver a matricularse, que abre una nueva.
   *
   * Los cargos que aún no vencen y no tienen ningún pago se anulan: un alumno
   * que ya no está no sigue acumulando pensiones, y si vuelve, su matrícula
   * nueva genera su cronograma sin duplicar el anterior. Lo pagado, lo pagado
   * en parte y lo ya vencido se conserva: eso sí se debía.
   */
  async retirar(matriculaId: string): Promise<void> {
    await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Matricula);
      const matricula = await repo.findOne({
        where: { id: matriculaId, eliminadoEn: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!matricula) throw new NoEncontrado('la matrícula', matriculaId);
      if (!matricula.estaActiva) {
        throw new Conflicto('El alumno ya no está matriculado en esta aula');
      }

      matricula.estado = 'retirada';
      matricula.retiradoEn = new Date().toISOString().slice(0, 10);
      await repo.save(matricula);

      await gestor.query(
        `UPDATE cargos c
            SET estado = 'anulado', actualizado_en = now()
          WHERE c.matricula_id = $1
            AND c.estado = 'pendiente'
            AND c.vence_en > current_date
            AND c.eliminado_en IS NULL
            AND NOT EXISTS (
                  SELECT 1 FROM pago_aplicaciones pa WHERE pa.cargo_id = c.id
                )`,
        [matricula.id],
      );

      await this.publicador.publicar(
        evento(EVENTOS.MatriculaRetirada, 'matricula', matricula.id, {
          matriculaId: matricula.id,
          alumnoId: matricula.alumnoId,
          aulaId: matricula.aulaId,
          anioLectivoId: matricula.anioLectivoId,
        }),
      );

      await this.cache.invalidar('alumno.retirado', {
        aula: matricula.aulaId,
        anio: matricula.anioLectivoId,
        alumno: matricula.alumnoId,
        tablero: ID_UNICO,
      });
    });
  }

  /**
   * Elimina un aula.
   *
   * Solo si ya no tiene alumnos: borrarla con alumnos dentro los dejaría sin
   * aula a mitad de año. Primero se los quita —o se los traslada— y después
   * se borra. Con ella se van sus cursos asignados y su horario, que no
   * tienen sentido sin el aula; el horario se libera y el docente recupera
   * esas horas para otra sección.
   *
   * Baja lógica, como en el resto del sistema: deja de existir para todas las
   * pantallas, y las matrículas pasadas conservan a qué aula pertenecieron.
   */
  async eliminarAula(aulaId: string): Promise<void> {
    const aula = await this.uow
      .repositorio(Aula)
      .findOne({ where: { id: aulaId, eliminadoEn: IsNull() } });
    if (!aula) throw new NoEncontrado('el aula', aulaId);

    const docentes = await this.uow.ejecutar(async (gestor) => {
      const [{ alumnos }] = await gestor.query<{ alumnos: number }[]>(
        `SELECT COUNT(*)::int AS alumnos FROM matriculas
          WHERE aula_id = $1 AND estado = 'activa' AND eliminado_en IS NULL`,
        [aulaId],
      );
      if (alumnos > 0) {
        const cuantos = alumnos === 1 ? 'un alumno' : `${alumnos} alumnos`;
        throw new Conflicto(
          `El aula tiene ${cuantos} matriculado${alumnos === 1 ? '' : 's'}: quítalos del aula antes de eliminarla`,
          { alumnos },
        );
      }

      /* Un UPDATE con RETURNING devuelve las filas y la cuenta. */
      const asignaciones = await gestor.query<
        [{ id: string; curso_id: string; docente_id: string }[], number]
      >(
        `UPDATE asignaciones SET eliminado_en = now(), actualizado_en = now()
          WHERE aula_id = $1 AND eliminado_en IS NULL
          RETURNING id, curso_id, docente_id`,
        [aulaId],
      );
      const bloques = await gestor.query<
        [{ docente_id: string | null }[], number]
      >(
        `UPDATE bloques_horario SET eliminado_en = now(), actualizado_en = now()
          WHERE aula_id = $1 AND eliminado_en IS NULL
          RETURNING docente_id`,
        [aulaId],
      );
      await gestor.getRepository(Aula).softDelete({ id: aulaId });

      for (const asignacion of asignaciones[0]) {
        await this.publicador.publicar(
          evento(EVENTOS.AsignacionRetirada, 'asignacion', asignacion.id, {
            asignacionId: asignacion.id,
            aulaId,
            cursoId: asignacion.curso_id,
            docenteId: asignacion.docente_id,
          }),
        );
      }
      await this.publicador.publicar(
        evento(EVENTOS.AulaEliminada, 'aula', aulaId, {
          aulaId,
          anioLectivoId: aula.anioLectivoId,
        }),
      );

      return new Set(
        [
          ...asignaciones[0].map((a) => a.docente_id),
          ...bloques[0].map((b) => b.docente_id),
          aula.tutorDocenteId,
        ].filter((id): id is string => Boolean(id)),
      );
    });

    await this.cache.invalidar('aula.eliminada', {
      aula: aulaId,
      anio: aula.anioLectivoId,
      tablero: ID_UNICO,
    });
    for (const docente of docentes) {
      await this.cache.invalidar('asignacion.retirada', {
        aula: aulaId,
        docente,
      });
      await this.cache.invalidar('horario.docente.modificado', { docente });
    }
  }

  /**
   * Traslada a otra sección: cierra la matrícula vigente y abre la nueva.
   *
   * Es el mismo alumno que sigue en el colegio, así que lo que debe y su beca
   * se van con él. Si se quedaran en la matrícula cerrada, la familia y caja
   * dejarían de verlos —las dos miran la vigente— y la nueva volvería a emitir
   * las mismas pensiones. Los pagos hechos se quedan donde se registraron.
   */
  async trasladar(
    matriculaId: string,
    aulaDestinoId: string,
  ): Promise<Matricula> {
    return this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Matricula);
      const actual = await repo.findOne({ where: { id: matriculaId } });
      if (!actual) throw new NoEncontrado('la matrícula', matriculaId);
      if (!actual.estaActiva)
        throw new Conflicto('Esa matrícula ya no está activa');

      actual.estado = 'trasladada';
      actual.retiradoEn = new Date().toISOString().slice(0, 10);
      await repo.save(actual);

      const nueva = await this.matricular({
        alumnoId: actual.alumnoId,
        aulaId: aulaDestinoId,
      });

      await gestor.query(
        `UPDATE cargos SET matricula_id = $2, actualizado_en = now()
          WHERE matricula_id = $1
            AND estado IN ('pendiente', 'parcial', 'vencido')
            AND eliminado_en IS NULL`,
        [actual.id, nueva.id],
      );
      await gestor.query(
        `UPDATE becas_asignadas SET matricula_id = $2, actualizado_en = now()
          WHERE matricula_id = $1
            AND eliminado_en IS NULL
            AND (hasta IS NULL OR hasta >= current_date)`,
        [actual.id, nueva.id],
      );

      await this.publicador.publicar(
        evento(EVENTOS.MatriculaTrasladada, 'matricula', nueva.id, {
          alumnoId: actual.alumnoId,
          aulaOrigenId: actual.aulaId,
          aulaDestinoId,
        }),
      );

      return nueva;
    });
  }

  /** La matrícula vigente de un alumno; null si no está matriculado este año. */
  async matriculaVigente(
    alumnoId: string,
    anioLectivoId: string,
  ): Promise<Matricula | null> {
    return this.uow.repositorio(Matricula).findOne({
      where: {
        alumnoId,
        anioLectivoId,
        estado: 'activa',
        eliminadoEn: IsNull(),
      },
    });
  }

  /** El año en curso de la institución del actor. */
  async anioActivoDe(institucionId: string): Promise<string> {
    return (await this.calendario.anioActivo(institucionId)).id;
  }
}
