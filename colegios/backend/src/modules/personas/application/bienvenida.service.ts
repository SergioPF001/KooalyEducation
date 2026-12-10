import { Inject, Injectable } from '@nestjs/common';
import type { Actor } from '../../../shared/autorizacion/actor';
import { BASE_DE_DATOS, type BaseDeDatos } from '../../../shared/database/base-de-datos';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { DatosInvalidos, SinPermiso } from '../../../shared/common/errores/errores-dominio';
import { ProgramacionService } from '../../programacion/application/programacion.service';

export interface RespuestasBienvenida {
  nivel: string;
  horasSemanales: number;
  formaAprender: string;
  rama: string;
  cursoFavoritoId: string | null;
  perfilEstudio: string;
}
export interface PreguntaBienvenida {
  clave: keyof RespuestasBienvenida;
  titulo: string;
  descripcion: string;
  tipo: 'nivel' | 'horas' | 'opciones' | 'cursos';
  opciones: { valor: string; etiqueta: string; detalle?: string }[];
}
export interface EstadoBienvenida {
  completada: boolean;
  completadoEn: string | null;
  paso: number;
  respuestas: Partial<RespuestasBienvenida>;
  preguntas: PreguntaBienvenida[];
}
export interface GuardarBienvenida {
  respuestas: Partial<RespuestasBienvenida>;
  paso: number;
  finalizar?: boolean;
}
interface Fila {
  respuestas: Partial<RespuestasBienvenida>;
  paso: number;
  completadoEn: string | null;
}

const opciones = (valores: [string, string, string?][]) =>
  valores.map(([valor, etiqueta, detalle]) => ({ valor, etiqueta, ...(detalle ? { detalle } : {}) }));

@Injectable()
export class BienvenidaAlumnoService {
  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    private readonly programacion: ProgramacionService,
  ) {}

  private exigirAlumno(actor: Actor): string {
    if (!actor.alumnoId || !actor.roles.includes('alumno')) {
      throw new SinPermiso('Esta bienvenida es solo para estudiantes');
    }
    return actor.alumnoId;
  }

  private async preguntas(alumnoId: string): Promise<PreguntaBienvenida[]> {
    const cursos = await this.programacion.cursosDeAlumno(alumnoId);
    const unicos = [...new Map(cursos.map(c => [c.cursoId, c])).values()];
    return [
      { clave: 'nivel', titulo: '¿Cuál es tu nivel?', descripcion: 'Cuéntanos qué tanto manejas las aplicaciones educativas.', tipo: 'nivel',
        opciones: opciones([['basico', 'Básico'], ['intermedio', 'Intermedio'], ['avanzado', 'Avanzado']]) },
      { clave: 'horasSemanales', titulo: '¿Cuántas horas por semana le dedicas a estudiar?', descripcion: 'Piensa en el tiempo que estudias por tu cuenta, fuera de clase.', tipo: 'horas', opciones: [] },
      { clave: 'formaAprender', titulo: '¿Cómo te gusta aprender?', descripcion: 'Elige la forma con la que más disfrutas aprender algo nuevo.', tipo: 'opciones',
        opciones: opciones([['videos', 'Viendo videos', 'Explicaciones y ejemplos visuales'], ['lectura', 'Leyendo', 'Apuntes, libros y resúmenes'], ['practica', 'Poniendo en práctica', 'Ejercicios, proyectos y experimentos'], ['grupo', 'En grupo', 'Conversando y compartiendo ideas']]) },
      { clave: 'rama', titulo: '¿Qué rama te llama más la atención?', descripcion: 'No tienes que decidir tu futuro hoy. Solo queremos conocer tus intereses.', tipo: 'opciones',
        opciones: opciones([['ingenieria', 'Ingeniería y tecnología'], ['medicina', 'Medicina y salud'], ['derecho', 'Derecho y ciencias sociales'], ['artes', 'Arte y diseño'], ['negocios', 'Negocios y economía']]) },
      { clave: 'cursoFavoritoId', titulo: '¿Cuál es tu curso favorito?', descripcion: unicos.length ? 'Elige entre los cursos en los que estás matriculado.' : 'Todavía no tienes cursos asignados. Puedes continuar y conocerlos después.', tipo: 'cursos',
        opciones: unicos.length ? unicos.map(c => ({ valor: c.cursoId, etiqueta: c.curso, detalle: c.area })) : [{ valor: 'sin-cursos', etiqueta: 'Aún no tengo cursos' }] },
      { clave: 'perfilEstudio', titulo: '¿Cómo te defines en el estudio?', descripcion: 'No hay respuestas correctas o incorrectas. Cada persona aprende a su ritmo.', tipo: 'opciones',
        opciones: opciones([['sobresaliente', 'Sobresaliente', 'Me gusta dar un paso más'], ['constante', 'Constante y organizado', 'Estudio un poco cada día'], ['curioso', 'Curioso', 'Me entusiasma descubrir cosas nuevas'], ['mejorando', 'Estoy mejorando', 'Quiero encontrar mi ritmo'], ['poco_dedicado', 'No tan dedicado', 'Me cuesta mantener el hábito']]) },
    ];
  }

  private fila(actor: Actor) {
    return this.bd.uno<Fila>(`SELECT respuestas, paso, completado_en AS "completadoEn"
      FROM alumno_bienvenida WHERE usuario_id = $1 AND institucion_id = $2`,
    [actor.usuarioId, actor.institucionId]);
  }

  async estado(actor: Actor): Promise<EstadoBienvenida> {
    const alumnoId = this.exigirAlumno(actor);
    const fila = await this.fila(actor);
    return {
      completada: !!fila?.completadoEn, completadoEn: fila?.completadoEn ?? null,
      paso: fila?.paso ?? 0, respuestas: fila?.respuestas ?? {},
      preguntas: fila?.completadoEn ? [] : await this.preguntas(alumnoId),
    };
  }

  async guardar(actor: Actor, dto: GuardarBienvenida): Promise<EstadoBienvenida> {
    const alumnoId = this.exigirAlumno(actor);
    return this.uow.ejecutar(async gestor => {
      // La cuenta serializa los envíos de web y móvil, incluso antes de crear la primera fila.
      const usuarios: { id: string }[] = await gestor.query(
        `SELECT u.id FROM usuarios u JOIN alumnos a ON a.usuario_id = u.id
         WHERE u.id = $1 AND u.institucion_id = $2 AND a.id = $3
           AND u.eliminado_en IS NULL AND a.eliminado_en IS NULL FOR UPDATE OF u`,
        [actor.usuarioId, actor.institucionId, alumnoId],
      );
      if (!usuarios.length) throw new SinPermiso('No se pudo comprobar tu cuenta de estudiante');
      const actual = await this.fila(actor);
      if (actual?.completadoEn) return this.estado(actor); // Primer envío completo gana; repetir es seguro.
      const preguntas = await this.preguntas(alumnoId);
      const respuestas = { ...actual?.respuestas };
      for (const pregunta of preguntas) {
        const valor = dto.respuestas[pregunta.clave];
        if (valor === undefined) continue;
        if (pregunta.tipo === 'horas') {
          if (!Number.isInteger(valor) || Number(valor) < 2 || Number(valor) > 20) {
            throw new DatosInvalidos('Elige entre 2 y 20 horas semanales');
          }
        } else if (pregunta.clave === 'cursoFavoritoId' && valor === null) {
          if (!pregunta.opciones.some(o => o.valor === 'sin-cursos')) {
            throw new DatosInvalidos('Elige uno de tus cursos matriculados');
          }
        } else if (!pregunta.opciones.some(o => o.valor === valor)) {
          throw new DatosInvalidos(`La respuesta a «${pregunta.titulo}» no es válida`);
        }
        Object.assign(respuestas, { [pregunta.clave]: valor });
      }
      if (dto.finalizar) {
        for (const pregunta of preguntas) {
          const valor = respuestas[pregunta.clave];
          if (valor === undefined || (pregunta.clave !== 'cursoFavoritoId' && valor === null)) {
            throw new DatosInvalidos('Responde las seis preguntas antes de continuar');
          }
          // La matrícula puede cambiar mientras la encuesta permanece abierta.
          if (pregunta.clave === 'cursoFavoritoId' &&
              !pregunta.opciones.some(o => o.valor === (valor === null ? 'sin-cursos' : valor))) {
            throw new DatosInvalidos('Tu matrícula cambió. Vuelve a elegir tu curso favorito');
          }
        }
      }
      await gestor.query(`INSERT INTO alumno_bienvenida
        (usuario_id, alumno_id, institucion_id, respuestas, paso, completado_en)
        VALUES ($1, $2, $3, $4::jsonb, $5, CASE WHEN $6 THEN now() ELSE NULL END)
        ON CONFLICT (usuario_id) DO UPDATE SET respuestas = EXCLUDED.respuestas,
          paso = EXCLUDED.paso, completado_en = EXCLUDED.completado_en, actualizado_en = now()
        WHERE alumno_bienvenida.completado_en IS NULL`,
      [actor.usuarioId, alumnoId, actor.institucionId, JSON.stringify(respuestas), dto.finalizar ? 6 : dto.paso, !!dto.finalizar]);
      return this.estado(actor);
    });
  }
}
