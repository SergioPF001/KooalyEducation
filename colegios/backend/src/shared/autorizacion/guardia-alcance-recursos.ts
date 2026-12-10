import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  DatosInvalidos,
  NoAutorizado,
} from '../common/errores/errores-dominio';
import type { Actor } from './actor';
import { CLAVE_PUBLICO } from './decoradores';
import {
  RecursosInstitucionService,
  type TipoRecursoInstitucional,
} from './recursos-institucion.service';

const CAMPOS: Record<string, TipoRecursoInstitucional> = {
  usuarioId: 'usuario',
  usuarioIds: 'usuario',
  destinatarioId: 'usuario',
  alumnoId: 'alumno',
  alumnoIds: 'alumno',
  docenteId: 'docente',
  tutorDocenteId: 'docente',
  apoderadoId: 'apoderado',
  anioLectivoId: 'anio',
  periodoId: 'periodo',
  aulaId: 'aula',
  aulaDestinoId: 'aula',
  matriculaId: 'matricula',
  matriculaIds: 'matricula',
  asignacionId: 'asignacion',
  sesionId: 'sesion',
  unidadId: 'unidad',
  leccionId: 'leccion',
  actividadId: 'actividad',
  entregaId: 'entrega',
  cargoId: 'cargo',
  pagoId: 'pago',
  comprobanteId: 'comprobante',
  conversacionId: 'conversacion',
  conversacionNexaId: 'conversacionNexa',
  cursoId: 'curso',
  areaId: 'area',
  competenciaId: 'competencia',
  criterioId: 'criterio',
  conceptoId: 'concepto',
  becaId: 'beca',
  medioPagoId: 'medioPago',
};

/** Rutas con :id ambiguo. La pertenencia personal sigue en los casos de uso. */
const RUTAS: readonly [RegExp, TipoRecursoInstitucional][] = [
  [/^personas\/alumnos\//, 'alumno'],
  [/^personas\/cuentas\//, 'usuario'],
  [/^curriculo\/cursos\//, 'curso'],
  [/^curriculo\/areas\//, 'area'],
  [/^curriculo\/competencias\//, 'competencia'],
  [/^curriculo\/criterios\//, 'criterio'],
  [/^tesoreria\/conceptos\/:id/, 'concepto'],
  [/^tesoreria\/medios\/:id/, 'medioPago'],
  [/^institucion\/periodos\//, 'periodo'],
  [/^institucion\/facturacion\/:id/, 'pagoPlan'],
  [/^programacion\/horario\/alumno\//, 'alumno'],
  [/^programacion\/cursos\/alumno\//, 'alumno'],
  [/^programacion\/horario\/aula\//, 'aula'],
  [/^programacion\/asignaciones\//, 'asignacion'],
  [/^programacion\/bloques\//, 'bloqueHorario'],
  [/^matricula\/aulas\//, 'aula'],
  [/^matricula\/:id\//, 'matricula'],
  [/^actividades\/asignacion\//, 'asignacion'],
  [/^actividades\/:id/, 'actividad'],
  [/^contenido\/unidades\//, 'unidad'],
  [/^contenido\/lecciones\//, 'leccion'],
  [/^contenido\/bloques\//, 'bloqueContenido'],
  [/^contenido\/anuncios?\/:id/, 'anuncio'],
  [/^entregas\/actividades?\//, 'actividad'],
  [/^entregas\/intentos\//, 'intento'],
  [/^entregas\/:id/, 'entrega'],
  [/^tesoreria\/cargos\/:id/, 'cargo'],
  [/^tesoreria\/pagos\/:id/, 'pago'],
  [/^tesoreria\/comprobantes\/:id/, 'comprobante'],
  [/^tesoreria\/becas\/asignadas\/:id/, 'becaAsignada'],
  [/^comunidad\/posts\/:id/, 'post'],
  [/^comunidad\/respuestas\/:id/, 'respuestaForo'],
  [/^resenas\/docentes\/:id/, 'docente'],
  [/^mensajeria\/(administracion\/)?chats\/:id/, 'conversacion'],
  [/^nexa\/conversaciones\/:id/, 'conversacionNexa'],
];

@Injectable()
export class GuardiaAlcanceRecursos implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly recursos: RecursosInstitucionService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    if (contexto.getType() !== 'http') return true;
    if (
      this.reflector.getAllAndOverride<boolean>(CLAVE_PUBLICO, [
        contexto.getHandler(),
        contexto.getClass(),
      ])
    )
      return true;
    const peticion = contexto
      .switchToHttp()
      .getRequest<Request & { actor?: Actor }>();
    if (!peticion.actor) throw new NoAutorizado();
    const actor = peticion.actor;
    const grupos = new Map<TipoRecursoInstitucional, unknown[]>();
    const agregar = (tipo: TipoRecursoInstitucional, valor: unknown) => {
      if (valor === null || valor === undefined) return;
      const ids: unknown[] = Array.isArray(valor)
        ? (valor as unknown[])
        : [valor];
      grupos.set(tipo, [...(grupos.get(tipo) ?? []), ...ids]);
    };
    const recorrer = (valor: unknown, profundidad = 0) => {
      if (profundidad > 12)
        throw new DatosInvalidos('La solicitud tiene demasiados niveles');
      if (Array.isArray(valor)) {
        for (const elemento of valor) recorrer(elemento, profundidad + 1);
      } else if (valor && typeof valor === 'object') {
        for (const [campo, dato] of Object.entries(valor)) {
          if (Object.prototype.hasOwnProperty.call(CAMPOS, campo))
            agregar(CAMPOS[campo], dato);
          // Solo colecciones de referencias de los DTO, nunca JSON del editor.
          else if (campo === 'marcas') recorrer(dato, profundidad + 1);
        }
      }
    };
    recorrer(peticion.params);
    recorrer(peticion.query);
    recorrer(peticion.body);
    const controlador = this.reflector.get<string>(
      PATH_METADATA,
      contexto.getClass(),
    );
    const ruta = this.reflector.get<string>(
      PATH_METADATA,
      contexto.getHandler(),
    );
    if (peticion.params.id) {
      const tipo = RUTAS.find(([patron]) =>
        patron.test(`${controlador}/${ruta}`),
      )?.[1];
      if (tipo) {
        // Los catálogos heredados compartidos se consultan, nunca se modifican.
        if (!['GET', 'HEAD'].includes(peticion.method))
          await this.recursos.exigir(actor, tipo, [peticion.params.id], false);
        else agregar(tipo, peticion.params.id);
      }
    }
    // Agrupar evita una consulta por alumno en matrículas o asistencias masivas.
    for (const [tipo, ids] of grupos)
      await this.recursos.exigir(actor, tipo, ids);
    return true;
  }
}
