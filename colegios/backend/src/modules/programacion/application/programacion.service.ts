import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { CacheService } from '../../../shared/cache/cache.service';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import { asegurarUnidadesPorPeriodo } from '../../contenido/application/unidades-por-periodo';
import {
  Conflicto,
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  Asignacion,
  BloqueHorario,
  Sesion,
  type ModalidadHorario,
  type TipoBloque,
} from '../infrastructure/entities/programacion.entity';

/** Un bloque del horario tal como lo pinta el calendario semanal. */
export interface BloqueVista {
  id: string;
  diaSemana: number;
  horaInicio: string;
  horaFin: string;
  tipo: TipoBloque;
  modalidad: ModalidadHorario;
  ambiente: string | null;
  cursoNombre: string | null;
  docenteNombres: string | null;
  aulaNombre: string | null;
  asignacionId: string | null;
}

/** Un curso dictándose en un aula, con quién lo dicta. */
export interface AsignacionDeAula {
  id: string;
  cursoId: string;
  curso: string;
  area: string;
  horasSemanales: number;
  docenteId: string;
  docente: string;
}

@Injectable()
export class ProgramacionService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly publicador: Publicador,
  ) {}

  /**
   * Horario de un aula.
   *
   * De lo más leído del sistema —lo piden los alumnos, sus apoderados y el
   * tutor— y de lo que menos cambia. Es el caso donde la caché rinde más.
   */
  async horarioDeAula(aulaId: string): Promise<BloqueVista[]> {
    return this.cache.envolver({
      lectura: 'horario:aula',
      de: { aula: aulaId },
      cargar: async () => {
        const filas: {
          id: string;
          dia_semana: number;
          hora_inicio: string;
          hora_fin: string;
          tipo: TipoBloque;
          modalidad: ModalidadHorario;
          ambiente: string | null;
          curso_nombre: string | null;
          docente_nombres: string | null;
          aula_nombre: string;
          asignacion_id: string | null;
        }[] = await this.bd.consultar(
          `SELECT b.id, b.dia_semana, b.hora_inicio, b.hora_fin, b.tipo, b.modalidad, b.ambiente,
                  c.nombre AS curso_nombre,
                  (u.nombres || ' ' || u.apellidos) AS docente_nombres,
                  (g.nombre || ' ' || au.letra) AS aula_nombre,
                  b.asignacion_id
             FROM bloques_horario b
             LEFT JOIN asignaciones a ON a.id = b.asignacion_id
             LEFT JOIN cursos c       ON c.id = a.curso_id
             LEFT JOIN docentes d     ON d.id = a.docente_id
             LEFT JOIN usuarios u     ON u.id = d.usuario_id
             JOIN aulas au            ON au.id = b.aula_id
             JOIN grados g            ON g.id = au.grado_id
            WHERE b.aula_id = $1 AND b.eliminado_en IS NULL
            ORDER BY b.dia_semana, b.hora_inicio`,
          [aulaId],
        );

        return filas.map((f) => ({
          id: f.id,
          diaSemana: f.dia_semana,
          horaInicio: f.hora_inicio,
          horaFin: f.hora_fin,
          tipo: f.tipo,
          modalidad: f.modalidad,
          ambiente: f.ambiente,
          cursoNombre: f.curso_nombre,
          docenteNombres: f.docente_nombres,
          aulaNombre: f.aula_nombre,
          asignacionId: f.asignacion_id,
        }));
      },
    });
  }

  /**
   * Aula del alumno en el año activo.
   *
   * El horario de un alumno es el de su aula: en secundaria peruana la sección
   * es fija y son los docentes quienes rotan, así que no hay un horario
   * individual que construir.
   */
  async horarioDeAlumno(alumnoId: string): Promise<BloqueVista[]> {
    const fila = await this.bd.uno<{ aula_id: string }>(
      `SELECT m.aula_id
         FROM matriculas m
         JOIN anios_lectivos a ON a.id = m.anio_lectivo_id
        WHERE m.alumno_id = $1
          AND m.estado = 'activa'
          AND m.eliminado_en IS NULL
          AND a.estado = 'activo'
        LIMIT 1`,
      [alumnoId],
    );

    const aula = fila?.aula_id;
    return aula ? this.horarioDeAula(aula) : [];
  }

  async horarioDeDocente(docenteId: string): Promise<BloqueVista[]> {
    return this.cache.envolver({
      lectura: 'horario:docente',
      de: { docente: docenteId },
      cargar: async () => {
        const filas: {
          id: string;
          dia_semana: number;
          hora_inicio: string;
          hora_fin: string;
          tipo: TipoBloque;
          modalidad: ModalidadHorario;
          ambiente: string | null;
          curso_nombre: string | null;
          aula: string;
          docente_nombres: string | null;
          asignacion_id: string | null;
        }[] = await this.bd.consultar(
          `SELECT b.id, b.dia_semana, b.hora_inicio, b.hora_fin, b.tipo, b.modalidad, b.ambiente,
                  c.nombre AS curso_nombre,
                  (g.nombre || ' ' || au.letra) AS aula,
                  (u.nombres || ' ' || u.apellidos) AS docente_nombres,
                  b.asignacion_id
             FROM bloques_horario b
             LEFT JOIN asignaciones a ON a.id = b.asignacion_id
             LEFT JOIN cursos c       ON c.id = a.curso_id
             LEFT JOIN docentes d     ON d.id = a.docente_id
             LEFT JOIN usuarios u     ON u.id = d.usuario_id
             JOIN aulas au            ON au.id = b.aula_id
             JOIN grados g            ON g.id = au.grado_id
            WHERE b.eliminado_en IS NULL
              AND (
                b.docente_id = $1
                OR a.docente_id = $1
                OR (
                  b.tipo IN ('receso', 'almuerzo')
                  AND EXISTS (
                    SELECT 1
                      FROM asignaciones propias
                     WHERE propias.aula_id = b.aula_id
                       AND propias.docente_id = $1
                       AND propias.eliminado_en IS NULL
                  )
                )
              )
            ORDER BY b.dia_semana, b.hora_inicio`,
          [docenteId],
        );

        return filas.map((f) => ({
          id: f.id,
          diaSemana: f.dia_semana,
          horaInicio: f.hora_inicio,
          horaFin: f.hora_fin,
          tipo: f.tipo,
          modalidad: f.modalidad,
          ambiente: f.ambiente,
          cursoNombre: f.curso_nombre,
          docenteNombres: f.docente_nombres,
          aulaNombre: f.aula,
          asignacionId: f.asignacion_id,
        }));
      },
    });
  }

  /** Las asignaciones que dicta un docente: alimenta «mis clases». */
  async asignacionesDeDocente(docenteId: string): Promise<
    {
      id: string;
      cursoId: string;
      cursoNombre: string;
      aula: string;
      alumnos: number;
    }[]
  > {
    const filas: {
      id: string;
      curso_id: string;
      curso_nombre: string;
      aula: string;
      alumnos: string;
    }[] = await this.bd.consultar(
      `SELECT a.id, c.id AS curso_id, c.nombre AS curso_nombre,
                (g.nombre || ' ' || au.letra) AS aula,
                COUNT(m.id) FILTER (WHERE m.estado = 'activa') AS alumnos
           FROM asignaciones a
           JOIN cursos c ON c.id = a.curso_id
           JOIN aulas au ON au.id = a.aula_id
           JOIN grados g ON g.id = au.grado_id
           JOIN anios_lectivos al ON al.id = a.anio_lectivo_id AND al.estado = 'activo'
           LEFT JOIN matriculas m ON m.aula_id = au.id AND m.eliminado_en IS NULL
          WHERE a.docente_id = $1 AND a.eliminado_en IS NULL
          GROUP BY a.id, c.id, c.nombre, g.nombre, au.letra
          ORDER BY g.nombre, au.letra, c.nombre`,
      [docenteId],
    );

    return filas.map((f) => ({
      id: f.id,
      cursoId: f.curso_id,
      cursoNombre: f.curso_nombre,
      aula: f.aula,
      alumnos: Number(f.alumnos),
    }));
  }

  /** Asigna un docente a un curso de una sección. */
  async asignar(datos: {
    cursoId: string;
    aulaId: string;
    docenteId: string;
    anioLectivoId: string;
  }): Promise<Asignacion> {
    return this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Asignacion);

      /* Curso, aula y año son únicos en la tabla, contando las asignaciones
         retiradas: la baja es lógica. Volver a poner un curso que se quitó
         insertaba otra fila y chocaba con la única, así que un curso retirado
         no se podía volver a asignar nunca. Ahora se revive la misma fila, con
         el docente elegido: vuelven también su material y sus notas, que
         colgaban de ella. */
      const previa = await repo.findOne({
        where: {
          cursoId: datos.cursoId,
          aulaId: datos.aulaId,
          anioLectivoId: datos.anioLectivoId,
        },
        withDeleted: true,
      });
      if (previa && !previa.eliminadoEn) {
        throw new Conflicto('El aula ya tiene asignado ese curso');
      }

      let asignacion: Asignacion;
      if (previa) {
        /* `restore` y no `save`: la columna de baja es la del borrado lógico
           de TypeORM, y un `save` con `null` no siempre la limpia. */
        await repo.restore(previa.id);
        await repo.update(previa.id, { docenteId: datos.docenteId });
        previa.docenteId = datos.docenteId;
        previa.eliminadoEn = null;
        asignacion = previa;
      } else {
        asignacion = new Asignacion();
        asignacion.id = uuidv7();
        asignacion.cursoId = datos.cursoId;
        asignacion.aulaId = datos.aulaId;
        asignacion.anioLectivoId = datos.anioLectivoId;
        asignacion.docenteId = datos.docenteId;
        await repo.save(asignacion);
      }

      /* El temario nace con una sección por periodo del año: el docente
         entra y ya tiene sus bimestres, solo les pone título. Un curso que
         vuelve conserva las suyas y recibe solo las que le falten. */
      const secciones = await asegurarUnidadesPorPeriodo(gestor, {
        asignacionId: asignacion.id,
      });
      for (const { unidadId, asignacionId } of secciones) {
        await this.publicador.publicar(
          evento(EVENTOS.ContenidoUnidadCreada, 'unidad', unidadId, {
            unidadId,
            asignacionId,
          }),
        );
      }

      await this.publicador.publicar(
        evento(EVENTOS.AsignacionCreada, 'asignacion', asignacion.id, {
          asignacionId: asignacion.id,
          aulaId: asignacion.aulaId,
          cursoId: asignacion.cursoId,
          docenteId: asignacion.docenteId,
        }),
      );
      await this.cache.invalidar('asignacion.creada', {
        aula: datos.aulaId,
        docente: datos.docenteId,
      });
      return asignacion;
    });
  }

  /**
   * Añade un bloque al horario.
   *
   * No comprueba el cruce: lo hace la base con el `EXCLUDE`, y el filtro de
   * excepciones traduce ese rechazo a «el horario se cruza con otro ya
   * asignado». Comprobarlo aquí además sería una carrera: entre la lectura y
   * la escritura otro podría colocar el suyo.
   */
  /**
   * Cambia un bloque del horario de sitio, de hora o de curso.
   *
   * El docente se vuelve a resolver desde la asignación en vez de aceptarlo
   * del cliente: la columna está en la fila solo porque la restricción de
   * solapes la necesita ahí, y dejar que llegue de fuera permitiría marcar
   * como ocupado a un docente que no dicta ese curso.
   */
  async editarBloque(
    bloqueId: string,
    cambios: {
      asignacionId?: string | null;
      diaSemana?: number;
      horaInicio?: string;
      horaFin?: string;
      tipo?: TipoBloque;
      modalidad?: ModalidadHorario;
      ambiente?: string | null;
    },
  ): Promise<BloqueHorario> {
    return this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(BloqueHorario);
      const bloque = await repo.findOne({
        where: { id: bloqueId, eliminadoEn: IsNull() },
      });
      if (!bloque) throw new NoEncontrado('el bloque', bloqueId);
      const docenteAnteriorId = bloque.docenteId;

      if (cambios.asignacionId !== undefined) {
        bloque.asignacionId = cambios.asignacionId;
        bloque.docenteId = null;

        if (cambios.asignacionId) {
          const asignacion = await gestor
            .getRepository(Asignacion)
            .findOne({ where: { id: cambios.asignacionId } });
          if (!asignacion)
            throw new NoEncontrado('la asignación', cambios.asignacionId);
          bloque.docenteId = asignacion.docenteId;
        }
      }

      if (cambios.diaSemana !== undefined) bloque.diaSemana = cambios.diaSemana;
      if (cambios.horaInicio !== undefined)
        bloque.horaInicio = cambios.horaInicio;
      if (cambios.horaFin !== undefined) bloque.horaFin = cambios.horaFin;
      if (cambios.tipo !== undefined) bloque.tipo = cambios.tipo;
      if (cambios.modalidad !== undefined) bloque.modalidad = cambios.modalidad;
      if (cambios.ambiente !== undefined) bloque.ambiente = cambios.ambiente;

      if (bloque.horaFin <= bloque.horaInicio) {
        throw new ReglaViolada(
          'La hora de fin tiene que ser posterior a la de inicio',
        );
      }
      await this.exigirFranjaLibre(gestor, bloque, bloque.id);

      await repo.save(bloque);

      await this.cache.invalidar('horario.modificado', { aula: bloque.aulaId });
      await this.invalidarHorariosDocentesDeAula(bloque.aulaId, [
        docenteAnteriorId,
        bloque.docenteId,
      ]);

      await this.publicador.publicar(
        evento(EVENTOS.HorarioModificado, 'aula', bloque.aulaId, {
          aulaId: bloque.aulaId,
          docenteId: bloque.docenteId,
          docenteAnteriorId,
        }),
      );

      return bloque;
    });
  }

  /**
   * Quita un bloque del horario.
   *
   * Se borra en lógico: las sesiones ya dictadas apuntan al bloque, y
   * borrarlo de verdad dejaría asistencias sin la clase a la que pertenecen.
   */
  async eliminarBloque(bloqueId: string): Promise<void> {
    await this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(BloqueHorario);
      const bloque = await repo.findOne({
        where: { id: bloqueId, eliminadoEn: IsNull() },
      });
      if (!bloque) throw new NoEncontrado('el bloque', bloqueId);

      await repo.softDelete({ id: bloqueId });

      await this.cache.invalidar('horario.modificado', { aula: bloque.aulaId });
      await this.invalidarHorariosDocentesDeAula(bloque.aulaId, [
        bloque.docenteId,
      ]);

      await this.publicador.publicar(
        evento(EVENTOS.HorarioModificado, 'aula', bloque.aulaId, {
          aulaId: bloque.aulaId,
          docenteId: bloque.docenteId,
        }),
      );
    });
  }

  async agregarBloque(datos: {
    asignacionId: string | null;
    aulaId: string;
    diaSemana: number;
    horaInicio: string;
    horaFin: string;
    tipo: TipoBloque;
    modalidad?: ModalidadHorario;
    ambiente?: string;
  }): Promise<BloqueHorario> {
    return this.uow.ejecutar(async (gestor) => {
      let docenteId: string | null = null;

      if (datos.asignacionId) {
        const asignacion = await gestor
          .getRepository(Asignacion)
          .findOne({ where: { id: datos.asignacionId } });
        if (!asignacion)
          throw new NoEncontrado('la asignación', datos.asignacionId);
        docenteId = asignacion.docenteId;
      }

      const bloque = new BloqueHorario();
      bloque.id = uuidv7();
      bloque.asignacionId = datos.asignacionId;
      bloque.aulaId = datos.aulaId;
      bloque.docenteId = docenteId;
      bloque.diaSemana = datos.diaSemana;
      bloque.horaInicio = datos.horaInicio;
      bloque.horaFin = datos.horaFin;
      bloque.tipo = datos.tipo;
      bloque.modalidad = datos.modalidad ?? 'presencial';
      bloque.ambiente = datos.ambiente ?? null;

      if (bloque.horaFin <= bloque.horaInicio) {
        throw new ReglaViolada(
          'La hora de fin tiene que ser posterior a la de inicio',
        );
      }
      await this.exigirFranjaLibre(gestor, bloque, null);

      await gestor.getRepository(BloqueHorario).save(bloque);

      await this.cache.invalidar('horario.modificado', { aula: datos.aulaId });
      await this.invalidarHorariosDocentesDeAula(datos.aulaId, [docenteId]);

      await this.publicador.publicar(
        evento(EVENTOS.HorarioModificado, 'aula', datos.aulaId, {
          aulaId: datos.aulaId,
          docenteId,
        }),
      );

      return bloque;
    });
  }

  /**
   * Que el aula no tenga ya otro bloque en esa franja.
   *
   * La base solo impedía que un docente o un ambiente estuvieran en dos sitios
   * a la vez; dos bloques de la misma sección cruzados —una clase encima de
   * otra, o encima del receso— pasaban. El editor ya lo evita en el
   * navegador; esto cubre a dos personas editando a la vez o una pantalla
   * desactualizada.
   *
   * Sigue la convención del editor: recesos y almuerzos valen para toda la
   * semana (se guardan en un solo día), así que una clase choca con una pausa
   * de cualquier día. Dos clases, o dos pausas, solo chocan el mismo día. El
   * cerrojo por aula serializa las altas simultáneas, que si no se verían
   * libres una a la otra.
   */
  private async exigirFranjaLibre(
    gestor: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
    bloque: Pick<
      BloqueHorario,
      'aulaId' | 'diaSemana' | 'horaInicio' | 'horaFin' | 'tipo'
    >,
    excluirId: string | null,
  ): Promise<void> {
    await gestor.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
      `horario:aula:${bloque.aulaId}`,
    ]);
    const cruces = (await gestor.query(
      `SELECT 1 FROM bloques_horario
        WHERE aula_id = $1
          AND eliminado_en IS NULL
          AND ($6::uuid IS NULL OR id <> $6::uuid)
          AND hora_inicio < $4::time
          AND hora_fin > $3::time
          AND (dia_semana = $2 OR (tipo <> 'clase') <> ($5::text <> 'clase'))
        LIMIT 1`,
      [
        bloque.aulaId,
        bloque.diaSemana,
        bloque.horaInicio,
        bloque.horaFin,
        bloque.tipo,
        excluirId,
      ],
    )) as unknown[];
    if (cruces.length > 0) {
      throw new Conflicto('Ese horario se cruza con otro bloque del aula');
    }
  }

  /**
   * Un receso o almuerzo no tiene docente propio, pero sí afecta el horario
   * de cada docente que dicta en la sección. Invalidar el conjunto de una vez
   * evita que una respuesta Redis antigua oculte la pausa hasta su TTL.
   */
  private async invalidarHorariosDocentesDeAula(
    aulaId: string,
    adicionales: readonly (string | null)[] = [],
  ): Promise<void> {
    const filas = await this.bd.consultar<{ docente_id: string }>(
      `SELECT DISTINCT docente_id
         FROM asignaciones
        WHERE aula_id = $1 AND eliminado_en IS NULL`,
      [aulaId],
    );
    const docentes = new Set<string>([
      ...filas.map((fila) => fila.docente_id),
      ...adicionales.filter((id): id is string => typeof id === 'string'),
    ]);

    await Promise.all(
      [...docentes].map((docente) =>
        this.cache.invalidar('horario.docente.modificado', { docente }),
      ),
    );
  }

  /** Crea o recupera la sesión de una asignación en una fecha. */
  async sesionDelDia(asignacionId: string, fecha: string): Promise<Sesion> {
    return this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Sesion);
      const existente = await repo.findOne({
        where: { asignacionId, fecha, eliminadoEn: IsNull() },
      });
      if (existente) return existente;

      const sesion = new Sesion();
      sesion.id = uuidv7();
      sesion.asignacionId = asignacionId;
      sesion.bloqueHorarioId = null;
      sesion.fecha = fecha;
      sesion.tema = null;
      sesion.estado = 'programada';

      await repo.save(sesion);
      return sesion;
    });
  }

  /**
   * Los cursos que se dictan en un aula, con su docente.
   *
   * Es la vista que necesita administración: un aula no «tiene» los cursos de
   * su grado, tiene los que alguien dicta ahí. La diferencia se nota en cuanto
   * hay dos secciones del mismo grado con docentes distintos.
   *
   * Se cachea por versión del aula: cambia al asignar o retirar un curso, y
   * esas dos operaciones ya invalidan esa versión.
   */
  async asignacionesDeAula(aulaId: string): Promise<AsignacionDeAula[]> {
    return this.cache.envolver({
      lectura: 'horario:asignaciones-aula',
      de: { aula: aulaId },
      cargar: async () => {
        const filas = await this.bd.consultar<{
          id: string;
          curso_id: string;
          curso: string;
          area: string;
          horas: number;
          docente_id: string;
          docente: string;
        }>(
          `SELECT a.id, c.id AS curso_id, c.nombre AS curso,
                  ar.nombre AS area, c.horas_semanales AS horas,
                  d.id AS docente_id,
                  (u.nombres || ' ' || u.apellidos) AS docente
             FROM asignaciones a
             JOIN cursos c    ON c.id = a.curso_id
             JOIN areas ar    ON ar.id = c.area_id
             JOIN docentes d  ON d.id = a.docente_id
             JOIN usuarios u  ON u.id = d.usuario_id
             JOIN anios_lectivos al ON al.id = a.anio_lectivo_id
                                   AND al.estado = 'activo'
            WHERE a.aula_id = $1 AND a.eliminado_en IS NULL
            ORDER BY ar.orden, c.nombre`,
          [aulaId],
        );

        return filas.map((f) => ({
          id: f.id,
          cursoId: f.curso_id,
          curso: f.curso,
          area: f.area,
          horasSemanales: f.horas,
          docenteId: f.docente_id,
          docente: f.docente,
        }));
      },
    });
  }

  /**
   * Retira un curso de un aula.
   *
   * Borrado lógico: las notas y las actividades del curso cuelgan de la
   * asignación, y borrarla de verdad se llevaría por delante el trabajo del
   * año. Retirada deja de aparecer y lo dictado sigue ahí.
   */
  /**
   * Cambia quién dicta un curso en un aula.
   *
   * Actualiza la asignación en vez de retirarla y crear otra, y no es un
   * detalle: de su id cuelgan las actividades, las entregas, las notas y el
   * temario. Una asignación nueva los dejaría huérfanos y el docente nuevo
   * empezaría con el curso vacío.
   *
   * Los bloques del horario guardan el docente en su propia columna —la usa
   * la restricción que impide que alguien dé dos clases a la vez—, así que se
   * mueven con él. Si el nuevo ya tiene clase a esa hora, la base rechaza el
   * cambio y el filtro de excepciones lo traduce a «el horario se cruza», que
   * es lo correcto: no se le puede dar un curso a quien está ocupado.
   *
   * El evento lleva el docente anterior: con él, el canal en vivo avisa a los
   * dos, y el curso desaparece del portal de uno y aparece en el del otro.
   */
  async reasignarDocente(
    asignacionId: string,
    docenteId: string,
  ): Promise<Asignacion> {
    const asignacion = await this.uow
      .repositorio(Asignacion)
      .findOne({ where: { id: asignacionId, eliminadoEn: IsNull() } });
    if (!asignacion) throw new NoEncontrado('la asignación', asignacionId);

    const anterior = asignacion.docenteId;
    if (anterior === docenteId) return asignacion;

    const docente = await this.bd.uno<{ id: string }>(
      'SELECT id FROM docentes WHERE id = $1 AND eliminado_en IS NULL',
      [docenteId],
    );
    if (!docente) throw new NoEncontrado('el docente', docenteId);

    const reasignada = await this.uow.ejecutar(async (gestor) => {
      asignacion.docenteId = docenteId;
      await gestor.getRepository(Asignacion).save(asignacion);
      await gestor
        .getRepository(BloqueHorario)
        .update({ asignacionId, eliminadoEn: IsNull() }, { docenteId });

      await this.publicador.publicar(
        evento(EVENTOS.AsignacionReasignada, 'asignacion', asignacionId, {
          asignacionId,
          aulaId: asignacion.aulaId,
          cursoId: asignacion.cursoId,
          docenteId,
          docenteAnteriorId: anterior,
        }),
      );
      return asignacion;
    });

    for (const docente of [anterior, docenteId]) {
      await this.cache.invalidar('asignacion.reasignada', {
        aula: asignacion.aulaId,
        docente,
      });
    }
    return reasignada;
  }

  async retirarAsignacion(asignacionId: string): Promise<void> {
    const asignacion = await this.uow
      .repositorio(Asignacion)
      .findOne({ where: { id: asignacionId } });

    if (!asignacion) throw new NoEncontrado('la asignación', asignacionId);

    await this.uow.ejecutar(async (gestor) => {
      await gestor.getRepository(Asignacion).softDelete({ id: asignacionId });
      await this.publicador.publicar(
        evento(EVENTOS.AsignacionRetirada, 'asignacion', asignacionId, {
          asignacionId,
          aulaId: asignacion.aulaId,
          cursoId: asignacion.cursoId,
          docenteId: asignacion.docenteId,
        }),
      );
    });

    await this.cache.invalidar('asignacion.retirada', {
      aula: asignacion.aulaId,
      docente: asignacion.docenteId,
    });
  }

  /**
   * Los cursos de un alumno: los que se dictan en su aula.
   *
   * Sale de la matrícula y la asignación, no del horario. La diferencia
   * importa: un curso recién asignado todavía no tiene bloques en el
   * calendario, y derivarlo del horario dejaba al alumno sin ver un curso que
   * ya le habían puesto. El horario dice *cuándo*, no *qué*.
   *
   * Trae el docente porque es lo primero que se pregunta de un curso, y
   * pedirlo aparte serían tantas llamadas como cursos tenga.
   */
  async cursosDeAlumno(alumnoId: string): Promise<AsignacionDeAula[]> {
    /*
     * El aula se resuelve antes de componer la clave, y no es un rodeo: sus
     * cursos cambian por dos motivos —que lo cambien a el de aula, o que al
     * aula le asignen un curso— y el segundo no pasa por el alumno. Con el
     * contador del aula en la clave, asignar un curso alcanza de una sola
     * escritura a todos los matriculados, sin recorrer la nomina.
     */
    const matricula = await this.bd.uno<{ aula_id: string }>(
      `SELECT aula_id
         FROM matriculas
        WHERE alumno_id = $1 AND estado = 'activa' AND eliminado_en IS NULL
        LIMIT 1`,
      [alumnoId],
    );
    if (!matricula) return [];

    return this.cache.envolver({
      lectura: 'horario:cursos-alumno',
      de: { alumno: alumnoId, aula: matricula.aula_id },
      cargar: async () => {
        const filas = await this.bd.consultar<{
          id: string;
          curso_id: string;
          curso: string;
          area: string;
          horas: number;
          docente_id: string;
          docente: string;
        }>(
          `SELECT a.id, c.id AS curso_id, c.nombre AS curso,
                  ar.nombre AS area, c.horas_semanales AS horas,
                  d.id AS docente_id,
                  (u.nombres || ' ' || u.apellidos) AS docente
             FROM matriculas m
             JOIN asignaciones a ON a.aula_id = m.aula_id
                                AND a.eliminado_en IS NULL
             JOIN cursos c    ON c.id = a.curso_id
             JOIN areas ar    ON ar.id = c.area_id
             JOIN docentes d  ON d.id = a.docente_id
             JOIN usuarios u  ON u.id = d.usuario_id
             JOIN anios_lectivos al ON al.id = a.anio_lectivo_id
                                   AND al.estado = 'activo'
            WHERE m.alumno_id = $1
              AND m.estado = 'activa'
              AND m.eliminado_en IS NULL
            ORDER BY ar.orden, c.nombre`,
          [alumnoId],
        );

        return filas.map((f) => ({
          id: f.id,
          cursoId: f.curso_id,
          curso: f.curso,
          area: f.area,
          horasSemanales: f.horas,
          docenteId: f.docente_id,
          docente: f.docente,
        }));
      },
    });
  }
}
