import { Inject, Injectable } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import type { Actor } from '../../../shared/autorizacion/actor';
import { AlcanceService } from '../../../shared/autorizacion/alcance.service';
import {
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { ClaseEnVivo } from '../infrastructure/entities/clase-en-vivo.entity';
import {
  ErrorGoogle,
  GoogleCalendarService,
  type DatosReunion,
  type ReunionCreada,
} from '../infrastructure/google-calendar.service';
import { clasificarErrorGoogle } from './google-workspace.reglas';
import { GoogleWorkspaceService } from './google-workspace.service';

/** Lo que ven los portales de una clase en vivo. */
export interface ClaseVigente {
  id: string;
  asignacionId: string;
  titulo: string;
  iniciaEn: string;
  terminaEn: string;
  meetUrl: string;
}

export interface DatosClase {
  asignacionId: string;
  /** Sin título, el del curso y el aula: «Matemática · 3.° A». */
  titulo?: string;
  /** Sin inicio, ahora. */
  iniciaEn?: string;
  /** Sin fin, el del bloque del horario en curso, o una hora si no hay. */
  terminaEn?: string;
}

/** Duración de una clase abierta fuera de su bloque del horario. */
const MINUTOS_POR_OMISION = 60;

/**
 * Las clases en vivo: el docente pulsa «Crear clase» y el alumno «Unirte».
 *
 * La reunión la crea el backend y nadie más: el portal no habla con Google ni
 * ve sus credenciales, solo recibe el enlace ya guardado. La base es la única
 * fuente de verdad del enlace, y una clase solo se guarda si Google lo generó.
 */
@Injectable()
export class ClasesService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly publicador: Publicador,
    private readonly alcance: AlcanceService,
    private readonly google: GoogleCalendarService,
    private readonly workspace: GoogleWorkspaceService,
  ) {}

  /**
   * Abre la clase en vivo de una asignación.
   *
   * Es idempotente mientras dura: si ya hay una clase vigente de esa
   * asignación, la devuelve en vez de crear otra reunión. Así un doble clic,
   * o el docente que vuelve a entrar, no reparte dos enlaces distintos.
   */
  async crear(actor: Actor, datos: DatosClase): Promise<ClaseVigente> {
    await this.alcance.exigirAccesoAsignacion(actor, datos.asignacionId);

    const vigente = await this.vigenteDe(datos.asignacionId);
    if (vigente) return vigente;

    const asignacion = await this.bd.uno<{
      curso: string;
      aula: string;
      termina_bloque: Date | null;
    }>(
      `SELECT c.nombre AS curso, (g.nombre || ' ' || au.letra) AS aula,
              (SELECT ((now() AT TIME ZONE 'America/Lima')::date + b.hora_fin)
                        AT TIME ZONE 'America/Lima'
                 FROM bloques_horario b
                WHERE b.asignacion_id = a.id AND b.tipo = 'clase'
                  AND b.eliminado_en IS NULL
                  AND b.dia_semana = EXTRACT(ISODOW FROM now() AT TIME ZONE 'America/Lima')
                  AND (now() AT TIME ZONE 'America/Lima')::time >= b.hora_inicio
                  AND (now() AT TIME ZONE 'America/Lima')::time <  b.hora_fin
                LIMIT 1) AS termina_bloque
         FROM asignaciones a
         JOIN cursos c ON c.id = a.curso_id
         JOIN aulas au ON au.id = a.aula_id
         JOIN grados g ON g.id = au.grado_id
        WHERE a.id = $1 AND a.eliminado_en IS NULL`,
      [datos.asignacionId],
    );
    if (!asignacion)
      throw new NoEncontrado('la asignación', datos.asignacionId);

    const inicia = datos.iniciaEn ? new Date(datos.iniciaEn) : new Date();
    const termina = datos.terminaEn
      ? new Date(datos.terminaEn)
      : asignacion.termina_bloque
        ? new Date(asignacion.termina_bloque)
        : new Date(inicia.getTime() + MINUTOS_POR_OMISION * 60_000);
    if (Number.isNaN(inicia.getTime()) || Number.isNaN(termina.getTime())) {
      throw new ReglaViolada('Las fechas de la clase no son válidas');
    }
    if (termina <= inicia) {
      throw new ReglaViolada('La clase tiene que terminar después de empezar');
    }

    const titulo =
      datos.titulo?.trim() || `${asignacion.curso} · ${asignacion.aula}`;

    /* Primero Google, fuera de la transacción: si falla, no se toca la base
       y el error sale como 500 con un mensaje claro. */
    const { reunion, organizador } = await this.crearReunion(
      actor.institucionId,
      datos.asignacionId,
      {
        titulo,
        descripcion: 'Clase en vivo creada desde Kooaly.',
        inicia,
        termina,
        invitados: await this.correosDe(datos.asignacionId),
      },
    );

    const clase = new ClaseEnVivo();
    clase.id = uuidv7();
    clase.asignacionId = datos.asignacionId;
    clase.titulo = titulo;
    clase.iniciaEn = inicia;
    clase.terminaEn = termina;
    clase.meetUrl = reunion.meetUrl;
    clase.googleEventoId = reunion.eventoId;
    clase.googleOrganizador = organizador;
    clase.creadoPor = actor.usuarioId;

    try {
      await this.uow.ejecutar(async (gestor) => {
        await gestor.getRepository(ClaseEnVivo).save(clase);
        await this.publicador.publicar(
          evento(
            EVENTOS.ClaseEnVivoCreada,
            'clase_en_vivo',
            clase.id,
            { asignacionId: datos.asignacionId },
            actor.usuarioId,
          ),
        );
      });
    } catch (causa) {
      /* La reunión ya existe en Google pero la clase no se guardó: se borra
         el evento para no dejar un enlace que nadie va a encontrar. */
      await this.google.eliminarEvento(reunion.eventoId, organizador);
      throw causa;
    }

    return aVigente(clase);
  }

  /**
   * La reunión, en el calendario del docente si su colegio conectó su Google
   * Workspace —él queda como anfitrión— o en el de la cuenta de Kooaly si no.
   *
   * Si el Workspace del colegio falla —le revocaron la autorización, el
   * docente ya no existe en su dominio—, la clase no se pierde: se crea con
   * la cuenta de Kooaly y el administrador del colegio ve el aviso en
   * Configuración.
   */
  private async crearReunion(
    institucionId: string,
    asignacionId: string,
    datos: DatosReunion,
  ): Promise<{ reunion: ReunionCreada; organizador: string | null }> {
    const docente = await this.bd.uno<{ email: string }>(
      `SELECT u.email
         FROM asignaciones a
         JOIN docentes d ON d.id = a.docente_id
         JOIN usuarios u ON u.id = d.usuario_id
        WHERE a.id = $1`,
      [asignacionId],
    );
    const organizador = await this.workspace.organizadorPara(
      institucionId,
      docente?.email,
    );
    if (!organizador) {
      return { reunion: await this.google.crearReunion(datos), organizador };
    }

    try {
      const reunion = await this.google.crearReunion(datos, organizador);
      await this.workspace.registrarExito(institucionId);
      return { reunion, organizador };
    } catch (causa) {
      if (!(causa instanceof ErrorGoogle)) throw causa;
      await this.workspace.registrarFallo(
        institucionId,
        clasificarErrorGoogle(causa.causa).mensaje,
      );
      if (!this.google.respaldoDisponible) throw causa;
      return {
        reunion: await this.google.crearReunion(datos),
        organizador: null,
      };
    }
  }

  /**
   * Las clases en vivo que le tocan a quien pregunta y que todavía no
   * terminaron: las de sus cursos si es alumno —o de sus hijos, si es
   * apoderado—, las que dicta si es docente.
   */
  async vigentes(actor: Actor): Promise<ClaseVigente[]> {
    const filas = await this.bd.consultar<FilaClase>(
      `SELECT cv.id, cv.asignacion_id, cv.titulo, cv.inicia_en, cv.termina_en, cv.meet_url
         FROM clases_en_vivo cv
         JOIN asignaciones a ON a.id = cv.asignacion_id AND a.eliminado_en IS NULL
        WHERE cv.eliminado_en IS NULL
          AND cv.termina_en > now()
          AND (
                a.docente_id = $1
             OR a.aula_id IN (
                  SELECT m.aula_id FROM matriculas m
                   WHERE m.estado = 'activa' AND m.eliminado_en IS NULL
                     AND (m.alumno_id = $2 OR m.alumno_id IN (
                           SELECT v.alumno_id FROM apoderado_alumno v
                            WHERE v.apoderado_id = $3 AND v.eliminado_en IS NULL
                              AND v.desde <= CURRENT_DATE
                              AND (v.hasta IS NULL OR v.hasta >= CURRENT_DATE)))
                )
              )
        ORDER BY cv.inicia_en`,
      [actor.docenteId, actor.alumnoId, actor.apoderadoId],
    );
    return filas.map(deFila);
  }

  private async vigenteDe(asignacionId: string): Promise<ClaseVigente | null> {
    const fila = await this.bd.uno<FilaClase>(
      `SELECT id, asignacion_id, titulo, inicia_en, termina_en, meet_url
         FROM clases_en_vivo
        WHERE asignacion_id = $1 AND eliminado_en IS NULL AND termina_en > now()
        ORDER BY inicia_en DESC
        LIMIT 1`,
      [asignacionId],
    );
    return fila ? deFila(fila) : null;
  }

  /**
   * Los correos del docente y de los alumnos de la asignación. Van como
   * invitados del evento para que entren sin esperar a que los admitan.
   */
  private async correosDe(asignacionId: string): Promise<string[]> {
    const filas = await this.bd.consultar<{ email: string }>(
      `SELECT u.email
         FROM asignaciones a
         JOIN docentes d ON d.id = a.docente_id
         JOIN usuarios u ON u.id = d.usuario_id
        WHERE a.id = $1
       UNION
       SELECT u.email
         FROM asignaciones a
         JOIN matriculas m ON m.aula_id = a.aula_id
                          AND m.estado = 'activa' AND m.eliminado_en IS NULL
         JOIN alumnos al ON al.id = m.alumno_id
         JOIN usuarios u ON u.id = al.usuario_id
        WHERE a.id = $1`,
      [asignacionId],
    );
    return filas.map((f) => f.email).filter(Boolean);
  }
}

interface FilaClase {
  id: string;
  asignacion_id: string;
  titulo: string;
  inicia_en: Date;
  termina_en: Date;
  meet_url: string;
}

const deFila = (f: FilaClase): ClaseVigente => ({
  id: f.id,
  asignacionId: f.asignacion_id,
  titulo: f.titulo,
  iniciaEn: new Date(f.inicia_en).toISOString(),
  terminaEn: new Date(f.termina_en).toISOString(),
  meetUrl: f.meet_url,
});

const aVigente = (c: ClaseEnVivo): ClaseVigente => ({
  id: c.id,
  asignacionId: c.asignacionId,
  titulo: c.titulo,
  iniciaEn: c.iniciaEn.toISOString(),
  terminaEn: c.terminaEn.toISOString(),
  meetUrl: c.meetUrl,
});
