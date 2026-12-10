import { Inject, Injectable } from '@nestjs/common';
import { In, IsNull } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { CacheService } from '../../../shared/cache/cache.service';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import { administra } from '../../../shared/autorizacion/actor';
import {
  Conflicto,
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import { Entrega } from '../../entregas/infrastructure/entities/entrega.entity';
import { Actividad } from '../../actividades/infrastructure/entities/actividad.entity';
import { gruposDeTarea } from '../../actividades/application/grupos-de-tarea';
import { Asignacion } from '../../programacion/infrastructure/entities/programacion.entity';
import { Periodo } from '../../institucion/infrastructure/entities/periodo.entity';
import { ID_UNICO } from '../../../shared/cache/claves';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { OtpService } from '../../../shared/correo/otp.service';
import {
  Calificacion,
  CalificacionCriterio,
  NOTA_MAXIMA,
  logroDe,
} from '../infrastructure/entities/calificacion.entity';

export interface NotaDeCriterio {
  actividadCriterioId: string;
  nota: number;
  comentario?: string;
}

/** Un criterio con la nota que lleva; `null` es «sin registrar», no cero. */
export interface CriterioNota {
  id: string;
  descripcion: string;
  nota: number | null;
  /**
   * Cuándo se puso la nota que se ve (ISO), o null si no hay. Es la de la
   * nota manual si la hay —es la que manda— y si no, la corrección más
   * reciente que alimenta el criterio. Ordena «Últimas calificadas».
   */
  calificadoEn?: string | null;
}

export interface CompetenciaDetalle {
  id: string;
  descripcion: string;
  criterios: CriterioNota[];
  /**
   * Es el bloque de tareas calificadas y no una competencia del curso: sus
   * «criterios» son las tareas. Solo aparece cuando cuentan para el promedio.
   */
  tareas?: boolean;
}

export interface FilaMatriz {
  alumnoId: string;
  nombre: string;
  codigo: string;
  /** Foto privada (`/archivos/<id>`); el portal la baja autenticado. */
  avatarUrl: string | null;
  /** Nota por id de criterio; `null` es «sin registrar». */
  notas: Record<string, number | null>;
  /** Nota por id de tarea calificada; `null` es que todavía no se calificó. */
  notasTareas: Record<string, number | null>;
  /** Promedio oficial del curso en el periodo, tal cual quedó en `notas_periodo`. */
  promedioOficial: number | null;
  /** Nivel de logro oficial (AD/A/B/C) asociado a `promedioOficial`. */
  logroOficial: string | null;
}

/** Las tareas calificadas de la sección en el periodo, y si cuentan. */
export interface TareasDeMatriz {
  /** Si cuentan para el promedio del curso; lo decide el docente. */
  incluidas: boolean;
  actividades: { id: string; titulo: string }[];
}

export interface MatrizSeccion {
  competencias: CompetenciaDetalle[];
  alumnos: FilaMatriz[];
  tareas: TareasDeMatriz;
}

/**
 * Las tareas que pueden contar para el promedio, sobre la actividad `a`:
 * calificadas, publicadas y vigentes, y sin criterios de rúbrica. Las que
 * evalúan criterios ya cuentan por ellos; sumarlas otra vez las contaría dos
 * veces. Es la misma condición en la matriz, el promedio y el detalle del
 * alumno: si una de las tres usara otra, las vistas dejarían de cuadrar.
 */
const ES_TAREA_PROMEDIABLE = `a.tipo = 'tarea_calificada'
  AND a.publicada_en IS NOT NULL
  AND a.eliminado_en IS NULL
  AND NOT EXISTS (SELECT 1 FROM actividad_criterios acr
                   WHERE acr.actividad_id = a.id AND acr.eliminado_en IS NULL)`;

/** Cómo se llama el bloque de tareas en las tablas y en la libreta. */
const BLOQUE_TAREAS = 'Tareas calificadas';

/** Lo que un alumno sacó en una actividad concreta. */
export interface NotaDeActividad {
  actividadId: string;
  titulo: string;
  tipo: string;
  cierraEn: string | null;
  /** En qué punto está su entrega; `pendiente` es que no entregó. */
  estado: string;
  /** La nota puesta, o null si todavía no se corrigió. */
  nota: number | null;
}

/** El desglose de un curso: sus competencias con el detalle de cada criterio. */
export interface DetalleCurso {
  cursoId: string;
  cursoNombre: string;
  areaNombre: string;
  competencias: CompetenciaDetalle[];
}

@Injectable()
export class CalificacionService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly cache: CacheService,
    private readonly publicador: Publicador,
    private readonly otp: OtpService,
  ) {}

  /** Solicita el segundo factor antes de guardar notas manuales del docente. */
  async solicitarConfirmacionNotas(
    actor: Actor,
    ip: string | null,
  ): Promise<void> {
    if (!actor.docenteId)
      throw new SinPermiso(
        'Solo un docente puede confirmar el guardado de notas',
      );
    const [usuario] = await this.bd.consultar<{
      email: string;
      nombres: string;
    }>(
      `SELECT email::text AS email, nombres
         FROM usuarios
        WHERE id = $1 AND estado = 'activo' AND eliminado_en IS NULL`,
      [actor.usuarioId],
    );
    if (!usuario)
      throw new SinPermiso('Tu cuenta no está disponible para confirmar notas');
    await this.otp.emitir({
      destinatario: usuario.email,
      nombre: usuario.nombres,
      proposito: 'confirmar-notas',
      sujeto: actor.usuarioId,
      ip,
      institucionId: actor.institucionId,
    });
  }

  async verificarConfirmacionNotas(
    actor: Actor,
    codigo: string,
    asignacionId: string,
    periodoId: string,
  ): Promise<{ autorizacion: string }> {
    if (!actor.docenteId)
      throw new SinPermiso(
        'Solo un docente puede confirmar el guardado de notas',
      );
    return {
      autorizacion: await this.otp.autorizarGuardadoDeNotas(
        actor.usuarioId,
        codigo,
        asignacionId,
        periodoId,
      ),
    };
  }

  async registrarNotaManual(
    datos: {
      asignacionId: string;
      alumnoId: string;
      criterioId: string;
      periodoId: string;
      nota: number;
      autorizacionOtp?: string;
    },
    actor: Actor,
  ): Promise<void> {
    const esAdministracion = administra(actor, 'notas', 'aulas', 'cursos');
    if (!esAdministracion && !actor.docenteId) {
      throw new SinPermiso('Tu cuenta no puede registrar notas');
    }
    if (!esAdministracion) {
      await this.otp.exigirAutorizacionDeNotas(
        actor.usuarioId,
        datos.autorizacionOtp,
        datos.asignacionId,
        datos.periodoId,
      );
    }
    await this.uow.ejecutar(async (gestor) => {
      const [fila] = await gestor.query<
        { id: string; curso_id: string; docente_id: string }[]
      >(
        `SELECT m.id, a.curso_id, a.docente_id FROM asignaciones a JOIN matriculas m ON m.aula_id=a.aula_id AND m.alumno_id=$2 AND m.estado='activa' AND m.eliminado_en IS NULL JOIN criterios c ON c.id=$3 JOIN competencias co ON co.id=c.competencia_id AND co.curso_id=a.curso_id WHERE a.id=$1 AND a.eliminado_en IS NULL`,
        [datos.asignacionId, datos.alumnoId, datos.criterioId],
      );
      if (!fila)
        throw new ReglaViolada('El alumno o criterio no corresponde al aula');

      /* Un docente solo carga notas de lo suyo; administración puede pisar
         cualquier asignación, que es justo la excepción que la justifica. */
      if (!esAdministracion && fila.docente_id !== actor.docenteId) {
        throw new SinPermiso('No dictas esa asignación');
      }

      const periodo = await gestor
        .getRepository(Periodo)
        .findOne({ where: { id: datos.periodoId } });
      if (!periodo || periodo.cerradoEn)
        throw new ReglaViolada('El periodo no admite cambios');

      /* El docente sube la nota una sola vez: ya puesta, solo administración
         la puede corregir. Se revisa la nota vigente —manual o de rúbrica,
         la misma fórmula que arma la matriz— y no solo la tabla de
         overrides, porque una nota que ya salió de calificar una entrega es
         igual de «ya puesta» que una cargada a mano. */
      if (!esAdministracion) {
        const [vigente] = await gestor.query<{ nota: string | null }[]>(
          `SELECT COALESCE(nm.nota, AVG(cc.nota)) AS nota
             FROM criterios cri
             LEFT JOIN actividad_criterios ac ON ac.criterio_id = cri.id AND ac.eliminado_en IS NULL
             LEFT JOIN actividades act ON act.id = ac.actividad_id AND act.asignacion_id = $1 AND act.periodo_id = $2 AND act.eliminado_en IS NULL
             LEFT JOIN entregas e ON e.actividad_id = act.id AND e.alumno_id = $3 AND e.eliminado_en IS NULL
             LEFT JOIN calificaciones cal ON cal.entrega_id = e.id AND cal.eliminado_en IS NULL
             LEFT JOIN calificacion_criterios cc ON cc.calificacion_id = cal.id AND cc.actividad_criterio_id = ac.id AND cc.eliminado_en IS NULL
             LEFT JOIN notas_manuales_criterio nm ON nm.matricula_id = $4 AND nm.criterio_id = cri.id AND nm.periodo_id = $2 AND nm.eliminado_en IS NULL
            WHERE cri.id = $5
            GROUP BY nm.nota`,
          [
            datos.asignacionId,
            datos.periodoId,
            datos.alumnoId,
            fila.id,
            datos.criterioId,
          ],
        );
        if (vigente && vigente.nota !== null) {
          throw new Conflicto(
            'Esa nota ya está registrada; solo administración puede modificarla',
          );
        }
      }

      await gestor.query(
        `INSERT INTO notas_manuales_criterio(id,matricula_id,criterio_id,periodo_id,nota) VALUES($1,$2,$3,$4,$5) ON CONFLICT(matricula_id,criterio_id,periodo_id) DO UPDATE SET nota=EXCLUDED.nota,actualizado_en=now(),eliminado_en=NULL`,
        [uuidv7(), fila.id, datos.criterioId, datos.periodoId, datos.nota],
      );
      /* La misma señal que emite una corrección docente mantiene la libreta
         oficial, la matriz del docente y el portal del alumno en sincronía. */
      await this.publicador.publicar(
        evento(EVENTOS.EntregaCalificada, 'nota_manual', fila.id, {
          alumnoId: datos.alumnoId,
          cursoId: fila.curso_id,
          periodoId: datos.periodoId,
          asignacionId: datos.asignacionId,
          titulo: 'Calificación actualizada',
          nota: datos.nota,
        }),
      );
    });
  }

  /**
   * Borra la nota manual de un criterio y deja la celda tal como estaba antes
   * de ponerla: en blanco, o con lo que haya salido de calificar una entrega
   * si es que la hay debajo. Solo administración la usa —es lo simétrico de
   * poder editar cualquier nota— y por eso no pasa por el mismo camino que
   * habilita al docente a escribir una vez sobre una celda vacía.
   *
   * No emite `EntregaCalificada`: ese evento genera el aviso «Nota
   * disponible» al alumno y su familia, y borrar una nota no es una nota
   * disponible. En su lugar se recalcula el consolidado directamente, que es
   * lo único que hace falta para que las tres vistas dejen de mostrar un
   * promedio que ya no tiene con qué sostenerse.
   */
  async borrarNotaManual(
    datos: {
      asignacionId: string;
      alumnoId: string;
      criterioId: string;
      periodoId: string;
    },
    actor: Actor,
  ): Promise<void> {
    if (!administra(actor, 'notas', 'aulas', 'cursos'))
      throw new SinPermiso('Solo administración puede borrar una nota');

    const fila = await this.uow.ejecutar(async (gestor) => {
      const [fila] = await gestor.query<{ id: string; curso_id: string }[]>(
        `SELECT m.id, a.curso_id FROM asignaciones a JOIN matriculas m ON m.aula_id=a.aula_id AND m.alumno_id=$2 AND m.estado='activa' AND m.eliminado_en IS NULL JOIN criterios c ON c.id=$3 JOIN competencias co ON co.id=c.competencia_id AND co.curso_id=a.curso_id WHERE a.id=$1 AND a.eliminado_en IS NULL`,
        [datos.asignacionId, datos.alumnoId, datos.criterioId],
      );
      if (!fila)
        throw new ReglaViolada('El alumno o criterio no corresponde al aula');

      const periodo = await gestor
        .getRepository(Periodo)
        .findOne({ where: { id: datos.periodoId } });
      if (!periodo || periodo.cerradoEn)
        throw new ReglaViolada('El periodo no admite cambios');

      await gestor.query(
        `UPDATE notas_manuales_criterio SET eliminado_en = now()
          WHERE matricula_id = $1 AND criterio_id = $2 AND periodo_id = $3 AND eliminado_en IS NULL`,
        [fila.id, datos.criterioId, datos.periodoId],
      );
      return fila;
    });

    await this.recalcularConsolidado({
      alumnoId: datos.alumnoId,
      cursoId: fila.curso_id,
      periodoId: datos.periodoId,
    });
  }

  /**
   * Califica una entrega.
   *
   * Si vienen notas por criterio, la nota final es su media ponderada por el
   * peso de la rúbrica; si no, se toma la nota directa. Calcularla aquí y no
   * en el portal evita que dos clientes distintos redondeen distinto y la
   * misma entrega acabe con dos notas según quién la mire.
   *
   * Emite `EntregaCalificada`, que es lo que recalcula el consolidado y avisa
   * al alumno y a sus apoderados.
   */
  /** Una corrección del trabajo, con una nota obligatoria por integrante. */
  async calificarGrupo(
    datos: { actividadId: string; grupoId: string; notas: { alumnoId: string; nota: number }[]; retroalimentacion?: string; criteriosCumplidos?: string[] },
    actor: Actor,
  ): Promise<void> {
    if (!actor.docenteId && !administra(actor, 'notas', 'aulas', 'cursos')) throw new SinPermiso('Tu cuenta no puede calificar entregas');
    await this.uow.ejecutar(async (gestor) => {
      /* Usa el mismo bloqueo que el envío grupal: la revisión no puede
         intercalarse con una nueva entrega del integrante que presentó. */
      await gestor.query(`SELECT id FROM actividades WHERE id = $1 FOR UPDATE`, [datos.actividadId]);
      const actividad = await gestor.getRepository(Actividad).findOne({ where: { id: datos.actividadId, eliminadoEn: IsNull() } });
      if (!actividad) throw new NoEncontrado('la actividad', datos.actividadId);
      const grupo = gruposDeTarea(actividad.consigna)?.find((g) => g.id === datos.grupoId);
      if (!grupo) throw new ReglaViolada('El grupo no existe en esta tarea');
      const asignacion = await gestor.getRepository(Asignacion).findOne({ where: { id: actividad.asignacionId } });
      if (!asignacion) throw new NoEncontrado('la asignación', actividad.asignacionId);
      if (!administra(actor, 'notas', 'aulas', 'cursos') && asignacion.docenteId !== actor.docenteId) {
        throw new SinPermiso('No dictas ese curso');
      }
      const periodo = await gestor.getRepository(Periodo).findOne({ where: { id: actividad.periodoId } });
      if (periodo?.cerradoEn) throw new ReglaViolada(`El ${periodo.nombre} está cerrado y ya no admite notas`);
      const ids = datos.notas.map((n) => n.alumnoId);
      if (ids.length !== grupo.alumnoIds.length || new Set(ids).size !== ids.length ||
          ids.some((id) => !grupo.alumnoIds.includes(id))) {
        throw new ReglaViolada('Coloca una calificación a cada integrante del grupo');
      }
      const entregas: Entrega[] = await gestor.getRepository(Entrega).find({ where: { actividadId: actividad.id, alumnoId: In(ids), eliminadoEn: IsNull() } });
      if (entregas.length !== ids.length || entregas.some((e) => !e.entregadoEn || !e.presentadoPorAlumnoId)) {
        throw new ReglaViolada('El grupo todavía no presentó la tarea');
      }
      for (const nota of datos.notas) {
        const entrega = entregas.find((e) => e.alumnoId === nota.alumnoId)!;
        const repo = gestor.getRepository(Calificacion);
        let calificacion = await repo.findOne({ where: { entregaId: entrega.id } });
        calificacion ??= new Calificacion();
        calificacion.id ??= uuidv7();
        calificacion.entregaId = entrega.id;
        calificacion.calificadoPor = actor.docenteId;
        calificacion.calificadoPorUsuarioId = actor.usuarioId;
        calificacion.nota = nota.nota.toFixed(2);
        calificacion.retroalimentacion = datos.retroalimentacion ?? null;
        calificacion.criteriosCumplidos = datos.criteriosCumplidos ?? [];
        calificacion.calificadoEn = new Date();
        await repo.save(calificacion);
        entrega.estado = 'corregida';
        await gestor.getRepository(Entrega).save(entrega);
        await this.publicador.publicar(evento(EVENTOS.EntregaCalificada, 'calificacion', calificacion.id, {
          entregaId: entrega.id, alumnoId: entrega.alumnoId, actividadId: actividad.id,
          asignacionId: actividad.asignacionId, cursoId: asignacion.cursoId,
          periodoId: actividad.periodoId, aulaId: asignacion.aulaId, nota: nota.nota, titulo: actividad.titulo,
        }));
      }
    });
  }

  async calificar(
    datos: {
      entregaId?: string;
      actividadId?: string;
      alumnoId?: string;
      nota?: number;
      retroalimentacion?: string;
      criterios?: NotaDeCriterio[];
      criteriosCumplidos?: string[];
    },
    actor: Actor,
  ): Promise<Calificacion> {
    if (!actor.docenteId && !administra(actor, 'notas', 'aulas', 'cursos')) {
      throw new SinPermiso('Tu cuenta no puede calificar entregas');
    }

    return this.uow.ejecutar(async (gestor) => {
      let entrega = datos.entregaId
        ? await gestor
            .getRepository(Entrega)
            .findOne({ where: { id: datos.entregaId, eliminadoEn: IsNull() } })
        : null;
      if (datos.entregaId && !entrega) {
        throw new NoEncontrado('la entrega', datos.entregaId);
      }

      const actividadId = entrega?.actividadId ?? datos.actividadId;
      if (!actividadId) {
        throw new ReglaViolada('Indica una entrega o la actividad y el alumno');
      }

      const actividad = await gestor
        .getRepository(Actividad)
        .findOne({ where: { id: actividadId } });
      if (!actividad) throw new NoEncontrado('la actividad', actividadId);
      if (gruposDeTarea(actividad.consigna)) {
        throw new ReglaViolada('Esta tarea se califica por grupo y requiere una nota para cada integrante');
      }

      const asignacion = await gestor
        .getRepository(Asignacion)
        .findOne({ where: { id: actividad.asignacionId } });
      if (!asignacion)
        throw new NoEncontrado('la asignación', actividad.asignacionId);
      if (
        !administra(actor, 'notas', 'aulas', 'cursos') &&
        asignacion.docenteId !== actor.docenteId
      ) {
        throw new SinPermiso('No dictas ese curso, no puedes calificarlo');
      }

      /* Un periodo cerrado no admite notas nuevas: lo que fue al acta tiene
         que ser estable. */
      const periodo = await gestor
        .getRepository(Periodo)
        .findOne({ where: { id: actividad.periodoId } });
      if (periodo?.cerradoEn) {
        throw new ReglaViolada(
          `El ${periodo.nombre} está cerrado y ya no admite notas`,
        );
      }

      /* Una nota sin entrega es una excepción exclusiva de administración.
         La fila se sigue guardando como entrega para que el modelo conserve
         una única cadena actividad → entrega → calificación y los portales
         reciban exactamente el mismo evento de actualización. */
      if (!entrega) {
        if (!administra(actor, 'notas', 'aulas', 'cursos') || !datos.alumnoId) {
          throw new SinPermiso(
            'Solo administración puede registrar una nota sin entrega',
          );
        }

        const pertenece: { id: string }[] = await gestor.query(
          `SELECT m.id
             FROM matriculas m
            WHERE m.aula_id = $1
              AND m.alumno_id = $2
              AND m.estado = 'activa'
              AND m.eliminado_en IS NULL
            LIMIT 1`,
          [asignacion.aulaId, datos.alumnoId],
        );
        if (!pertenece.length) {
          throw new ReglaViolada(
            'El alumno no pertenece al aula de esta actividad',
          );
        }

        entrega = new Entrega();
        entrega.id = uuidv7();
        entrega.actividadId = actividad.id;
        entrega.alumnoId = datos.alumnoId;
        entrega.texto = null;
        entrega.entregadoEn = null;
        entrega.estado = 'corregida';
        await gestor.getRepository(Entrega).save(entrega);
      }

      const notaFinal = this.resolverNota(datos);

      const repo = gestor.getRepository(Calificacion);
      let calificacion = await repo.findOne({
        where: { entregaId: entrega.id },
      });

      /* Recalificar actualiza la fila y vuelve a emitir el evento: el
         consolidado se rehace y se avisa otra vez. */
      calificacion ??= new Calificacion();
      calificacion.id ??= uuidv7();
      calificacion.entregaId = entrega.id;
      /* Un administrador puede corregir sin suplantar al docente. La columna
         histórica de docente queda nula en ese caso y la auditoría conserva
         siempre el usuario que ejecutó la acción. */
      calificacion.calificadoPor = actor.docenteId;
      calificacion.calificadoPorUsuarioId = actor.usuarioId;
      calificacion.nota = notaFinal.toFixed(2);
      calificacion.retroalimentacion = datos.retroalimentacion ?? null;
      calificacion.criteriosCumplidos = datos.criteriosCumplidos ?? [];
      calificacion.calificadoEn = new Date();

      await repo.save(calificacion);

      if (datos.criterios?.length) {
        const repoCriterios = gestor.getRepository(CalificacionCriterio);
        await repoCriterios.delete({ calificacionId: calificacion.id });
        await repoCriterios.save(
          datos.criterios.map((c) => {
            const fila = new CalificacionCriterio();
            fila.id = uuidv7();
            fila.calificacionId = calificacion.id;
            fila.actividadCriterioId = c.actividadCriterioId;
            fila.nota = c.nota.toFixed(2);
            fila.comentario = c.comentario ?? null;
            return fila;
          }),
        );
      }

      entrega.estado = 'corregida';
      await gestor.getRepository(Entrega).save(entrega);

      await this.publicador.publicar(
        evento(EVENTOS.EntregaCalificada, 'calificacion', calificacion.id, {
          entregaId: entrega.id,
          alumnoId: entrega.alumnoId,
          actividadId: actividad.id,
          asignacionId: actividad.asignacionId,
          cursoId: asignacion.cursoId,
          periodoId: actividad.periodoId,
          aulaId: asignacion.aulaId,
          nota: notaFinal,
          titulo: actividad.titulo,
        }),
      );

      return calificacion;
    });
  }

  /**
   * Media ponderada de los criterios, o la nota directa si no hay rúbrica.
   *
   * Los pesos se normalizan por su suma real en vez de asumir que suman 100:
   * si el docente calificó solo parte de la rúbrica, la nota sigue estando en
   * la escala correcta en lugar de salir artificialmente baja.
   */
  private resolverNota(datos: {
    nota?: number;
    criterios?: NotaDeCriterio[];
  }): number {
    if (datos.criterios?.length) {
      const suma = datos.criterios.reduce((t, c) => t + c.nota, 0);
      const nota = suma / datos.criterios.length;
      return this.acotar(nota);
    }

    if (datos.nota === undefined) {
      throw new ReglaViolada(
        'Hay que indicar una nota o las notas de la rúbrica',
      );
    }
    return this.acotar(datos.nota);
  }

  private acotar(nota: number): number {
    if (Number.isNaN(nota)) throw new ReglaViolada('La nota no es un número');
    return Math.min(Math.max(nota, 0), NOTA_MAXIMA);
  }

  /**
   * Rehace el consolidado de un alumno en un curso y periodo.
   *
   * Lo llama el consumidor de `EntregaCalificada`, no el caso de uso: así el
   * docente no espera a que se recalcule para ver que su nota se guardó.
   *
   * Es idempotente a propósito —la bandeja de salida garantiza *al menos una*
   * entrega, así que este método se va a ejecutar dos veces alguna vez— y por
   * eso recalcula desde cero en vez de acumular sobre lo que hubiera.
   */
  async recalcularConsolidado(datos: {
    alumnoId: string;
    cursoId: string;
    periodoId: string;
  }): Promise<void> {
    await this.uow.ejecutar(async (gestor) => {
      const periodo = await gestor
        .getRepository(Periodo)
        .findOne({ where: { id: datos.periodoId } });

      /* Un periodo cerrado no se recalcula, ni siquiera si llega un evento
         atrasado: la libreta ya se emitió. */
      if (periodo?.cerradoEn) return;

      const [matricula]: { id: string }[] = await gestor.query(
        `SELECT m.id
           FROM matriculas m
          WHERE m.alumno_id = $1 AND m.estado = 'activa' AND m.eliminado_en IS NULL
          ORDER BY m.creado_en DESC
          LIMIT 1`,
        [datos.alumnoId],
      );
      if (!matricula) return;

      /* Una edición administrativa es la fuente de verdad para ese criterio.
         Para los demás se conserva la media de rúbrica. Así la libreta y las
         tres vistas del portal parten de un único consolidado. */
      /* Las tareas calificadas entran como un criterio más cada una, pero
         solo si el docente decidió que cuenten (`tareas_en_promedio`). */
      const [agregado]: { promedio: string | null }[] = await gestor.query(
        `SELECT AVG(notas.nota)::numeric(4,2) AS promedio
           FROM (
             SELECT COALESCE(nm.nota, AVG(cc.nota)) AS nota
               FROM matriculas m
               JOIN asignaciones asg ON asg.aula_id = m.aula_id
                                   AND asg.curso_id = $2
                                   AND asg.eliminado_en IS NULL
               JOIN competencias comp ON comp.curso_id = asg.curso_id
                                    AND comp.eliminado_en IS NULL
               JOIN criterios cri ON cri.competencia_id = comp.id
                                AND cri.eliminado_en IS NULL
               LEFT JOIN actividad_criterios ac ON ac.criterio_id = cri.id
                                               AND ac.eliminado_en IS NULL
               LEFT JOIN actividades a ON a.id = ac.actividad_id
                                      AND a.asignacion_id = asg.id
                                      AND a.periodo_id = $3
                                      AND a.tipo <> 'tarea_libre'
                                      AND a.eliminado_en IS NULL
               LEFT JOIN entregas e ON e.actividad_id = a.id
                                   AND e.alumno_id = m.alumno_id
                                   AND e.eliminado_en IS NULL
               LEFT JOIN calificaciones cal ON cal.entrega_id = e.id
                                           AND cal.eliminado_en IS NULL
               LEFT JOIN calificacion_criterios cc ON cc.calificacion_id = cal.id
                                                  AND cc.actividad_criterio_id = ac.id
                                                  AND cc.eliminado_en IS NULL
               LEFT JOIN notas_manuales_criterio nm ON nm.matricula_id = m.id
                                                    AND nm.criterio_id = cri.id
                                                    AND nm.periodo_id = $3
                                                    AND nm.eliminado_en IS NULL
              WHERE m.id = $1
              GROUP BY cri.id, nm.nota
             UNION ALL
             SELECT cal.nota
               FROM matriculas m
               JOIN asignaciones asg ON asg.aula_id = m.aula_id
                                   AND asg.curso_id = $2
                                   AND asg.eliminado_en IS NULL
                                   AND asg.tareas_en_promedio
               JOIN actividades a ON a.asignacion_id = asg.id
                                 AND a.periodo_id = $3
                                 AND ${ES_TAREA_PROMEDIABLE}
               JOIN entregas e ON e.actividad_id = a.id
                              AND e.alumno_id = m.alumno_id
                              AND e.eliminado_en IS NULL
               JOIN calificaciones cal ON cal.entrega_id = e.id
                                      AND cal.eliminado_en IS NULL
              WHERE m.id = $1
           ) notas
          WHERE notas.nota IS NOT NULL`,
        [matricula.id, datos.cursoId, datos.periodoId],
      );

      /* Sin ningún criterio que promediar —se borraron todas las notas de
         este curso, manuales o de rúbrica— el consolidado no puede seguir
         mostrando el valor de antes: se retira, así el promedio queda en
         blanco en las tres vistas en vez de arrastrar una nota que ya no
         tiene con qué sostenerse. `nota`/`logro` no admiten NULL en la
         tabla, así que "en blanco" es directamente no tener la fila. */
      if (!agregado?.promedio) {
        await gestor.query(
          `UPDATE notas_periodo SET eliminado_en = now()
            WHERE matricula_id = $1 AND curso_id = $2 AND periodo_id = $3
              AND competencia_id IS NULL AND eliminado_en IS NULL`,
          [matricula.id, datos.cursoId, datos.periodoId],
        );
      } else {
        const nota = Number(agregado.promedio);

        await gestor.query(
          `INSERT INTO notas_periodo
             (id, matricula_id, curso_id, periodo_id, competencia_id, nota, logro, calculado_en)
           VALUES ($1, $2, $3, $4, NULL, $5, $6, now())
           ON CONFLICT (matricula_id, curso_id, periodo_id, competencia_id)
           DO UPDATE SET nota = EXCLUDED.nota,
                         logro = EXCLUDED.logro,
                         calculado_en = EXCLUDED.calculado_en,
                         actualizado_en = now(),
                         eliminado_en = NULL`,
          [
            uuidv7(),
            matricula.id,
            datos.cursoId,
            datos.periodoId,
            nota.toFixed(2),
            logroDe(nota),
          ],
        );
      }

      /* El consolidado se calcula de forma asíncrona respecto a la corrección.
         Este segundo evento hace que las libretas abiertas se refresquen cuando
         ya existe la nota oficial, no durante la pequeña ventana intermedia. */
      await this.publicador.publicar(
        evento(EVENTOS.ConsolidadoRecalculado, 'nota_periodo', matricula.id, {
          alumnoId: datos.alumnoId,
          cursoId: datos.cursoId,
          periodoId: datos.periodoId,
        }),
      );

      await this.cache.invalidar('nota.registrada', {
        alumno: datos.alumnoId,
        tablero: ID_UNICO,
      });
    });
  }

  /** La libreta de un alumno en un periodo: lo que ve la familia. */
  async libretaDe(
    alumnoId: string,
    periodoId: string,
  ): Promise<{ cursoNombre: string; nota: number; logro: string }[]> {
    const filas: { curso_nombre: string; nota: string; logro: string }[] =
      await this.bd.consultar(
        `SELECT c.nombre AS curso_nombre, np.nota, np.logro
           FROM notas_periodo np
           JOIN matriculas m ON m.id = np.matricula_id
           JOIN cursos c     ON c.id = np.curso_id
          WHERE m.alumno_id = $1
            AND np.periodo_id = $2
            AND np.competencia_id IS NULL
            AND np.eliminado_en IS NULL
          ORDER BY c.nombre`,
        [alumnoId, periodoId],
      );

    return filas.map((f) => ({
      cursoNombre: f.curso_nombre,
      nota: Number(f.nota),
      logro: f.logro,
    }));
  }

  /**
   * La matriz de una sección: cada alumno con su nota en cada criterio.
   *
   * Es lo que mira administración y lo que el docente rellena. Va en una
   * consulta porque la pantalla es una tabla: pedir la libreta de cada alumno
   * serían treinta y cinco viajes para pintar una sola vista.
   *
   * La nota de un criterio es la media de lo que se le puso en las
   * actividades que lo evalúan; `null` es «sin registrar», que no es cero.
   */
  async matrizDe(
    asignacionId: string,
    periodoId: string,
  ): Promise<MatrizSeccion> {
    const filas = await this.bd.consultar<{
      alumno_id: string;
      nombres: string;
      apellidos: string;
      codigo: string;
      avatar_url: string | null;
      competencia_id: string | null;
      competencia: string | null;
      criterio_id: string | null;
      criterio: string | null;
      nota: string | null;
      promedio_oficial: string | null;
      logro_oficial: string | null;
    }>(
      `SELECT al.id AS alumno_id, u.nombres, u.apellidos, al.codigo,
              u.avatar_url,
              comp.id AS competencia_id, comp.descripcion AS competencia,
              cri.id AS criterio_id, cri.descripcion AS criterio,
              COALESCE(nm.nota, AVG(cc.nota)) AS nota,
              np.nota AS promedio_oficial, np.logro AS logro_oficial
         FROM asignaciones asg
         JOIN matriculas m ON m.aula_id = asg.aula_id
                          AND m.estado = 'activa'
                          AND m.eliminado_en IS NULL
         JOIN alumnos al  ON al.id = m.alumno_id
         JOIN usuarios u  ON u.id = al.usuario_id
         /* LEFT: un curso sin competencias todavía tiene alumnos, y sus
            tareas calificadas se ven igual. */
         LEFT JOIN competencias comp ON comp.curso_id = asg.curso_id
                                    AND comp.eliminado_en IS NULL
         LEFT JOIN criterios cri ON cri.competencia_id = comp.id
                                AND cri.eliminado_en IS NULL
         LEFT JOIN actividad_criterios ac ON ac.criterio_id = cri.id
                                         AND ac.eliminado_en IS NULL
         LEFT JOIN actividades a ON a.id = ac.actividad_id
                                AND a.asignacion_id = asg.id
                                AND a.periodo_id = $2
                                AND a.eliminado_en IS NULL
         LEFT JOIN entregas e ON e.actividad_id = a.id
                             AND e.alumno_id = al.id
                             AND e.eliminado_en IS NULL
         LEFT JOIN calificaciones cal ON cal.entrega_id = e.id
                                     AND cal.eliminado_en IS NULL
         LEFT JOIN calificacion_criterios cc ON cc.calificacion_id = cal.id
                                            AND cc.actividad_criterio_id = ac.id
                                            AND cc.eliminado_en IS NULL
         LEFT JOIN notas_manuales_criterio nm ON nm.matricula_id = m.id
                                             AND nm.criterio_id = cri.id
                                             AND nm.periodo_id = $2
                                             AND nm.eliminado_en IS NULL
         LEFT JOIN notas_periodo np ON np.matricula_id = m.id
                                    AND np.curso_id = asg.curso_id
                                    AND np.periodo_id = $2
                                    AND np.competencia_id IS NULL
                                    AND np.eliminado_en IS NULL
        WHERE asg.id = $1 AND asg.eliminado_en IS NULL
        GROUP BY al.id, u.nombres, u.apellidos, al.codigo, u.avatar_url,
                 comp.id, comp.descripcion, comp.orden,
                 cri.id, cri.descripcion, cri.orden,
                 np.nota, np.logro, nm.nota
        ORDER BY u.apellidos, u.nombres, comp.orden, cri.orden`,
      [asignacionId, periodoId],
    );

    const competencias: CompetenciaDetalle[] = [];
    const porAlumno = new Map<string, FilaMatriz>();

    for (const f of filas) {
      /* El plan de evaluación se arma con el primer alumno: es el mismo para
         toda la sección, y repetirlo por alumno multiplicaría la respuesta. */
      let competencia = f.competencia_id
        ? competencias.find((c) => c.id === f.competencia_id)
        : undefined;
      if (!competencia && f.competencia_id) {
        competencia = {
          id: f.competencia_id,
          descripcion: f.competencia ?? '',
          criterios: [],
        };
        competencias.push(competencia);
      }
      /* Una competencia recién creada todavía no tiene criterios, y con el
         `LEFT JOIN` esa fila llega con `criterio_id` en null: es la
         competencia que hay que mostrar, no un criterio que agregar. */
      if (
        competencia &&
        f.criterio_id &&
        !competencia.criterios.some((c) => c.id === f.criterio_id)
      ) {
        competencia.criterios.push({
          id: f.criterio_id,
          descripcion: f.criterio ?? '',
          nota: null,
        });
      }

      let alumno = porAlumno.get(f.alumno_id);
      if (!alumno) {
        alumno = {
          alumnoId: f.alumno_id,
          nombre: `${f.nombres} ${f.apellidos}`,
          codigo: f.codigo,
          avatarUrl: f.avatar_url,
          notas: {},
          notasTareas: {},
          promedioOficial:
            f.promedio_oficial === null ? null : Number(f.promedio_oficial),
          logroOficial: f.logro_oficial,
        };
        porAlumno.set(f.alumno_id, alumno);
      }
      if (f.criterio_id) {
        alumno.notas[f.criterio_id] =
          f.nota === null ? null : Number(Number(f.nota).toFixed(1));
      }
    }

    const tareas = await this.tareasDeLaSeccion(asignacionId, periodoId);
    for (const alumno of porAlumno.values()) {
      alumno.notasTareas = Object.fromEntries(
        tareas.actividades.map((a) => [
          a.id,
          tareas.notas.get(alumno.alumnoId)?.get(a.id) ?? null,
        ]),
      );
    }

    return {
      competencias,
      alumnos: [...porAlumno.values()],
      tareas: { incluidas: tareas.incluidas, actividades: tareas.actividades },
    };
  }

  /**
   * Las tareas calificadas de una sección en un periodo, con la nota de cada
   * alumno, y si cuentan para el promedio.
   */
  private async tareasDeLaSeccion(
    asignacionId: string,
    periodoId: string,
  ): Promise<{
    incluidas: boolean;
    actividades: { id: string; titulo: string }[];
    notas: Map<string, Map<string, number>>;
  }> {
    const filas = await this.bd.consultar<{
      incluidas: boolean;
      actividad_id: string | null;
      titulo: string | null;
      alumno_id: string | null;
      nota: string | null;
    }>(
      `SELECT asg.tareas_en_promedio AS incluidas,
              a.id AS actividad_id, a.titulo,
              e.alumno_id, cal.nota::text AS nota
         FROM asignaciones asg
         LEFT JOIN actividades a ON a.asignacion_id = asg.id
                                AND a.periodo_id = $2
                                AND ${ES_TAREA_PROMEDIABLE}
         LEFT JOIN entregas e ON e.actividad_id = a.id
                             AND e.eliminado_en IS NULL
         LEFT JOIN calificaciones cal ON cal.entrega_id = e.id
                                     AND cal.eliminado_en IS NULL
        WHERE asg.id = $1
        ORDER BY a.cierra_en NULLS LAST, a.creado_en, a.id`,
      [asignacionId, periodoId],
    );

    const actividades: { id: string; titulo: string }[] = [];
    const notas = new Map<string, Map<string, number>>();
    for (const f of filas) {
      if (!f.actividad_id) continue;
      if (!actividades.some((a) => a.id === f.actividad_id)) {
        actividades.push({ id: f.actividad_id, titulo: f.titulo ?? '' });
      }
      if (f.alumno_id && f.nota !== null) {
        const delAlumno = notas.get(f.alumno_id) ?? new Map<string, number>();
        delAlumno.set(f.actividad_id, Number(Number(f.nota).toFixed(1)));
        notas.set(f.alumno_id, delAlumno);
      }
    }
    return { incluidas: filas[0]?.incluidas ?? false, actividades, notas };
  }

  /**
   * Decide si las tareas calificadas de una sección cuentan para el promedio
   * del curso. El promedio de toda la sección se rehace después, por evento:
   * el docente no espera a que se recalculen treinta y cinco alumnos.
   */
  async cambiarTareasEnPromedio(
    asignacionId: string,
    incluir: boolean,
  ): Promise<{ incluidas: boolean }> {
    return this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(Asignacion);
      const asignacion = await repo.findOne({
        where: { id: asignacionId, eliminadoEn: IsNull() },
      });
      if (!asignacion) throw new NoEncontrado('la asignación', asignacionId);

      if (asignacion.tareasEnPromedio !== incluir) {
        await repo.update({ id: asignacion.id }, { tareasEnPromedio: incluir });
        await this.publicador.publicar(
          evento(
            EVENTOS.TareasEnPromedioActualizadas,
            'asignacion',
            asignacion.id,
            {
              asignacionId: asignacion.id,
              cursoId: asignacion.cursoId,
              aulaId: asignacion.aulaId,
              incluidas: incluir,
            },
          ),
        );
      }
      return { incluidas: incluir };
    });
  }

  /** ¿Las tareas calificadas de esta sección cuentan para el promedio? */
  async tareasCuentan(asignacionId: string): Promise<boolean> {
    const fila = await this.bd.uno<{ incluidas: boolean }>(
      `SELECT tareas_en_promedio AS incluidas FROM asignaciones WHERE id = $1`,
      [asignacionId],
    );
    return fila?.incluidas ?? false;
  }

  /**
   * Rehace el promedio de cada alumno de una sección en los periodos que
   * siguen abiertos. Los cerrados no se tocan: su libreta ya se emitió.
   */
  async recalcularSeccion(asignacionId: string): Promise<number> {
    const filas = await this.bd.consultar<{
      alumno_id: string;
      curso_id: string;
      periodo_id: string;
    }>(
      `SELECT m.alumno_id, asg.curso_id, p.id AS periodo_id
         FROM asignaciones asg
         JOIN matriculas m ON m.aula_id = asg.aula_id
                          AND m.estado = 'activa'
                          AND m.eliminado_en IS NULL
         JOIN periodos p ON p.anio_lectivo_id = asg.anio_lectivo_id
                        AND p.eliminado_en IS NULL
                        AND p.cerrado_en IS NULL
        WHERE asg.id = $1 AND asg.eliminado_en IS NULL`,
      [asignacionId],
    );
    for (const f of filas) {
      await this.recalcularConsolidado({
        alumnoId: f.alumno_id,
        cursoId: f.curso_id,
        periodoId: f.periodo_id,
      });
    }
    return filas.length;
  }

  /**
   * Lo que un alumno lleva en cada actividad de una sección.
   *
   * La libreta responde «cómo va en el curso» y esto responde «de dónde sale
   * esa nota»: es lo que mira administración cuando una familia pregunta por
   * qué un promedio es el que es.
   *
   * Recorre las actividades y no las entregas, así que las que el alumno no
   * entregó figuran igual, en blanco: son justamente las que explican el
   * promedio.
   */
  async porActividadDe(
    alumnoId: string,
    asignacionId: string,
  ): Promise<NotaDeActividad[]> {
    const filas = await this.bd.consultar<{
      actividad_id: string;
      titulo: string;
      tipo: string;
      cierra_en: Date | null;
      estado: string | null;
      nota: string | null;
    }>(
      `SELECT a.id AS actividad_id, a.titulo, a.tipo, a.cierra_en,
              e.estado, c.nota::text AS nota
         FROM actividades a
         LEFT JOIN entregas e ON e.actividad_id = a.id
                             AND e.alumno_id = $1
                             AND e.eliminado_en IS NULL
         LEFT JOIN calificaciones c ON c.entrega_id = e.id
                                   AND c.eliminado_en IS NULL
        WHERE a.asignacion_id = $2
          AND a.publicada_en IS NOT NULL
          AND a.eliminado_en IS NULL
        ORDER BY a.cierra_en NULLS LAST, a.creado_en DESC`,
      [alumnoId, asignacionId],
    );

    return filas.map((f) => ({
      actividadId: f.actividad_id,
      titulo: f.titulo,
      tipo: f.tipo,
      cierraEn: f.cierra_en?.toISOString() ?? null,
      estado: f.estado ?? 'pendiente',
      nota: f.nota === null ? null : Number(f.nota),
    }));
  }

  /**
   * La libreta de un alumno bajada hasta el criterio, curso por curso.
   *
   * Endpoint aparte de `libretaDe` y no un parámetro suyo: quien pinta una
   * tarjeta de resumen no debe pagar el coste de una consulta que recorre toda
   * la rúbrica de todos sus cursos.
   *
   * `AVG` sobre las notas de criterio y no la nota de la actividad: el mismo
   * criterio puede evaluarse en varias tareas, y lo que interesa es cómo va en
   * ese criterio, no en cada tarea por separado.
   */
  async detalleDe(
    alumnoId: string,
    periodoId: string,
  ): Promise<DetalleCurso[]> {
    const filas = await this.bd.consultar<{
      curso_id: string;
      curso_nombre: string;
      area_nombre: string;
      competencia_id: string;
      competencia: string;
      criterio_id: string;
      criterio: string;
      nota: string | null;
      calificado_en: Date | null;
    }>(
      `SELECT cur.id           AS curso_id,
              cur.nombre       AS curso_nombre,
              ar.nombre        AS area_nombre,
              comp.id          AS competencia_id,
              comp.descripcion AS competencia,
              cri.id           AS criterio_id,
              cri.descripcion  AS criterio,
              COALESCE(nm.nota, AVG(cc.nota)) AS nota,
              -- La fecha sigue a la nota: la de la manual si es la que
              -- manda; si no, la corrección más nueva que alimenta el AVG.
              COALESCE(nm.actualizado_en,
                       MAX(cal.calificado_en) FILTER (WHERE cc.id IS NOT NULL))
                               AS calificado_en
         FROM matriculas m
         JOIN asignaciones asg ON asg.aula_id = m.aula_id
                              AND asg.eliminado_en IS NULL
         JOIN cursos cur       ON cur.id = asg.curso_id
         JOIN areas ar         ON ar.id = cur.area_id
         JOIN competencias comp ON comp.curso_id = cur.id
                               AND comp.eliminado_en IS NULL
         JOIN criterios cri    ON cri.competencia_id = comp.id
                               AND cri.eliminado_en IS NULL
         LEFT JOIN actividad_criterios ac ON ac.criterio_id = cri.id
                                         AND ac.eliminado_en IS NULL
         LEFT JOIN actividades a ON a.id = ac.actividad_id
                                AND a.periodo_id = $2
                                AND a.eliminado_en IS NULL
         LEFT JOIN entregas e ON e.actividad_id = a.id
                             AND e.alumno_id = m.alumno_id
                             AND e.eliminado_en IS NULL
         LEFT JOIN calificaciones cal ON cal.entrega_id = e.id
                                     AND cal.eliminado_en IS NULL
         LEFT JOIN calificacion_criterios cc ON cc.calificacion_id = cal.id
                                            AND cc.actividad_criterio_id = ac.id
                                            AND cc.eliminado_en IS NULL
         LEFT JOIN notas_manuales_criterio nm ON nm.matricula_id = m.id
                                              AND nm.criterio_id = cri.id
                                              AND nm.periodo_id = $2
                                              AND nm.eliminado_en IS NULL
        WHERE m.alumno_id = $1
          AND m.estado = 'activa'
          AND m.eliminado_en IS NULL
        GROUP BY cur.id, cur.nombre, ar.nombre, comp.id, comp.descripcion,
                 cri.id, cri.descripcion, comp.orden, cri.orden, nm.nota,
                 nm.actualizado_en
        ORDER BY cur.nombre, comp.orden, cri.orden`,
      [alumnoId, periodoId],
    );

    const cursos = new Map<string, DetalleCurso>();

    for (const f of filas) {
      let curso = cursos.get(f.curso_id);
      if (!curso) {
        curso = {
          cursoId: f.curso_id,
          cursoNombre: f.curso_nombre,
          areaNombre: f.area_nombre,
          competencias: [],
        };
        cursos.set(f.curso_id, curso);
      }

      let competencia = curso.competencias.find(
        (c) => c.id === f.competencia_id,
      );
      if (!competencia) {
        competencia = {
          id: f.competencia_id,
          descripcion: f.competencia,
          criterios: [],
        };
        curso.competencias.push(competencia);
      }

      competencia.criterios.push({
        id: f.criterio_id,
        descripcion: f.criterio,
        nota: f.nota === null ? null : Number(Number(f.nota).toFixed(1)),
        calificadoEn: f.calificado_en?.toISOString() ?? null,
      });
    }

    /* Las tareas calificadas, como un bloque más del curso, solo donde el
       docente decidió que cuenten: así lo que ve la familia explica el
       promedio que ve, ni más ni menos. */
    const tareas = await this.bd.consultar<{
      curso_id: string;
      curso_nombre: string;
      area_nombre: string;
      asignacion_id: string;
      actividad_id: string;
      titulo: string;
      nota: string | null;
      calificado_en: Date | null;
    }>(
      `SELECT cur.id AS curso_id, cur.nombre AS curso_nombre,
              ar.nombre AS area_nombre, asg.id AS asignacion_id,
              a.id AS actividad_id, a.titulo, cal.nota::text AS nota,
              cal.calificado_en
         FROM matriculas m
         JOIN asignaciones asg ON asg.aula_id = m.aula_id
                              AND asg.eliminado_en IS NULL
                              AND asg.tareas_en_promedio
         JOIN cursos cur ON cur.id = asg.curso_id
         JOIN areas ar   ON ar.id = cur.area_id
         JOIN actividades a ON a.asignacion_id = asg.id
                           AND a.periodo_id = $2
                           AND ${ES_TAREA_PROMEDIABLE}
         LEFT JOIN entregas e ON e.actividad_id = a.id
                             AND e.alumno_id = m.alumno_id
                             AND e.eliminado_en IS NULL
         LEFT JOIN calificaciones cal ON cal.entrega_id = e.id
                                     AND cal.eliminado_en IS NULL
        WHERE m.alumno_id = $1
          AND m.estado = 'activa'
          AND m.eliminado_en IS NULL
        ORDER BY cur.nombre, a.cierra_en NULLS LAST, a.creado_en, a.id`,
      [alumnoId, periodoId],
    );

    for (const f of tareas) {
      let curso = cursos.get(f.curso_id);
      if (!curso) {
        curso = {
          cursoId: f.curso_id,
          cursoNombre: f.curso_nombre,
          areaNombre: f.area_nombre,
          competencias: [],
        };
        cursos.set(f.curso_id, curso);
      }
      const id = `tareas:${f.asignacion_id}`;
      let bloque = curso.competencias.find((c) => c.id === id);
      if (!bloque) {
        bloque = {
          id,
          descripcion: BLOQUE_TAREAS,
          criterios: [],
          tareas: true,
        };
        curso.competencias.push(bloque);
      }
      bloque.criterios.push({
        id: f.actividad_id,
        descripcion: f.titulo,
        nota: f.nota === null ? null : Number(Number(f.nota).toFixed(1)),
        calificadoEn: f.calificado_en?.toISOString() ?? null,
      });
    }

    return [...cursos.values()].sort((a, b) =>
      a.cursoNombre.localeCompare(b.cursoNombre, 'es'),
    );
  }
}
