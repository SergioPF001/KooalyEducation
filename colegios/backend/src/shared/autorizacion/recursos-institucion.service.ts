import { Inject, Injectable } from '@nestjs/common';
import { BASE_DE_DATOS, type BaseDeDatos } from '../database/base-de-datos';
import { DatosInvalidos, SinPermiso } from '../common/errores/errores-dominio';
import type { Actor } from './actor';

/** SQL cerrado: ningún identificador ni fragmento proviene de la petición. */
const RECURSOS = {
  area: ['areas r', 'r.institucion_id'],
  curso: ['cursos r', 'r.institucion_id'],
  competencia: [
    'competencias r JOIN cursos c ON c.id = r.curso_id',
    'c.institucion_id',
  ],
  criterio: [
    'criterios r JOIN competencias co ON co.id = r.competencia_id JOIN cursos c ON c.id = co.curso_id',
    'c.institucion_id',
  ],
  concepto: ['conceptos_cobrables r', 'r.institucion_id'],
  beca: ['becas r', 'r.institucion_id'],
  medioPago: ['medios_pago r', 'r.institucion_id'],
  usuario: ['usuarios r', 'r.institucion_id'],
  alumno: [
    'alumnos r JOIN usuarios u ON u.id = r.usuario_id',
    'u.institucion_id',
  ],
  docente: [
    'docentes r JOIN usuarios u ON u.id = r.usuario_id',
    'u.institucion_id',
  ],
  apoderado: [
    'apoderados r JOIN usuarios u ON u.id = r.usuario_id',
    'u.institucion_id',
  ],
  anio: ['anios_lectivos r', 'r.institucion_id'],
  periodo: [
    'periodos r JOIN anios_lectivos an ON an.id = r.anio_lectivo_id',
    'an.institucion_id',
  ],
  aula: [
    'aulas r JOIN anios_lectivos an ON an.id = r.anio_lectivo_id',
    'an.institucion_id',
  ],
  matricula: [
    'matriculas r JOIN anios_lectivos an ON an.id = r.anio_lectivo_id',
    'an.institucion_id',
  ],
  asignacion: [
    'asignaciones r JOIN anios_lectivos an ON an.id = r.anio_lectivo_id',
    'an.institucion_id',
  ],
  bloqueHorario: [
    'bloques_horario r JOIN aulas au ON au.id = r.aula_id JOIN anios_lectivos an ON an.id = au.anio_lectivo_id',
    'an.institucion_id',
  ],
  sesion: [
    'sesiones r JOIN asignaciones a ON a.id = r.asignacion_id JOIN anios_lectivos an ON an.id = a.anio_lectivo_id',
    'an.institucion_id',
  ],
  unidad: [
    'unidades r JOIN asignaciones a ON a.id = r.asignacion_id JOIN anios_lectivos an ON an.id = a.anio_lectivo_id',
    'an.institucion_id',
  ],
  leccion: [
    'lecciones r JOIN unidades un ON un.id = r.unidad_id JOIN asignaciones a ON a.id = un.asignacion_id JOIN anios_lectivos an ON an.id = a.anio_lectivo_id',
    'an.institucion_id',
  ],
  bloqueContenido: [
    'bloques_contenido r JOIN lecciones l ON l.id = r.leccion_id JOIN unidades un ON un.id = l.unidad_id JOIN asignaciones a ON a.id = un.asignacion_id JOIN anios_lectivos an ON an.id = a.anio_lectivo_id',
    'an.institucion_id',
  ],
  actividad: [
    'actividades r JOIN asignaciones a ON a.id = r.asignacion_id JOIN anios_lectivos an ON an.id = a.anio_lectivo_id',
    'an.institucion_id',
  ],
  anuncio: [
    'anuncios_curso r JOIN asignaciones a ON a.id = r.asignacion_id JOIN anios_lectivos an ON an.id = a.anio_lectivo_id',
    'an.institucion_id',
  ],
  entrega: [
    'entregas r JOIN alumnos al ON al.id = r.alumno_id JOIN usuarios u ON u.id = al.usuario_id',
    'u.institucion_id',
  ],
  intento: [
    'intentos_evaluacion r JOIN alumnos al ON al.id = r.alumno_id JOIN usuarios u ON u.id = al.usuario_id',
    'u.institucion_id',
  ],
  cargo: [
    'cargos r JOIN matriculas m ON m.id = r.matricula_id JOIN anios_lectivos an ON an.id = m.anio_lectivo_id',
    'an.institucion_id',
  ],
  pago: [
    'pagos r JOIN matriculas m ON m.id = r.matricula_id JOIN anios_lectivos an ON an.id = m.anio_lectivo_id',
    'an.institucion_id',
  ],
  comprobante: [
    'comprobantes r JOIN pagos p ON p.id = r.pago_id JOIN matriculas m ON m.id = p.matricula_id JOIN anios_lectivos an ON an.id = m.anio_lectivo_id',
    'an.institucion_id',
  ],
  becaAsignada: [
    'becas_asignadas r JOIN matriculas m ON m.id = r.matricula_id JOIN anios_lectivos an ON an.id = m.anio_lectivo_id',
    'an.institucion_id',
  ],
  post: [
    'foro_posts r JOIN aulas au ON au.id = r.aula_id JOIN anios_lectivos an ON an.id = au.anio_lectivo_id',
    'an.institucion_id',
  ],
  respuestaForo: [
    'foro_respuestas r JOIN foro_posts p ON p.id = r.post_id JOIN aulas au ON au.id = p.aula_id JOIN anios_lectivos an ON an.id = au.anio_lectivo_id',
    'an.institucion_id',
  ],
  conversacion: [
    'conversaciones r JOIN conversacion_participantes cp ON cp.conversacion_id = r.id AND cp.eliminado_en IS NULL JOIN usuarios u ON u.id = cp.usuario_id',
    'u.institucion_id',
  ],
  /* Las de Nexa no son chats de Mensajería: tienen su tabla y su campo
     (`conversacionNexaId`). Con el mismo nombre, el guardia buscaba la
     conversación de Nexa entre los chats y rechazaba la segunda pregunta. */
  conversacionNexa: ['nexa_conversaciones r', 'r.institucion_id'],
  /* Lo que el colegio le pagó a Kooaly por su plan (Facturación). */
  pagoPlan: ['pagos_plan r', 'r.institucion_id'],
} as const;

export type TipoRecursoInstitucional = keyof typeof RECURSOS;
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

@Injectable()
export class RecursosInstitucionService {
  constructor(@Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos) {}

  /** Administración tampoco puede atravesar la frontera entre colegios. */
  async exigir(
    actor: Actor,
    tipo: TipoRecursoInstitucional,
    valores: readonly unknown[],
    permitirCompartido = true,
  ): Promise<void> {
    if (valores.some((id) => typeof id !== 'string' || !UUID.test(id))) {
      throw new DatosInvalidos('El identificador del recurso no es válido');
    }
    const ids = [
      ...new Set((valores as string[]).map((id) => id.toLowerCase())),
    ];
    if (ids.length === 0) return;
    const [desde, institucion] = RECURSOS[tipo];
    const compartido =
      permitirCompartido &&
      [
        'area',
        'curso',
        'competencia',
        'criterio',
        'concepto',
        'beca',
        'medioPago',
      ].includes(tipo);
    const filas = await this.bd.consultar<{ id: string }>(
      `SELECT DISTINCT r.id FROM ${desde}
        WHERE r.id = ANY($1::uuid[]) AND (${institucion} = $2${compartido ? ` OR ${institucion} IS NULL` : ''})
          AND r.eliminado_en IS NULL`,
      [ids, actor.institucionId],
    );
    if (filas.length !== ids.length) {
      throw new SinPermiso('No tienes acceso a este recurso');
    }
  }
}
