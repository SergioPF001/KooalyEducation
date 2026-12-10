import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  type TipoActividad,
  type TipoPregunta,
} from '../../infrastructure/entities/actividad.entity';
export class CrearActividadDto {
  @IsUUID() asignacionId!: string;

  @IsIn(['tarea_calificada', 'tarea_libre', 'evaluacion', 'foro'])
  tipo!: TipoActividad;

  @IsString() @Length(3, 200) titulo!: string;

  /**
   * Unidad del temario a la que pertenece.
   *
   * Opcional porque una actividad puede colgar del curso entero, pero cuando
   * viene es lo que hace que aparezca dentro de su unidad en el temario del
   * alumno en vez de al final, suelta.
   */
  @IsOptional() @IsUUID() unidadId?: string;

  /* Sin un tipo explícito, `enableImplicitConversion` interpreta cada objeto
     del JSON como un Array y lo convierte en `[]`. La consigna es un arreglo
     de bloques abiertos, pero cada bloque sigue siendo un objeto. */
  @IsOptional() @IsArray() @Type(() => Object) consigna?: unknown[];
  @IsOptional() @IsNumber() @Min(0) @Max(20) puntajeMax?: number;
  @IsOptional() @IsISO8601() abreEn?: string;
  @IsOptional() @IsISO8601() cierraEn?: string;
  @IsOptional() @IsArray() @Type(() => Object) criterios?: {
    titulo: string;
    peso: number;
    criterioId?: string;
  }[];
}

/**
 * Lo que se puede cambiar de una actividad ya creada.
 *
 * Todo opcional: el editor manda solo lo que tocó. Las fechas admiten `null`
 * para quitarlas —una tarea sin fecha de cierre no vence—, y por eso no basta
 * con `@IsOptional`.
 */
export class EditarActividadDto {
  @IsOptional() @IsString() @Length(3, 200) titulo?: string;

  @IsOptional() @IsArray() @Type(() => Object) consigna?: unknown[];

  @IsOptional() @IsNumber() @Min(0) @Max(20) puntajeMax?: number;

  @IsOptional() @IsUUID() unidadId?: string | null;

  @IsOptional()
  @ValidateIf((o: EditarActividadDto) => o.abreEn !== null)
  @IsISO8601()
  abreEn?: string | null;

  @IsOptional()
  @ValidateIf((o: EditarActividadDto) => o.cierraEn !== null)
  @IsISO8601()
  cierraEn?: string | null;
}

/** Una alternativa de una pregunta de opción múltiple. */
export class OpcionDto {
  @IsString() @Length(1, 500) texto!: string;

  @IsBoolean() esCorrecta!: boolean;
}

/**
 * Una pregunta del cuestionario.
 *
 * Las opciones solo tienen sentido en las de alternativas; en las abiertas se
 * ignoran. Que al menos una esté marcada como correcta lo comprueba el caso de
 * uso: es una regla del examen, no de la forma del mensaje.
 */
export class PreguntaDto {
  @IsIn(['opcion', 'texto', 'archivo']) tipo!: TipoPregunta;

  @IsString() @Length(1, 2000) enunciado!: string;

  /* El texto del enunciado de las preguntas de escribir y adjuntar. */
  @IsOptional() @IsString() @Length(0, 2000) ayuda?: string;

  @IsOptional() @IsBoolean() multiple?: boolean;

  /* El material del enunciado: imágenes o archivos ya subidos. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  archivoIds?: string[];

  /* El tope es el de `puntaje_max` de la actividad: una sola pregunta no puede
     valer más que el examen entero. */
  @IsOptional() @IsNumber() @Min(0.25) @Max(20) puntaje?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => OpcionDto)
  opciones?: OpcionDto[];
}

/** El cuestionario entero, tal como lo manda el editor del docente. */
export class DefinirCuestionarioDto {
  /* Nulo es «sin cronómetro». El mínimo de un minuto evita el examen
     imposible de un límite de tres segundos puesto por error. */
  @IsOptional() @IsInt() @Min(60) @Max(86_400) limiteSegundos?: number | null;

  @IsOptional() @IsInt() @Min(1) @Max(10) intentosMax?: number;

  @IsOptional() @IsBoolean() mezclaPreguntas?: boolean;

  @IsOptional()
  @IsIn(['al_enviar', 'al_cerrar', 'nunca'])
  muestraRespuestas?: 'al_enviar' | 'al_cerrar' | 'nunca';

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PreguntaDto)
  preguntas!: PreguntaDto[];
}
