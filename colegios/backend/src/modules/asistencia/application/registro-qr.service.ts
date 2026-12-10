import { Inject, Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import type { Actor } from '../../../shared/autorizacion/actor';
import {
  DatosInvalidos,
  NoEncontrado,
  ReglaViolada,
  SinPermiso,
} from '../../../shared/common/errores/errores-dominio';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { ProgramacionService } from '../../programacion/application/programacion.service';
import {
  Asistencia,
  type EstadoAsistencia,
} from '../infrastructure/entities/asistencia.entity';

const PREFIJO_QR = 'kooaly:asistencia:v1:';
const ORIGEN_QR = 'Registro por QR';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RegistroQr {
  alumnoId: string;
  alumno: string;
  aula: string;
  fecha: string;
  horaEntrada: string;
  horaSalida: string | null;
  movimiento: 'entrada' | 'salida';
  estado: 'asistio' | 'tardanza';
  yaRegistrado: boolean;
}

export interface HorarioInstitucional {
  zonaHoraria: string;
  horaEntrada: string | null;
  horaSalida: string | null;
}

/** El formato que imprime el panel; no se aceptan identificadores sueltos. */
export function alumnoDelQr(contenido: string): string {
  const valor = contenido.trim();
  const id = valor.startsWith(PREFIJO_QR) ? valor.slice(PREFIJO_QR.length) : '';
  if (!UUID.test(id))
    throw new DatosInvalidos(
      'Este QR no es una credencial de asistencia de Kooaly',
    );
  return id.toLowerCase();
}

export function fechaHoraDelColegio(
  ahora: Date,
  zona: string,
): { fecha: string; hora: string } {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(ahora);
  const valor = (tipo: string) =>
    partes.find((p) => p.type === tipo)?.value ?? '';
  return {
    fecha: `${valor('year')}-${valor('month')}-${valor('day')}`,
    hora: `${valor('hour')}:${valor('minute')}:${valor('second')}`,
  };
}

export function estadoDelIngreso(
  hora: string,
  inicio: string,
): 'asistio' | 'tardanza' {
  return hora > inicio ? 'tardanza' : 'asistio';
}

/** Entrada o salida del día con la misma credencial, elegida por el operador. */
@Injectable()
export class RegistroQrService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly programacion: ProgramacionService,
    private readonly publicador: Publicador,
  ) {}

  private exigirDelegacion(actor: Actor): void {
    if (!actor.docenteId || !actor.roles.includes('admin_asistencia')) {
      throw new SinPermiso('La dirección debe habilitarte el módulo de Asistencia para escanear QR');
    }
  }

  async horario(actor: Actor): Promise<HorarioInstitucional> {
    this.exigirDelegacion(actor);
    const horario = await this.bd.uno<HorarioInstitucional>(
      `SELECT zona_horaria AS "zonaHoraria", hora_entrada::text AS "horaEntrada",
              hora_salida::text AS "horaSalida"
         FROM instituciones WHERE id = $1 AND eliminado_en IS NULL`,
      [actor.institucionId],
    );
    if (!horario) throw new NoEncontrado('el colegio');
    return horario;
  }

  async registrar(
    contenido: string,
    actor: Actor,
    movimiento: 'entrada' | 'salida' = 'entrada',
  ): Promise<RegistroQr> {
    this.exigirDelegacion(actor);
    const alumnoId = alumnoDelQr(contenido);

    return this.uow.ejecutar(async (gestor) => {
      const institucion = await this.bd.uno<{
        zona_horaria: string;
        hora_entrada: string | null;
        hora_salida: string | null;
      }>(
        `SELECT zona_horaria, hora_entrada::text, hora_salida::text
           FROM instituciones WHERE id = $1 AND eliminado_en IS NULL FOR SHARE`,
        [actor.institucionId],
      );
      if (!institucion) throw new NoEncontrado('el colegio');
      if (!institucion.hora_entrada || !institucion.hora_salida) {
        throw new ReglaViolada('Administración debe configurar la hora de entrada y salida en Configuración → Horario de asistencia.');
      }
      const ahora = new Date();
      const { fecha, hora } = fechaHoraDelColegio(
        ahora,
        institucion.zona_horaria,
      );

      const alumno = await this.bd.uno<{
        aula_id: string;
        nombre: string;
        aula: string;
      }>(
        `SELECT m.aula_id, u.nombres || ' ' || u.apellidos AS nombre,
                g.nombre || ' ' || au.letra AS aula
           FROM matriculas m
           JOIN alumnos al ON al.id = m.alumno_id AND al.eliminado_en IS NULL
           JOIN usuarios u ON u.id = al.usuario_id AND u.eliminado_en IS NULL
           JOIN aulas au ON au.id = m.aula_id AND au.eliminado_en IS NULL
           JOIN grados g ON g.id = au.grado_id
           JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
          WHERE m.alumno_id = $1 AND u.institucion_id = $2
            AND u.estado = 'activo' AND m.estado = 'activa'
            AND m.eliminado_en IS NULL AND an.eliminado_en IS NULL
            AND an.institucion_id = $2 AND an.estado = 'activo'
            AND au.anio_lectivo_id = an.id
            AND $3::date BETWEEN an.inicia_en AND an.termina_en
            AND m.matriculado_en <= $3::date
          LIMIT 1`,
        [alumnoId, actor.institucionId, fecha],
      );
      if (!alumno)
        throw new NoEncontrado('alumno con matrícula activa en este colegio');

      /* Un aula usa las mismas sesiones para todas sus credenciales. El bloqueo
         evita que dos cámaras creen a la vez una sesión de la misma clase. */
      await gestor.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
        [`${actor.institucionId}:${alumno.aula_id}:${fecha}`],
      );

      const clases = await this.bd.consultar<{
        asignacion_id: string;
        inicio: string;
      }>(
        `SELECT b.asignacion_id, MIN(b.hora_inicio)::text AS inicio
           FROM bloques_horario b
           JOIN asignaciones a ON a.id = b.asignacion_id AND a.eliminado_en IS NULL
           JOIN anios_lectivos an ON an.id = a.anio_lectivo_id
          WHERE b.aula_id = $1 AND b.tipo = 'clase'
            AND b.eliminado_en IS NULL AND a.aula_id = $1
            AND a.anio_lectivo_id = an.id AND an.institucion_id = $2
            AND an.estado = 'activo' AND $3::date BETWEEN an.inicia_en AND an.termina_en
            AND b.dia_semana = EXTRACT(ISODOW FROM $3::date)
          GROUP BY b.asignacion_id
          ORDER BY inicio`,
        [alumno.aula_id, actor.institucionId, fecha],
      );
      const jornada = await this.bd.uno<{
        hora_entrada: string;
        hora_salida: string | null;
        estado: 'asistio' | 'tardanza';
      }>(
        `SELECT to_char(entrada_en AT TIME ZONE zona_horaria, 'HH24:MI:SS') AS hora_entrada,
                to_char(salida_en AT TIME ZONE zona_horaria, 'HH24:MI:SS') AS hora_salida, estado
           FROM asistencias_institucionales
          WHERE institucion_id = $1 AND alumno_id = $2 AND fecha = $3::date`,
        [actor.institucionId, alumnoId, fecha],
      );

      const sesiones = [];
      for (const clase of clases) {
        sesiones.push(
          await this.programacion.sesionDelDia(clase.asignacion_id, fecha),
        );
      }
      const repo = gestor.getRepository(Asistencia);
      const previas = sesiones.length === 0 ? [] : await repo.find({
        withDeleted: true,
        where: { alumnoId, sesionId: In(sesiones.map((s) => s.id)) },
      });
      const porSesion = new Map(previas.map((fila) => [fila.sesionId, fila]));
      /* Portería tiene su registro propio. Las correcciones académicas no se
         sobrescriben ni impiden guardar la salida de la institución. */
      const anterior = previas.find(fila => fila.observacion === ORIGEN_QR && !fila.eliminadoEn);
      const horaEntrada = jornada?.hora_entrada ?? anterior?.horaEntrada ?? hora;
      const estado: EstadoAsistencia =
        jornada?.estado ?? anterior?.estado ?? estadoDelIngreso(hora, institucion.hora_entrada);
      if (estado !== 'asistio' && estado !== 'tardanza') {
        throw new ReglaViolada(
          'El registro previo necesita revisión de administración',
        );
      }

      const guardarJornada = async (salida: string | null) => {
        /* UTC y operador quedan auditables; el horario de la jornada se conserva
           aunque dirección cambie la configuración después de la entrada. */
        await gestor.query(
          `INSERT INTO asistencias_institucionales
            (institucion_id, alumno_id, aula_id, fecha, entrada_en, salida_en,
             zona_horaria, hora_entrada_prevista, hora_salida_prevista, estado, entrada_por, salida_por)
           VALUES ($1, $2, $3, $4::date,
             COALESCE($5::timestamptz, ($4::date + $6::time) AT TIME ZONE $7),
             CASE WHEN $8::time IS NULL THEN NULL ELSE
               COALESCE($9::timestamptz, ($4::date + $8::time) AT TIME ZONE $7) END,
             $7, $10::time, $11::time, $12, $13, CASE WHEN $8::time IS NULL THEN NULL ELSE $13::uuid END)
           ON CONFLICT (institucion_id, alumno_id, fecha) DO UPDATE
             SET salida_en = COALESCE(asistencias_institucionales.salida_en, EXCLUDED.salida_en),
                 salida_por = COALESCE(asistencias_institucionales.salida_por, EXCLUDED.salida_por)`,
          [actor.institucionId, alumnoId, alumno.aula_id, fecha,
            !jornada && !anterior ? ahora.toISOString() : null, horaEntrada,
            institucion.zona_horaria, salida,
            salida === hora && !jornada?.hora_salida && !anterior?.horaSalida ? ahora.toISOString() : null,
            institucion.hora_entrada, institucion.hora_salida, estado, actor.usuarioId],
        );
      };
      if (movimiento === 'salida') {
        if (!jornada && (!anterior?.horaEntrada || anterior.eliminadoEn)) {
          throw new ReglaViolada(
            'Primero debe registrarse la entrada del alumno para marcar su salida.',
          );
        }
        if (hora < horaEntrada) {
          throw new ReglaViolada(
            'La salida no puede ser anterior a la entrada del alumno.',
          );
        }
        const registrada = jornada?.hora_salida ?? previas.find((fila) => fila.observacion === ORIGEN_QR && !fila.eliminadoEn && fila.horaSalida)?.horaSalida;
        const horaSalida = registrada ?? hora;
        await guardarJornada(horaSalida);
        const sinSalida = previas.filter((fila) => fila.observacion === ORIGEN_QR && !fila.eliminadoEn && !fila.horaSalida);
        if (sinSalida.length > 0) {
          for (const fila of sinSalida) fila.horaSalida = horaSalida;
          await repo.save(sinSalida);
        }
        return {
          alumnoId,
          alumno: alumno.nombre,
          aula: alumno.aula,
          fecha,
          horaEntrada,
          horaSalida,
          movimiento,
          estado,
          yaRegistrado: !!registrada,
        };
      }
      await guardarJornada(jornada?.hora_salida ?? anterior?.horaSalida ?? null);
      const faltantes = sesiones.filter(
        (s) => !porSesion.has(s.id) ||
          (porSesion.get(s.id)?.observacion === ORIGEN_QR && porSesion.get(s.id)?.eliminadoEn),
      );
      if (faltantes.length > 0) {
        const filas = faltantes.map((sesion) => {
          const fila = porSesion.get(sesion.id) ?? new Asistencia();
          fila.id ??= uuidv7();
          fila.sesionId = sesion.id;
          fila.alumnoId = alumnoId;
          fila.estado = estado;
          fila.horaEntrada = horaEntrada;
          fila.horaSalida = null;
          fila.justificacionId = null;
          fila.observacion = ORIGEN_QR;
          fila.eliminadoEn = null;
          return fila;
        });
        await repo.save(filas);
        if (!anterior && !jornada && estado === 'tardanza') {
          await this.publicador.publicar(
            evento(
              EVENTOS.AsistenciaRegistrada,
              'asistencia',
              filas[0].id,
              {
                alumnoId,
                sesionId: filas[0].sesionId,
                fecha,
                estado,
              },
              actor.usuarioId,
            ),
          );
        }
      }

      return {
        alumnoId,
        alumno: alumno.nombre,
        aula: alumno.aula,
        fecha,
        horaEntrada,
        horaSalida: jornada?.hora_salida ?? anterior?.horaSalida ?? null,
        movimiento,
        estado,
        yaRegistrado: !!jornada || !!anterior,
      };
    });
  }
}
