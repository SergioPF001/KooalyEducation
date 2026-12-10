import { Inject, Injectable } from '@nestjs/common';
import {
  EVENTOS,
  ManejaEventos,
  type EventoDominio,
  type ManejadorEvento,
  type TipoEvento,
} from '../eventos/evento-dominio';
import { BASE_DE_DATOS, type BaseDeDatos } from '../database/base-de-datos';
import { SALA, TiempoRealService } from './tiempo-real.service';

/**
 * Invalida las vistas académicas abiertas después de que cambie la fuente de
 * verdad. No transporta aulas, notas ni matrículas: hacerlo duplicaría el
 * estado de PostgreSQL en cada navegador y abriría problemas de orden. El
 * cliente solo recibe el aviso y vuelve a consultar la API.
 *
 * Sale de la bandeja de salida, por lo que una pestaña nunca refresca antes
 * de que el cambio esté confirmado. Repetir la emisión es seguro: el cliente
 * agrupa avisos cercanos en una única recarga.
 */
@Injectable()
@ManejaEventos()
export class CambiosAcademicosManejador implements ManejadorEvento {
  readonly atiende: readonly TipoEvento[] = [
    EVENTOS.MatriculaConfirmada,
    EVENTOS.MatriculaTrasladada,
    EVENTOS.MatriculaRetirada,
    EVENTOS.AulaCreada,
    EVENTOS.AulaActualizada,
    EVENTOS.AulaEliminada,
    EVENTOS.CuentaCreada,
    EVENTOS.CuentaActualizada,
    EVENTOS.CuentaEliminada,
    EVENTOS.SesionesRevocadas,
    EVENTOS.VinculoApoderadoActualizado,
    EVENTOS.AccesosAdministrativosActualizados,
    EVENTOS.HorarioModificado,
    EVENTOS.AsignacionCreada,
    EVENTOS.AsignacionRetirada,
    EVENTOS.AsignacionReasignada,
    EVENTOS.CursoCreado,
    EVENTOS.CursoActualizado,
    EVENTOS.CursoEliminado,
    EVENTOS.AreaModificada,
    EVENTOS.InstitucionActualizada,
    EVENTOS.PeriodosActualizados,
    EVENTOS.CarteleraActualizada,
    /* Lleva `asignacionId`: avisa al aula, y el botón «Unirte» se habilita
       sin recargar. */
    EVENTOS.ClaseEnVivoCreada,
    EVENTOS.ClaseEnVivoTerminada,
    EVENTOS.ActividadCreada,
    EVENTOS.ActividadActualizada,
    EVENTOS.ActividadPublicada,
    EVENTOS.ActividadDespublicada,
    EVENTOS.ActividadEliminada,
    EVENTOS.EntregaRecibida,
    EVENTOS.EntregaCalificada,
    EVENTOS.ConsolidadoRecalculado,
    EVENTOS.AsistenciaRegistrada,
    EVENTOS.ComentarioTutoriaGuardado,
    EVENTOS.TareasEnPromedioActualizadas,
    EVENTOS.CargoGenerado,
    EVENTOS.CargoActualizado,
    EVENTOS.PagoRegistrado,
    EVENTOS.PagoAnulado,
    EVENTOS.BecaAsignada,
    EVENTOS.BecaCerrada,
    EVENTOS.BecaActualizada,
    EVENTOS.CargosVencidosMarcados,
    EVENTOS.MedioPagoActualizado,
    EVENTOS.AjustesCobroActualizados,
  ];

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly tiempoReal: TiempoRealService,
  ) {}

  async manejar(evento: EventoDominio): Promise<void> {
    const carga = evento.carga;
    const usuarios = new Set<string>();

    const aulaIds = [
      carga.aulaId,
      carga.aulaOrigenId,
      carga.aulaDestinoId,
    ].filter((id): id is string => typeof id === 'string');
    for (const aulaId of aulaIds) {
      for (const usuarioId of await this.usuariosDeAula(aulaId))
        usuarios.add(usuarioId);
    }

    if (typeof carga.asignacionId === 'string') {
      for (const usuarioId of await this.usuariosDeAsignacion(
        carga.asignacionId,
      )) {
        usuarios.add(usuarioId);
      }
    }

    if (typeof carga.cursoId === 'string') {
      for (const usuarioId of await this.usuariosDeCurso(carga.cursoId))
        usuarios.add(usuarioId);
    }

    if (typeof carga.alumnoId === 'string') {
      const usuarioId = await this.usuarioDeAlumno(carga.alumnoId);
      if (usuarioId) usuarios.add(usuarioId);
    }

    if (typeof carga.usuarioId === 'string') usuarios.add(carga.usuarioId);

    /* Una foto de alumno cambia también el selector «Mis hijos» de los
       apoderados. El aviso de personas hace que esa lista se relea por socket
       sin depender de una recarga manual o de volver a iniciar sesión. */
    if (
      evento.tipo === EVENTOS.CuentaActualizada &&
      typeof carga.usuarioId === 'string'
    ) {
      for (const usuarioId of await this.usuariosApoderadosDeUsuario(
        carga.usuarioId,
      )) {
        usuarios.add(usuarioId);
      }
    }

    if (typeof carga.matriculaId === 'string') {
      for (const usuarioId of await this.usuariosDeMatricula(
        carga.matriculaId,
      )) {
        usuarios.add(usuarioId);
      }
    }

    if (Array.isArray(carga.matriculaIds)) {
      const matriculaIds = carga.matriculaIds.filter(
        (id): id is string => typeof id === 'string',
      );
      const grupos = await Promise.all(
        matriculaIds.map((matriculaId) =>
          this.usuariosDeMatricula(matriculaId),
        ),
      );
      for (const grupo of grupos)
        for (const usuarioId of grupo) usuarios.add(usuarioId);
    }

    if (typeof carga.apoderadoId === 'string') {
      const usuarioId = await this.usuarioDeApoderado(carga.apoderadoId);
      if (usuarioId) usuarios.add(usuarioId);
    }

    for (const docenteId of [carga.docenteId, carga.docenteAnteriorId]) {
      if (typeof docenteId === 'string') {
        const usuarioId = await this.usuarioDeDocente(docenteId);
        if (usuarioId) usuarios.add(usuarioId);
      }
    }

    /* El nombre, el correo y los permisos viajan dentro de la sesión: la
       cuenta que cambió —desde Cuentas, o porque le dieron o quitaron un
       módulo— pide una nueva, y su barra, su menú y sus permisos se ponen al
       día sin cerrar sesión. */
    if (
      (evento.tipo === EVENTOS.AccesosAdministrativosActualizados ||
        evento.tipo === EVENTOS.CuentaActualizada) &&
      typeof carga.usuarioId === 'string'
    ) {
      this.tiempoReal.emitir(
        SALA.usuario(carga.usuarioId),
        'sesion:renovar',
        {},
      );
    }

    /* La baja, la suspensión y una contraseña nueva revocan los refresh
       tokens en la transacción. A quien todavía tenga el portal abierto se le
       limpia además la sesión local de inmediato, en vez de dejarle una
       pantalla que ya no puede usar hasta su próxima petición. */
    if (
      (evento.tipo === EVENTOS.CuentaEliminada ||
        evento.tipo === EVENTOS.SesionesRevocadas) &&
      typeof carga.usuarioId === 'string'
    ) {
      this.tiempoReal.emitir(
        SALA.usuario(carga.usuarioId),
        'sesion:cerrar',
        {},
      );
    }

    const cambio = { tipo: evento.tipo, actorId: evento.actorId };

    /* Los periodos y la identidad del colegio los usan todos los portales
       —las notas del alumno, el registro del docente—: el aviso va a cada
       cuenta conectada del colegio, no solo a administración. */
    if (
      (evento.tipo === EVENTOS.PeriodosActualizados ||
        evento.tipo === EVENTOS.InstitucionActualizada ||
        evento.tipo === EVENTOS.CarteleraActualizada ||
        evento.tipo === EVENTOS.AjustesCobroActualizados) &&
      typeof carga.institucionId === 'string'
    ) {
      this.tiempoReal.emitir(
        SALA.institucion(carga.institucionId),
        'sincronizacion:cambio',
        cambio,
      );
      return;
    }
    // Nunca difundir identificadores de una institución a administradores de otra.
    const instituciones = await this.bd.consultar<{ institucion_id: string }>(
      `SELECT DISTINCT institucion_id FROM usuarios WHERE id = ANY($1::uuid[])`,
      [[...usuarios, ...(evento.actorId ? [evento.actorId] : [])]],
    );
    if (typeof carga.institucionId === 'string')
      instituciones.push({ institucion_id: carga.institucionId });
    this.tiempoReal.emitirAVarias(
      [
        ...new Set(
          instituciones.map((i) => SALA.administracion(i.institucion_id)),
        ),
      ],
      'sincronizacion:cambio',
      cambio,
    );
    this.tiempoReal.emitirAVarias(
      [...usuarios].map(SALA.usuario),
      'sincronizacion:cambio',
      cambio,
    );
  }

  private async usuariosDeAula(aulaId: string): Promise<string[]> {
    const filas = await this.bd.consultar<{ usuario_id: string }>(
      `SELECT u.id AS usuario_id
         FROM matriculas m
         JOIN alumnos al ON al.id = m.alumno_id
         JOIN usuarios u ON u.id = al.usuario_id
        WHERE m.aula_id = $1 AND m.estado = 'activa' AND m.eliminado_en IS NULL
       UNION
       SELECT d.usuario_id
         FROM asignaciones a
         JOIN docentes d ON d.id = a.docente_id
        WHERE a.aula_id = $1 AND a.eliminado_en IS NULL
       UNION
       SELECT d.usuario_id
         FROM aulas au
         JOIN docentes d ON d.id = au.tutor_docente_id
        WHERE au.id = $1 AND au.eliminado_en IS NULL`,
      [aulaId],
    );
    return filas.map((fila) => fila.usuario_id);
  }

  private async usuariosDeAsignacion(asignacionId: string): Promise<string[]> {
    const [fila] = await this.bd.consultar<{ aula_id: string }>(
      'SELECT aula_id FROM asignaciones WHERE id = $1',
      [asignacionId],
    );
    return fila ? this.usuariosDeAula(fila.aula_id) : [];
  }

  private async usuariosDeCurso(cursoId: string): Promise<string[]> {
    const aulas = await this.bd.consultar<{ aula_id: string }>(
      'SELECT DISTINCT aula_id FROM asignaciones WHERE curso_id = $1 AND eliminado_en IS NULL',
      [cursoId],
    );
    const grupos = await Promise.all(
      aulas.map((aula) => this.usuariosDeAula(aula.aula_id)),
    );
    return [...new Set(grupos.flat())];
  }

  private async usuarioDeAlumno(alumnoId: string): Promise<string | null> {
    const [fila] = await this.bd.consultar<{ usuario_id: string }>(
      'SELECT usuario_id FROM alumnos WHERE id = $1',
      [alumnoId],
    );
    return fila?.usuario_id ?? null;
  }

  /** Apoderados con un vínculo vigente hacia el alumno dueño de una cuenta. */
  private async usuariosApoderadosDeUsuario(
    usuarioId: string,
  ): Promise<string[]> {
    const filas = await this.bd.consultar<{ usuario_id: string }>(
      `SELECT ap.usuario_id
         FROM alumnos al
         JOIN apoderado_alumno v ON v.alumno_id = al.id
         JOIN apoderados ap ON ap.id = v.apoderado_id
        WHERE al.usuario_id = $1
          AND v.eliminado_en IS NULL
          AND v.desde <= CURRENT_DATE
          AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)`,
      [usuarioId],
    );
    return filas.map((fila) => fila.usuario_id);
  }

  private async usuariosDeMatricula(matriculaId: string): Promise<string[]> {
    const filas = await this.bd.consultar<{ usuario_id: string }>(
      `SELECT al.usuario_id
         FROM matriculas m
         JOIN alumnos al ON al.id = m.alumno_id
        WHERE m.id = $1
       UNION
       SELECT ap.usuario_id
         FROM matriculas m
         JOIN apoderado_alumno aa ON aa.alumno_id = m.alumno_id
                                AND aa.eliminado_en IS NULL
                                AND aa.desde <= CURRENT_DATE
                                AND (aa.hasta IS NULL OR aa.hasta >= CURRENT_DATE)
         JOIN apoderados ap ON ap.id = aa.apoderado_id
        WHERE m.id = $1`,
      [matriculaId],
    );
    return filas.map((fila) => fila.usuario_id);
  }

  private async usuarioDeDocente(docenteId: string): Promise<string | null> {
    const [fila] = await this.bd.consultar<{ usuario_id: string }>(
      'SELECT usuario_id FROM docentes WHERE id = $1',
      [docenteId],
    );
    return fila?.usuario_id ?? null;
  }

  private async usuarioDeApoderado(
    apoderadoId: string,
  ): Promise<string | null> {
    const [fila] = await this.bd.consultar<{ usuario_id: string }>(
      'SELECT usuario_id FROM apoderados WHERE id = $1',
      [apoderadoId],
    );
    return fila?.usuario_id ?? null;
  }
}
