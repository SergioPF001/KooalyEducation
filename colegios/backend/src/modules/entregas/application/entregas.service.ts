import { Inject, Injectable } from '@nestjs/common';
import { EntityManager, In, IsNull, Not } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import type { Actor } from '../../../shared/autorizacion/actor';
import { administra } from '../../../shared/autorizacion/actor';
import {
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import {
  Actividad,
  Evaluacion,
  Opcion,
  Pregunta,
  type TipoPregunta,
} from '../../actividades/infrastructure/entities/actividad.entity';
import { Asignacion } from '../../programacion/infrastructure/entities/programacion.entity';
import { grupoDeAlumno, gruposDeTarea } from '../../actividades/application/grupos-de-tarea';
import { Reloj } from '../../../shared/common/reloj';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  ArchivosService,
  type ArchivoResumen,
} from '../../archivos/application/archivos.service';
import {
  Entrega,
  EntregaArchivo,
  EntregaIntento,
  EntregaIntentoArchivo,
  IntentoEvaluacion,
  Respuesta,
  RespuestaArchivo,
  type EstadoEntrega,
} from '../infrastructure/entities/entrega.entity';

/**
 * La entrega tal como la ve su dueño.
 *
 * Lleva los archivos resueltos y, si ya está corregida, la nota y la
 * devolución. Es lo que pinta la pantalla de la tarea: sin esto, el alumno
 * reenviaba a ciegas porque no podía ver qué había mandado la vez anterior.
 */
export interface EntregaPropia {
  id: string;
  actividadId: string;
  estado: string;
  texto: string | null;
  entregadoEn: string | null;
  archivos: ArchivoResumen[];
  nota: number | null;
  retroalimentacion: string | null;
  criteriosCumplidos: string[];
  intentosMax: number;
  intentosUsados: number;
  grupo: { id: string; nombre: string; liderAlumnoId: string; miembros: { alumnoId: string; nombre: string }[] } | null;
  presentadoPor: { alumnoId: string; nombre: string } | null;
  presentoYo: boolean;
  intentos: {
    id: string;
    numero: number;
    texto: string | null;
    entregadoEn: string;
    estado: EstadoEntrega;
    archivos: ArchivoResumen[];
  }[];
}

/**
 * Una fila de la lista de revision del docente.
 *
 * Sale de la nomina del aula y no de `entregas`: quien no entrego tiene que
 * aparecer igual, porque justamente eso es lo que el docente necesita ver. Sin
 * entrega, `entregaId` es nulo y no hay nada que corregir todavia.
 */
export interface FilaRevision {
  entregaId: string | null;
  alumnoId: string;
  nombres: string;
  apellidos: string;
  codigo: string;
  estado: EstadoEntrega;
  entregadoEn: string | null;
  nota: number | null;
  /** Puntaje que sacó solo la parte de alternativas, si es una evaluación. */
  puntajeIntento: number | null;
  /** Foto privada (`/archivos/<id>`); el portal la baja autenticado. */
  avatarUrl: string | null;
  grupoId: string | null;
  grupoNombre: string | null;
  lider: boolean;
  presentadoPorAlumnoId: string | null;
}

/** Una pregunta del intento con lo que el alumno respondió. */
export interface PreguntaRevisada {
  id: string;
  enunciado: string;
  tipo: TipoPregunta;
  puntaje: number;
  multiple: boolean;
  texto: string | null;
  /** Lo que adjuntó, en las preguntas que piden un archivo: puede ser más de uno. */
  archivos: ArchivoResumen[];
  obtenido: number | null;
  opciones: {
    id: string;
    texto: string;
    esCorrecta: boolean;
    marcada: boolean;
  }[];
}

/** Un intento enviado, con el detalle necesario para corregirlo. */
export interface IntentoRevision {
  intentoId: string;
  numero: number;
  iniciadoEn: string;
  enviadoEn: string | null;
  puntaje: number | null;
  puntajeTotal: number;
  preguntas: PreguntaRevisada[];
  /**
   * Todos los intentos enviados por el alumno, del primero al último, para
   * poder pasar de uno a otro. El que trae el detalle es `numero`.
   */
  intentos: { numero: number; enviadoEn: string; puntaje: number | null }[];
}

/**
 * Una respuesta tal como la manda el portal: al autoguardar una sola pregunta,
 * o al enviar el intento entero con todas juntas.
 */
export interface RespuestaEntrada {
  preguntaId: string;
  opcionesIds?: string[];
  texto?: string;
  archivoIds?: string[];
}

/**
 * Lo que el alumno ya tenía respondido en un intento que sigue abierto.
 *
 * Es lo que permite retomar un examen tal cual quedó después de un refresco de
 * página o un corte de conexión: sin esto, volver a entrar mostraría el
 * cuestionario en blanco aunque el autoguardado ya tuviera todo.
 */
export interface IntentoEnCurso {
  intentoId: string;
  numero: number;
  iniciadoEn: string;
  respuestas: {
    preguntaId: string;
    opcionesIds: string[];
    texto: string | null;
    archivos: { id: string; nombre: string }[];
  }[];
}

@Injectable()
export class EntregasService {
  constructor(
    private readonly reloj: Reloj,
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly publicador: Publicador,
    private readonly archivos: ArchivosService,
  ) {}

  /**
   * Envía o reenvía la entrega de un alumno.
   *
   * La ventana se valida contra el reloj del servidor. Si se validara en el
   * portal, la hora la pondría el propio examinado, que es justo quien tiene
   * interés en moverla.
   */
  async enviar(
    datos: { actividadId: string; texto?: string; archivoIds?: string[] },
    actor: Actor,
  ): Promise<EntregaPropia> {
    if (!actor.alumnoId)
      throw new SinPermiso('Tu cuenta no tiene perfil de alumno');
    const alumnoId = actor.alumnoId;

    /*
     * Los archivos tienen que ser suyos. Sin esto, un alumno podría entregar
     * el identificador del trabajo de otro: el guardián vería una entrega
     * legítima apuntando a ese archivo y le abriría la puerta.
     */
    const adjuntos = await this.archivos.exigirPropios(
      datos.archivoIds ?? [],
      actor,
    );

    await this.uow.ejecutar(async (gestor) => {
      let actividad = await gestor
        .getRepository(Actividad)
        .findOne({ where: { id: datos.actividadId, eliminadoEn: IsNull() } });
      if (!actividad) throw new NoEncontrado('la actividad', datos.actividadId);
      await this.exigirAlumnoAsignado(gestor, actividad.asignacionId, actor);
      let grupos = gruposDeTarea(actividad.consigna);
      if (grupos) {
        /* Serializa envíos concurrentes de compañeros del mismo equipo. */
        await gestor.query(`SELECT id FROM actividades WHERE id = $1 FOR UPDATE`, [actividad.id]);
        actividad = (await gestor.getRepository(Actividad).findOne({ where: { id: actividad.id } }))!;
        grupos = gruposDeTarea(actividad.consigna);
      }
      const grupo = grupoDeAlumno(grupos, alumnoId);
      if (grupos && !grupo) throw new ReglaViolada('No perteneces a un grupo de esta tarea');

      const ahora = this.reloj.ahora();
      if (!actividad.admiteEntrega(ahora)) {
        throw new ReglaViolada(
          actividad.estaPublicada
            ? 'El plazo de entrega ya cerró'
            : 'Esta actividad todavía no está disponible',
        );
      }

      const repo = gestor.getRepository(Entrega);
      const integrantes = grupo?.alumnoIds ?? [alumnoId];
      const anteriores = await repo.find({ where: { actividadId: datos.actividadId, alumnoId: In(integrantes) } });
      if (grupo && anteriores.some((e) => e.entregadoEn && e.presentadoPorAlumnoId !== alumnoId)) {
        throw new ReglaViolada('Otro integrante ya presentó la tarea por el grupo');
      }
      const intentosMax = this.intentosPermitidos(actividad);
      for (const integranteId of integrantes) {
        let entrega = anteriores.find((e) => e.alumnoId === integranteId);
        const previos = entrega ? await gestor.getRepository(EntregaIntento).count({
          where: { entregaId: entrega.id, eliminadoEn: IsNull() },
        }) : 0;
        if (previos >= intentosMax) throw new ReglaViolada(`Ya utilizaste los ${intentosMax} intento(s) permitidos para esta tarea`);

        entrega ??= new Entrega();
        entrega.id ??= uuidv7();
        entrega.actividadId = datos.actividadId;
        entrega.alumnoId = integranteId;
        entrega.presentadoPorAlumnoId = grupo ? alumnoId : null;
        entrega.texto = datos.texto ?? null;
        entrega.entregadoEn = ahora;
        entrega.estado = actividad.esTardia(ahora) ? 'tarde' : 'entregada';
        await repo.save(entrega);

        const intento = new EntregaIntento();
        intento.id = uuidv7();
        intento.entregaId = entrega.id;
        intento.numero = previos + 1;
        intento.texto = entrega.texto;
        intento.entregadoEn = ahora;
        intento.estado = entrega.estado;
        await gestor.getRepository(EntregaIntento).save(intento);

        const repoArchivos = gestor.getRepository(EntregaArchivo);
        await repoArchivos.delete({ entregaId: entrega.id });
        if (adjuntos.length) {
          await repoArchivos.save(adjuntos.map((archivo) => ({ id: uuidv7(), entregaId: entrega.id, archivoId: archivo.id })));
          await gestor.getRepository(EntregaIntentoArchivo).save(
            adjuntos.map((archivo) => ({ id: uuidv7(), intentoId: intento.id, archivoId: archivo.id })),
          );
        }

        await gestor.query(
          `DELETE FROM calificacion_criterios WHERE calificacion_id IN
             (SELECT id FROM calificaciones WHERE entrega_id = $1)`,
          [entrega.id],
        );
        await gestor.query(`DELETE FROM calificaciones WHERE entrega_id = $1`, [entrega.id]);
        await this.publicador.publicar(evento(EVENTOS.EntregaRecibida, 'entrega', entrega.id, {
          entregaId: entrega.id,
          actividadId: actividad.id,
          asignacionId: actividad.asignacionId,
          alumnoId: integranteId,
          tardia: entrega.estado === 'tarde',
        }));
      }
    });

    /* Se relee para devolver la entrega con sus archivos ya resueltos: la
       pantalla la pinta con lo que responde este mismo envío. */
    const guardada = await this.entregaDe(datos.actividadId, alumnoId);
    if (!guardada) throw new NoEncontrado('la entrega', datos.actividadId);
    return guardada;
  }

  /** Límite configurado por el docente dentro de la consigna de la tarea. */
  private intentosPermitidos(actividad: Actividad): number {
    for (const parte of actividad.consigna) {
      if (!parte || typeof parte !== 'object' || Array.isArray(parte)) continue;
      const configuracion = (parte as Record<string, unknown>).configuracion;
      if (
        !configuracion ||
        typeof configuracion !== 'object' ||
        Array.isArray(configuracion)
      )
        continue;
      const valor = Number((configuracion as Record<string, unknown>).intentos);
      if (Number.isInteger(valor) && valor >= 1 && valor <= 10) return valor;
    }
    return 1;
  }

  /**
   * La lista de revisión de una actividad: la sección entera.
   *
   * Recorre la nómina del aula y no la tabla de entregas. Listando solo lo
   * entregado, quien no entregó desaparecía de la pantalla, que es justo a
   * quien el docente busca; y el total de la cabecera —«22 de 25»— no tenía
   * contra qué medirse.
   */
  async deActividad(
    actividadId: string,
    actor: Actor,
  ): Promise<FilaRevision[]> {
    const actividad = await this.uow
      .repositorio(Actividad)
      .findOne({ where: { id: actividadId, eliminadoEn: IsNull() } });
    if (!actividad) throw new NoEncontrado('la actividad', actividadId);

    if (!administra(actor, 'aulas', 'cursos', 'notas') && actor.docenteId) {
      const asignacion = await this.uow
        .repositorio(Asignacion)
        .findOne({ where: { id: actividad.asignacionId } });
      if (asignacion && asignacion.docenteId !== actor.docenteId) {
        throw new SinPermiso('No dictas ese curso');
      }
    }

    const filas: {
      entrega_id: string | null;
      alumno_id: string;
      nombres: string;
      apellidos: string;
      codigo: string;
      avatar_url: string | null;
      presentado_por_alumno_id: string | null;
      estado: string | null;
      entregado_en: Date | null;
      nota: string | null;
      puntaje_intento: string | null;
    }[] = await this.bd.consultar(
      `SELECT e.id            AS entrega_id,
              al.id           AS alumno_id,
              u.nombres, u.apellidos, al.codigo, u.avatar_url,
              e.estado, e.entregado_en, e.presentado_por_alumno_id,
              c.nota::text    AS nota,
              i.puntaje::text AS puntaje_intento
         FROM asignaciones asg
         JOIN matriculas m ON m.aula_id = asg.aula_id
                          AND m.estado = 'activa'
                          AND m.eliminado_en IS NULL
         JOIN alumnos  al ON al.id = m.alumno_id
         JOIN usuarios u  ON u.id  = al.usuario_id
         LEFT JOIN entregas e ON e.actividad_id = $1
                             AND e.alumno_id = al.id
                             AND e.eliminado_en IS NULL
         LEFT JOIN calificaciones c ON c.entrega_id = e.id
                                   AND c.eliminado_en IS NULL
         LEFT JOIN evaluaciones ev ON ev.actividad_id = $1
                                  AND ev.eliminado_en IS NULL
         LEFT JOIN LATERAL (
              SELECT ie.puntaje
                FROM intentos_evaluacion ie
               WHERE ie.evaluacion_id = ev.id
                 AND ie.alumno_id = al.id
                 AND ie.enviado_en IS NOT NULL
               ORDER BY ie.numero DESC
               LIMIT 1
         ) i ON TRUE
        WHERE asg.id = $2 AND asg.eliminado_en IS NULL
        ORDER BY u.apellidos, u.nombres`,
      [actividadId, actividad.asignacionId],
    );

    const grupos = gruposDeTarea(actividad.consigna);
    return filas.map((f) => {
      const grupo = grupoDeAlumno(grupos, f.alumno_id);
      return {
      entregaId: f.entrega_id,
      alumnoId: f.alumno_id,
      nombres: f.nombres,
      apellidos: f.apellidos,
      codigo: f.codigo,
      /* Sin fila de entrega el alumno está pendiente: es el mismo estado que
         tendría una entrega recién creada y vacía. */
      estado: (f.estado ?? 'pendiente') as EstadoEntrega,
      entregadoEn: f.entregado_en?.toISOString() ?? null,
      nota: f.nota === null ? null : Number(f.nota),
      puntajeIntento:
        f.puntaje_intento === null ? null : Number(f.puntaje_intento),
      avatarUrl: f.avatar_url,
      grupoId: grupo?.id ?? null,
      grupoNombre: grupo?.nombre ?? null,
      lider: grupo?.liderAlumnoId === f.alumno_id,
      presentadoPorAlumnoId: f.presentado_por_alumno_id,
      };
    });
  }

  /**
   * Abre un intento de evaluación.
   *
   * Se pide por la actividad y no por la evaluación porque es lo que el portal
   * conoce: el alumno abre «Examen de la unidad 2», no una fila de
   * `evaluaciones`.
   *
   * El instante de inicio lo fija el servidor: es contra ese valor contra el
   * que se mide el límite de tiempo al enviar.
   */
  async iniciarIntento(
    actividadId: string,
    actor: Actor,
  ): Promise<IntentoEvaluacion> {
    if (!actor.alumnoId)
      throw new SinPermiso('Tu cuenta no tiene perfil de alumno');
    const alumnoId = actor.alumnoId;

    return this.uow.ejecutar(async (gestor) => {
      const actividad = await gestor
        .getRepository(Actividad)
        .findOne({ where: { id: actividadId, eliminadoEn: IsNull() } });
      if (!actividad) throw new NoEncontrado('la actividad', actividadId);

      /* La ventana se comprueba al abrir y no solo al enviar: sin esto se
         podrían leer las preguntas de un examen que todavía no empezó. */
      await this.exigirAlumnoAsignado(gestor, actividad.asignacionId, actor);
      if (!actividad.admiteEntrega(this.reloj.ahora())) {
        throw new ReglaViolada(
          actividad.estaPublicada
            ? 'Esta evaluación ya cerró'
            : 'Esta evaluación todavía no está disponible',
        );
      }

      const evaluacion = await gestor
        .getRepository(Evaluacion)
        .findOne({ where: { actividadId, eliminadoEn: IsNull() } });
      if (!evaluacion) {
        throw new NoEncontrado('el cuestionario de la evaluación', actividadId);
      }

      const repo = gestor.getRepository(IntentoEvaluacion);
      const previos = await repo.count({
        where: { evaluacionId: evaluacion.id, alumnoId },
      });

      if (previos >= evaluacion.intentosMax) {
        throw new ReglaViolada(
          `Ya agotaste los ${evaluacion.intentosMax} intento(s) de esta evaluación`,
        );
      }

      const intento = new IntentoEvaluacion();
      intento.id = uuidv7();
      intento.evaluacionId = evaluacion.id;
      intento.alumnoId = alumnoId;
      intento.numero = previos + 1;
      intento.iniciadoEn = this.reloj.ahora();
      intento.enviadoEn = null;
      intento.puntaje = null;

      await repo.save(intento);
      return intento;
    });
  }

  /**
   * Envía el intento y lo corrige.
   *
   * Las de alternativas se califican solas comparando con las opciones
   * correctas —que nunca salieron hacia el alumno—. Las abiertas quedan sin
   * puntaje, esperando al docente.
   *
   * Al cerrar el intento se deja también la **entrega** de la actividad. Sin
   * eso, rendir un examen no cambiaba nada fuera de `intentos_evaluacion`: el
   * alumno seguía viendo la evaluación como pendiente y al docente no le
   * aparecía en la lista de revisión, porque las dos cosas se leen de
   * `entregas`. La entrega es el hecho común —«este alumno ya respondió»— y el
   * intento es el detalle de cómo lo hizo.
   */
  async enviarIntento(
    intentoId: string,
    respuestas: RespuestaEntrada[],
    actor: Actor,
  ): Promise<IntentoEvaluacion> {
    /* Los archivos tienen que ser suyos. Sin esto, un alumno podría responder
       con el identificador del trabajo de otro y el guardián le abriría la
       puerta al verlo enlazado desde una respuesta legítima. */
    const adjuntos = respuestas.flatMap((r) => r.archivoIds ?? []);
    if (adjuntos.length) await this.archivos.exigirPropios(adjuntos, actor);

    return this.uow.ejecutar(async (gestor) => {
      const repoIntento = gestor.getRepository(IntentoEvaluacion);
      const intento = await repoIntento.findOne({ where: { id: intentoId } });
      if (!intento) throw new NoEncontrado('el intento', intentoId);
      if (intento.alumnoId !== actor.alumnoId)
        throw new SinPermiso('Ese intento no es tuyo');
      if (intento.enviadoEn)
        throw new ReglaViolada('Ese intento ya fue enviado');

      const evaluacion = await gestor
        .getRepository(Evaluacion)
        .findOne({ where: { id: intento.evaluacionId } });
      if (!evaluacion)
        throw new NoEncontrado('la evaluación', intento.evaluacionId);

      /* Se acepta y corrige aunque haya vencido: lo contrario es perder el
         trabajo del alumno por unos segundos de red. */
      return this.finalizarIntento(
        gestor,
        intento,
        evaluacion,
        respuestas,
        this.reloj.ahora(),
      );
    });
  }

  /**
   * Autoguarda la respuesta de una sola pregunta, sin corregir ni cerrar el
   * intento.
   *
   * Es lo que hace posible no perder el examen si el alumno se desconecta o
   * cierra la pestaña a mitad de camino: cada pregunta se guarda en cuanto se
   * responde, así que al vencer el tiempo —lo detecte el propio alumno al
   * volver a autoguardar, o quien relea el intento después— ya hay algo que
   * corregir en vez de un intento vacío.
   */
  async guardarRespuesta(
    intentoId: string,
    entrada: RespuestaEntrada,
    actor: Actor,
  ): Promise<void> {
    if (entrada.archivoIds?.length) {
      await this.archivos.exigirPropios(entrada.archivoIds, actor);
    }

    await this.uow.ejecutar(async (gestor) => {
      const intento = await gestor
        .getRepository(IntentoEvaluacion)
        .findOne({ where: { id: intentoId } });
      if (!intento) throw new NoEncontrado('el intento', intentoId);
      if (intento.alumnoId !== actor.alumnoId) {
        throw new SinPermiso('Ese intento no es tuyo');
      }
      if (intento.enviadoEn) {
        throw new ReglaViolada('Ese intento ya fue enviado');
      }

      const evaluacion = await gestor
        .getRepository(Evaluacion)
        .findOne({ where: { id: intento.evaluacionId } });
      if (!evaluacion) {
        throw new NoEncontrado('la evaluación', intento.evaluacionId);
      }

      const ahora = this.reloj.ahora();
      if (intento.expiro(evaluacion.limiteSegundos, ahora)) {
        /* Nadie envió a tiempo: se cierra acá mismo con lo que ya se había
           autoguardado, y esta respuesta tardía no llega a entrar. */
        await this.finalizarIntento(gestor, intento, evaluacion, null, ahora);
        throw new ReglaViolada(
          'Se acabó el tiempo: tu examen ya se cerró con lo que alcanzaste a responder',
        );
      }

      const repo = gestor.getRepository(Respuesta);
      let fila = await repo.findOne({
        where: { intentoId, preguntaId: entrada.preguntaId },
      });
      fila ??= new Respuesta();
      fila.id ??= uuidv7();
      fila.intentoId = intentoId;
      fila.preguntaId = entrada.preguntaId;
      fila.opcionesIds = entrada.opcionesIds ?? [];
      fila.texto = entrada.texto ?? null;
      fila.puntaje = null;
      await repo.save(fila);

      if (entrada.archivoIds !== undefined) {
        await this.reemplazarArchivosDeRespuesta(
          gestor,
          fila.id,
          entrada.archivoIds,
        );
      }
    });
  }

  /**
   * El intento que el alumno tiene a medio rendir, con lo autoguardado.
   *
   * Es lo que permite retomar el examen tal como quedó tras un refresco de
   * página o un corte de conexión, en vez de perderlo u ofrecer abrir uno
   * nuevo que ya no queda —los intentos se cuentan al abrirse, no al
   * enviarse—. Si el tiempo ya se agotó sin que nadie lo cerrara, se cierra
   * acá mismo con lo que hubiera y no hay nada que retomar.
   */
  async intentoAbiertoDe(
    actividadId: string,
    actor: Actor,
  ): Promise<IntentoEnCurso | null> {
    if (!actor.alumnoId) {
      throw new SinPermiso('Tu cuenta no tiene perfil de alumno');
    }
    const alumnoId = actor.alumnoId;

    const evaluacion = await this.uow
      .repositorio(Evaluacion)
      .findOne({ where: { actividadId, eliminadoEn: IsNull() } });
    if (!evaluacion) return null;

    return this.uow.ejecutar(async (gestor) => {
      const repoIntento = gestor.getRepository(IntentoEvaluacion);
      const intento = await repoIntento.findOne({
        where: { evaluacionId: evaluacion.id, alumnoId, enviadoEn: IsNull() },
        order: { numero: 'DESC' },
      });
      if (!intento) return null;

      const ahora = this.reloj.ahora();
      if (intento.expiro(evaluacion.limiteSegundos, ahora)) {
        await this.finalizarIntento(gestor, intento, evaluacion, null, ahora);
        return null;
      }

      const respuestas = await gestor
        .getRepository(Respuesta)
        .find({ where: { intentoId: intento.id } });
      const enlaces = respuestas.length
        ? await gestor.getRepository(RespuestaArchivo).find({
            where: { respuestaId: In(respuestas.map((r) => r.id)) },
          })
        : [];
      const fichas = await this.archivos.resumenDe(
        enlaces.map((e) => e.archivoId),
      );
      const fichaPorId = new Map(fichas.map((f) => [f.id, f]));

      return {
        intentoId: intento.id,
        numero: intento.numero,
        iniciadoEn: intento.iniciadoEn.toISOString(),
        respuestas: respuestas.map((r) => ({
          preguntaId: r.preguntaId,
          opcionesIds: r.opcionesIds,
          texto: r.texto,
          archivos: enlaces
            .filter((e) => e.respuestaId === r.id)
            .map((e) => fichaPorId.get(e.archivoId))
            .filter((f): f is ArchivoResumen => Boolean(f))
            .map((f) => ({ id: f.id, nombre: f.nombre })),
        })),
      };
    });
  }

  /**
   * Corrige el intento con lo que haya en `respuestas` —lo autoguardado, más
   * lo fresco que traiga `frescas` si el alumno llegó a enviar— y deja
   * constancia en `entregas`.
   *
   * La llaman tres caminos distintos y el resultado es el mismo en los tres:
   * el envío a tiempo, el autoguardado que descubre que el tiempo ya se
   * acabó, y la relectura que encuentra un intento vencido que nadie cerró
   * —una desconexión, una pestaña cerrada—. Se corrige con lo que
   * efectivamente se guardó, ni una respuesta más.
   */
  private async finalizarIntento(
    gestor: EntityManager,
    intento: IntentoEvaluacion,
    evaluacion: Evaluacion,
    frescas: RespuestaEntrada[] | null,
    ahora: Date,
  ): Promise<IntentoEvaluacion> {
    const preguntas = await gestor.getRepository(Pregunta).find({
      where: { evaluacionId: evaluacion.id, eliminadoEn: IsNull() },
    });
    const correctas = await gestor.getRepository(Opcion).find({
      where: { preguntaId: In(preguntas.map((p) => p.id)), esCorrecta: true },
    });

    const repoResp = gestor.getRepository(Respuesta);
    const existentes = await repoResp.find({
      where: { intentoId: intento.id },
    });
    const porPregunta = new Map(existentes.map((r) => [r.preguntaId, r]));

    let total = 0;
    const filas: Respuesta[] = [];
    /* Solo se tocan los adjuntos de las preguntas que trajeron una respuesta
       fresca: las que ya estaban autoguardadas conservan los suyos. */
    const archivosPorFila = new Map<string, string[]>();

    for (const pregunta of preguntas) {
      const fresca = frescas?.find((r) => r.preguntaId === pregunta.id);
      const fila = porPregunta.get(pregunta.id) ?? new Respuesta();
      fila.id ??= uuidv7();
      fila.intentoId = intento.id;
      fila.preguntaId = pregunta.id;

      if (fresca) {
        fila.opcionesIds = fresca.opcionesIds ?? [];
        fila.texto = fresca.texto ?? null;
      } else {
        fila.opcionesIds ??= [];
        fila.texto ??= null;
      }
      fila.puntaje = null;

      if (pregunta.tipo === 'opcion') {
        const esperadas = correctas
          .filter((o) => o.preguntaId === pregunta.id)
          .map((o) => o.id);
        const marcadas = fila.opcionesIds;

        /* Todo o nada: acierta si marcó exactamente las correctas. Con
           puntuación parcial habría que decidir qué hacer con las marcadas
           de más, y la regla del colegio es esta. */
        const acierta =
          esperadas.length > 0 &&
          esperadas.length === marcadas.length &&
          esperadas.every((id) => marcadas.includes(id));

        fila.puntaje = acierta ? pregunta.puntaje : '0';
        total += acierta ? Number(pregunta.puntaje) : 0;
      }

      filas.push(fila);
      if (fresca?.archivoIds) archivosPorFila.set(fila.id, fresca.archivoIds);
    }

    await repoResp.save(filas);

    for (const [respuestaId, archivoIds] of archivosPorFila) {
      await this.reemplazarArchivosDeRespuesta(gestor, respuestaId, archivoIds);
    }

    intento.enviadoEn = ahora;
    intento.puntaje = String(total);
    await gestor.getRepository(IntentoEvaluacion).save(intento);

    await this.registrarEntregaDeIntento(gestor, intento, ahora);

    return intento;
  }

  /**
   * Si el alumno tiene un intento sin enviar y ya venció, lo cierra con lo
   * que hubiera autoguardado.
   *
   * No hace nada si el intento sigue en curso o si no hay ninguno abierto: es
   * la comprobación barata que se hace antes de leer, no una corrección
   * forzada.
   */
  private async finalizarSiVencio(
    evaluacion: Evaluacion,
    alumnoId: string,
  ): Promise<void> {
    await this.uow.ejecutar(async (gestor) => {
      const intento = await gestor.getRepository(IntentoEvaluacion).findOne({
        where: { evaluacionId: evaluacion.id, alumnoId, enviadoEn: IsNull() },
        order: { numero: 'DESC' },
      });
      if (!intento) return;

      const ahora = this.reloj.ahora();
      if (!intento.expiro(evaluacion.limiteSegundos, ahora)) return;

      await this.finalizarIntento(gestor, intento, evaluacion, null, ahora);
    });
  }

  /** Dentro de una transacción: deja en `respuesta_archivos` exactamente esta lista. */
  private async reemplazarArchivosDeRespuesta(
    gestor: EntityManager,
    respuestaId: string,
    archivoIds: string[],
  ): Promise<void> {
    const repo = gestor.getRepository(RespuestaArchivo);
    await repo.delete({ respuestaId });
    if (!archivoIds.length) return;

    await repo.save(
      archivoIds.map((archivoId) => {
        const enlace = new RespuestaArchivo();
        enlace.id = uuidv7();
        enlace.respuestaId = respuestaId;
        enlace.archivoId = archivoId;
        return enlace;
      }),
    );
  }

  /**
   * Deja constancia en `entregas` de que el alumno rindió la evaluación.
   *
   * Reutiliza la fila si ya existía —un segundo intento no crea una entrega
   * nueva— y respeta lo ya corregido: si el docente puso nota al primer
   * intento, volver a rendir no borra ese estado de la vista de revisión.
   */
  private async registrarEntregaDeIntento(
    gestor: EntityManager,
    intento: IntentoEvaluacion,
    ahora: Date,
  ): Promise<void> {
    const evaluacion = await gestor
      .getRepository(Evaluacion)
      .findOne({ where: { id: intento.evaluacionId } });
    if (!evaluacion) return;

    const actividad = await gestor
      .getRepository(Actividad)
      .findOne({ where: { id: evaluacion.actividadId } });
    if (!actividad) return;

    const repo = gestor.getRepository(Entrega);
    let entrega = await repo.findOne({
      where: { actividadId: actividad.id, alumnoId: intento.alumnoId },
    });

    entrega ??= new Entrega();
    entrega.id ??= uuidv7();
    entrega.actividadId = actividad.id;
    entrega.alumnoId = intento.alumnoId;
    /* El cuerpo de la evaluación son sus respuestas, no un texto: `texto` se
       deja como está para no pisar nada si la actividad admitía las dos vías. */
    entrega.entregadoEn = ahora;
    if (entrega.estado !== 'corregida') {
      entrega.estado = actividad.esTardia(ahora) ? 'tarde' : 'entregada';
    }

    await repo.save(entrega);

    await this.publicador.publicar(
      evento(EVENTOS.EntregaRecibida, 'entrega', entrega.id, {
        entregaId: entrega.id,
        actividadId: actividad.id,
        asignacionId: actividad.asignacionId,
        alumnoId: intento.alumnoId,
        tardia: entrega.estado === 'tarde',
      }),
    );
  }

  /**
   * El intento de un alumno con lo que respondió, para corregirlo.
   *
   * Lleva las opciones correctas marcadas porque quien lo lee es el docente
   * —o el propio alumno cuando la evaluación ya permite ver las respuestas—, y
   * sin ellas la pantalla de revisión no puede decir en qué se equivocó.
   *
   * Sin `numero` trae el último enviado; con él, ese intento en particular.
   * En los dos casos va también la lista de todos los enviados.
   */
  async intentoDeAlumno(
    actividadId: string,
    alumnoId: string,
    actor: Actor,
    numero?: number,
  ): Promise<IntentoRevision | null> {
    await this.exigirVerEntregasDe(actividadId, alumnoId, actor);

    const evaluacion = await this.uow
      .repositorio(Evaluacion)
      .findOne({ where: { actividadId, eliminadoEn: IsNull() } });
    if (!evaluacion) return null;

    /* Si el alumno se desconectó o cerró la pestaña con el tiempo vencido y
       nadie llegó a enviarlo, este es el primer momento —el propio alumno
       revisando el resultado, o el docente abriendo la corrección— en que se
       nota: se cierra acá con lo que hubiera autoguardado antes de seguir. */
    await this.finalizarSiVencio(evaluacion, alumnoId);

    /*
     * Al alumno la clave se le enseña según lo que decidió el docente: de
     * inmediato, recién cuando la evaluación cierra, o nunca. Sin esto, abrir
     * el resultado del primer intento serviría las respuestas para el segundo.
     */
    const revisandoLoSuyo =
      !administra(actor, 'aulas', 'cursos', 'notas') &&
      actor.alumnoId === alumnoId;
    const conClave =
      !revisandoLoSuyo || (await this.puedeVerLaClave(actividadId, evaluacion));

    /* Por omisión, el último enviado: es el que cuenta para la nota. Los
       anteriores quedan guardados y se pueden pedir por su número, para ver
       cómo respondió en cada uno. */
    const enviados = await this.uow.repositorio(IntentoEvaluacion).find({
      where: {
        evaluacionId: evaluacion.id,
        alumnoId,
        enviadoEn: Not(IsNull()),
      },
      order: { numero: 'ASC' },
    });
    const intento =
      numero === undefined
        ? enviados[enviados.length - 1]
        : enviados.find((i) => i.numero === numero);
    if (!intento) return null;

    /* Con las retiradas incluidas: si el docente rehízo el cuestionario, las
       preguntas de este intento están marcadas como eliminadas y sin ellas la
       revisión enseñaría un examen en blanco. El orden negativo con que se las
       retira las deja además delante, así que se reordena por su posición
       original. */
    const preguntas = await this.uow.repositorio(Pregunta).find({
      where: { evaluacionId: evaluacion.id },
      order: { orden: 'ASC' },
      withDeleted: true,
    });

    const opciones = preguntas.length
      ? await this.uow.repositorio(Opcion).find({
          where: { preguntaId: In(preguntas.map((p) => p.id)) },
          order: { orden: 'ASC' },
          withDeleted: true,
        })
      : [];

    /* Por id, que es un UUID v7: se crearon recorriendo las preguntas en su
       orden, así que ordenar por identificador reproduce el orden en que el
       alumno tuvo el examen delante. */
    const dadas = await this.uow.repositorio(Respuesta).find({
      where: { intentoId: intento.id },
      order: { id: 'ASC' },
    });

    /* Las fichas de los adjuntos se resuelven de una vez: pedirlas una por
       pregunta serían tantas idas a la base como preguntas tenga el examen.
       Una respuesta de tipo «adjuntar» puede traer más de un archivo. */
    const enlaces = dadas.length
      ? await this.uow.repositorio(RespuestaArchivo).find({
          where: { respuestaId: In(dadas.map((r) => r.id)) },
        })
      : [];
    const fichas = await this.archivos.resumenDe(
      enlaces.map((e) => e.archivoId),
    );
    const porArchivo = new Map(fichas.map((f) => [f.id, f]));
    const archivosDe = (respuestaId: string): ArchivoResumen[] =>
      enlaces
        .filter((e) => e.respuestaId === respuestaId)
        .map((e) => porArchivo.get(e.archivoId))
        .filter((f): f is ArchivoResumen => Boolean(f));

    /*
     * Las preguntas de *este* intento: las que tienen respuesta suya.
     *
     * Al enviarse se deja una fila por pregunta, en blanco incluso si no la
     * contestó, así que esa lista es exactamente el examen que rindió. Tomar
     * en su lugar las preguntas vigentes le mostraría al docente un examen
     * distinto del que el alumno tuvo delante, si entre medias se rehízo el
     * cuestionario.
     */
    const posicion = new Map(dadas.map((r, i) => [r.preguntaId, i]));
    const respondidas = preguntas
      .filter((p) => posicion.has(p.id))
      .sort((a, b) => (posicion.get(a.id) ?? 0) - (posicion.get(b.id) ?? 0));

    return {
      intentoId: intento.id,
      numero: intento.numero,
      iniciadoEn: intento.iniciadoEn.toISOString(),
      enviadoEn: intento.enviadoEn?.toISOString() ?? null,
      puntaje: intento.puntaje === null ? null : Number(intento.puntaje),
      puntajeTotal: respondidas.reduce((t, p) => t + Number(p.puntaje), 0),
      intentos: enviados.map((i) => ({
        numero: i.numero,
        enviadoEn: (i.enviadoEn as Date).toISOString(),
        puntaje: i.puntaje === null ? null : Number(i.puntaje),
      })),
      preguntas: respondidas.map((p) => {
        const dada = dadas.find((r) => r.preguntaId === p.id);
        return {
          id: p.id,
          enunciado: p.enunciado,
          ayuda: p.ayuda,
          tipo: p.tipo,
          puntaje: Number(p.puntaje),
          multiple: p.multiple,
          texto: dada?.texto ?? null,
          archivos: dada ? archivosDe(dada.id) : [],
          obtenido:
            dada?.puntaje === null || dada?.puntaje === undefined
              ? null
              : Number(dada.puntaje),
          opciones: opciones
            .filter((o) => o.preguntaId === p.id)
            .map((o) => ({
              id: o.id,
              texto: o.texto,
              esCorrecta: conClave && o.esCorrecta,
              marcada: dada?.opcionesIds.includes(o.id) ?? false,
            })),
        };
      }),
    };
  }

  /**
   * ¿Se le puede enseñar al alumno cuáles eran las respuestas correctas?
   *
   * `al_cerrar` es lo habitual y la razón de que esto exista: mientras la
   * evaluación siga abierta, quien ya rindió podría pasarle la clave a quien
   * no.
   */
  private async puedeVerLaClave(
    actividadId: string,
    evaluacion: Evaluacion,
  ): Promise<boolean> {
    if (evaluacion.muestraRespuestas === 'nunca') return false;
    if (evaluacion.muestraRespuestas === 'al_enviar') return true;

    const actividad = await this.uow
      .repositorio(Actividad)
      .findOne({ where: { id: actividadId } });

    /* Sin fecha de cierre la evaluación nunca «cierra», así que la clave no
       llega a mostrarse: es lo prudente, y el docente siempre puede cambiar
       la política a `al_enviar`. */
    if (!actividad?.cierraEn) return false;
    return this.reloj.ahora() > actividad.cierraEn;
  }

  /**
   * Quién puede mirar lo que entregó un alumno concreto.
   *
   * El propio alumno y el docente que dicta el curso; administración pasa
   * porque el permiso ya se comprobó en el controlador.
   */
  /** Ser alumno del colegio no autoriza entregar/rendir en cualquier curso. */
  private async exigirAlumnoAsignado(
    gestor: EntityManager,
    asignacionId: string,
    actor: Actor,
  ): Promise<void> {
    const filas = await gestor.query<Array<{ id: string }>>(
      `SELECT m.id FROM matriculas m
         JOIN asignaciones a ON a.aula_id = m.aula_id AND a.anio_lectivo_id = m.anio_lectivo_id
         JOIN anios_lectivos an ON an.id = a.anio_lectivo_id
        WHERE a.id = $1 AND m.alumno_id = $2 AND an.institucion_id = $3
          AND m.estado = 'activa' AND m.eliminado_en IS NULL AND a.eliminado_en IS NULL
        LIMIT 1`,
      [asignacionId, actor.alumnoId, actor.institucionId],
    );
    if (filas.length === 0)
      throw new SinPermiso('No estás matriculado en este curso');
  }

  private async exigirVerEntregasDe(
    actividadId: string,
    alumnoId: string,
    actor: Actor,
  ): Promise<void> {
    if (
      administra(actor, 'aulas', 'cursos', 'notas') ||
      actor.alumnoId === alumnoId
    )
      return;

    const actividad = await this.uow
      .repositorio(Actividad)
      .findOne({ where: { id: actividadId, eliminadoEn: IsNull() } });
    if (!actividad) throw new NoEncontrado('la actividad', actividadId);

    const asignacion = await this.uow
      .repositorio(Asignacion)
      .findOne({ where: { id: actividad.asignacionId } });

    if (!actor.docenteId || asignacion?.docenteId !== actor.docenteId) {
      throw new SinPermiso('Esa entrega no es de tu curso');
    }
  }

  /**
   * Lo que este alumno mandó en una actividad.
   *
   * Nulo si todavía no entregó: es un estado normal, no un error, y la
   * pantalla lo distingue de «no existe la actividad».
   */
  async miEntregaDe(
    actividadId: string,
    actor: Actor,
  ): Promise<EntregaPropia | null> {
    if (!actor.alumnoId) {
      throw new SinPermiso('Tu cuenta no tiene perfil de alumno');
    }

    return this.entregaDe(actividadId, actor.alumnoId);
  }

  /** El equipo del alumno se muestra incluso antes de la primera entrega. */
  async miGrupoDe(actividadId: string, actor: Actor): Promise<EntregaPropia['grupo']> {
    if (!actor.alumnoId) throw new SinPermiso('Tu cuenta no tiene perfil de alumno');
    const actividad = await this.bd.uno<{ consigna: unknown[] }>(
      `SELECT ac.consigna FROM actividades ac
         JOIN asignaciones asg ON asg.id = ac.asignacion_id AND asg.eliminado_en IS NULL
         JOIN matriculas m ON m.aula_id = asg.aula_id AND m.alumno_id = $2
           AND m.estado = 'activa' AND m.eliminado_en IS NULL
        WHERE ac.id = $1 AND ac.eliminado_en IS NULL AND ac.publicada_en IS NOT NULL`,
      [actividadId, actor.alumnoId],
    );
    if (!actividad) throw new NoEncontrado('la actividad', actividadId);
    const grupo = grupoDeAlumno(gruposDeTarea(actividad.consigna), actor.alumnoId);
    if (!grupo) return null;
    const alumnos = await this.bd.consultar<{ alumno_id: string; nombre: string }>(
      `SELECT al.id AS alumno_id, CONCAT(u.nombres, ' ', u.apellidos) AS nombre
         FROM alumnos al JOIN usuarios u ON u.id = al.usuario_id WHERE al.id = ANY($1::uuid[])`,
      [grupo.alumnoIds],
    );
    return {
      id: grupo.id, nombre: grupo.nombre, liderAlumnoId: grupo.liderAlumnoId,
      miembros: grupo.alumnoIds.map((id) => ({
        alumnoId: id,
        nombre: alumnos.find((alumno) => alumno.alumno_id === id)?.nombre ?? 'Integrante del grupo',
      })),
    };
  }

  /**
   * La entrega de un pupilo para su apoderado.
   *
   * Se comprueba en una sola consulta que el vínculo siga vigente y que la
   * actividad pertenezca al aula donde el alumno tiene matrícula activa. Así
   * un apoderado no puede cambiar un UUID para mirar una entrega de otro menor
   * ni mezclar la actividad de un hijo con el identificador de otro.
   */
  async entregaDeAlumnoConAlcance(
    actividadId: string,
    alumnoId: string,
    actor: Actor,
  ): Promise<EntregaPropia | null> {
    if (administra(actor, 'aulas', 'cursos', 'notas')) {
      return this.entregaDe(actividadId, alumnoId);
    }

    if (!actor.apoderadoId) {
      throw new SinPermiso('No tienes acceso a las entregas de este alumno');
    }

    const alcance = await this.bd.consultar<{ uno: number }>(
      `SELECT 1 AS uno
         FROM apoderado_alumno pa
         JOIN matriculas m    ON m.alumno_id = pa.alumno_id
         JOIN asignaciones a  ON a.aula_id = m.aula_id
         JOIN actividades ac  ON ac.asignacion_id = a.id
        WHERE pa.apoderado_id = $1
          AND pa.alumno_id = $2
          AND ac.id = $3
          AND pa.eliminado_en IS NULL
          AND pa.desde <= CURRENT_DATE
          AND (pa.hasta IS NULL OR pa.hasta >= CURRENT_DATE)
          AND m.estado = 'activa'
          AND m.eliminado_en IS NULL
          AND a.eliminado_en IS NULL
          AND ac.eliminado_en IS NULL
        LIMIT 1`,
      [actor.apoderadoId, alumnoId, actividadId],
    );
    if (alcance.length === 0) {
      throw new SinPermiso('No tienes acceso a las entregas de este alumno');
    }

    return this.entregaDe(actividadId, alumnoId);
  }

  /**
   * La entrega de un alumno concreto, con archivos y corrección.
   *
   * La usan dos caminos: el alumno mirando la suya y el docente abriendo la de
   * uno de los suyos. Quién puede pedir cuál lo decide el controlador; aquí
   * solo se arma.
   */
  async entregaDe(
    actividadId: string,
    alumnoId: string,
  ): Promise<EntregaPropia | null> {
    const entrega = await this.uow
      .repositorio(Entrega)
      .findOne({ where: { actividadId, alumnoId, eliminadoEn: IsNull() } });

    if (!entrega) return null;

    const enlaces = await this.uow
      .repositorio(EntregaArchivo)
      .find({ where: { entregaId: entrega.id, eliminadoEn: IsNull() } });

    const archivos = await this.archivos.resumenDe(
      enlaces.map((e) => e.archivoId),
    );

    /* La calificación vive en otro módulo y se lee en crudo: importar
       `CalificacionService` aquí cerraría un ciclo, porque la calificación
       parte de la entrega. */
    const correccion = await this.bd.uno<{
      nota: string | null;
      retroalimentacion: string | null;
      criterios_cumplidos: unknown;
    }>(
      `SELECT nota::text, retroalimentacion, criterios_cumplidos
         FROM calificaciones
        WHERE entrega_id = $1 AND eliminado_en IS NULL
        LIMIT 1`,
      [entrega.id],
    );

    const intentos = await this.uow.repositorio(EntregaIntento).find({
      where: { entregaId: entrega.id, eliminadoEn: IsNull() },
      order: { numero: 'ASC' },
    });
    const enlacesIntentos = intentos.length
      ? await this.uow.repositorio(EntregaIntentoArchivo).find({
          where: {
            intentoId: In(intentos.map((i) => i.id)),
            eliminadoEn: IsNull(),
          },
        })
      : [];
    const fichasIntentos = await this.archivos.resumenDe(
      enlacesIntentos.map((e) => e.archivoId),
    );
    const fichaPorId = new Map(fichasIntentos.map((f) => [f.id, f]));
    const actividad = await this.uow
      .repositorio(Actividad)
      .findOne({ where: { id: entrega.actividadId } });
    const grupo = grupoDeAlumno(gruposDeTarea(actividad?.consigna ?? []), alumnoId);
    const nombres: { alumno_id: string; nombre: string }[] = grupo ? await this.bd.consultar(
      `SELECT al.id AS alumno_id, CONCAT(u.nombres, ' ', u.apellidos) AS nombre
         FROM alumnos al JOIN usuarios u ON u.id = al.usuario_id WHERE al.id = ANY($1::uuid[])`,
      [grupo.alumnoIds],
    ) : [];
    const nombreDe = (id: string) => nombres.find((f) => f.alumno_id === id)?.nombre ?? 'Integrante del grupo';

    return {
      id: entrega.id,
      actividadId: entrega.actividadId,
      estado: entrega.estado,
      texto: entrega.texto,
      entregadoEn: entrega.entregadoEn?.toISOString() ?? null,
      archivos,
      nota: correccion?.nota ? Number(correccion.nota) : null,
      retroalimentacion: correccion?.retroalimentacion ?? null,
      criteriosCumplidos: Array.isArray(correccion?.criterios_cumplidos)
        ? correccion.criterios_cumplidos.filter(
            (c): c is string => typeof c === 'string',
          )
        : [],
      intentosMax: actividad ? this.intentosPermitidos(actividad) : 1,
      intentosUsados: intentos.length,
      grupo: grupo ? {
        id: grupo.id, nombre: grupo.nombre, liderAlumnoId: grupo.liderAlumnoId,
        miembros: grupo.alumnoIds.map((id) => ({ alumnoId: id, nombre: nombreDe(id) })),
      } : null,
      presentadoPor: entrega.presentadoPorAlumnoId
        ? { alumnoId: entrega.presentadoPorAlumnoId, nombre: nombreDe(entrega.presentadoPorAlumnoId) }
        : null,
      presentoYo: !grupo || entrega.presentadoPorAlumnoId === alumnoId,
      intentos: intentos.map((intento) => ({
        id: intento.id,
        numero: intento.numero,
        texto: intento.texto,
        entregadoEn: intento.entregadoEn.toISOString(),
        estado: intento.estado,
        archivos: enlacesIntentos
          .filter((e) => e.intentoId === intento.id)
          .map((e) => fichaPorId.get(e.archivoId))
          .filter((a): a is ArchivoResumen => Boolean(a)),
      })),
    };
  }

  /**
   * La entrega de un alumno, para que la revise el docente.
   *
   * Comprueba que sea el docente de la asignación —no cualquier docente— antes
   * de enseñar el trabajo de un menor.
   */
  async paraRevisar(
    entregaId: string,
    actor: Actor,
  ): Promise<EntregaPropia | null> {
    const entrega = await this.uow
      .repositorio(Entrega)
      .findOne({ where: { id: entregaId, eliminadoEn: IsNull() } });

    if (!entrega) throw new NoEncontrado('la entrega', entregaId);

    if (!administra(actor, 'aulas', 'cursos', 'notas')) {
      const actividad = await this.uow
        .repositorio(Actividad)
        .findOne({ where: { id: entrega.actividadId } });
      if (!actividad)
        throw new NoEncontrado('la actividad', entrega.actividadId);

      const asignacion = await this.uow
        .repositorio(Asignacion)
        .findOne({ where: { id: actividad.asignacionId } });

      const esSuyo =
        entrega.alumnoId === actor.alumnoId ||
        (actor.docenteId !== null && asignacion?.docenteId === actor.docenteId);

      if (!esSuyo) throw new SinPermiso('Esa entrega no es de tu curso');
    }

    return this.entregaDe(entrega.actividadId, entrega.alumnoId);
  }
}
