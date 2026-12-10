import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { TipoBloqueContenido } from '../../infrastructure/entities/contenido.entity';

const TIPOS: TipoBloqueContenido[] = [
  'texto',
  'video',
  'podcast',
  'imagen',
  'archivo',
  'enlace',
];

export class CrearUnidadDto {
  @IsUUID() asignacionId!: string;
  @IsString() @MaxLength(200) titulo!: string;
  /* Opcional: si no viene, lo pone el servidor al final del temario. */
  @IsOptional() @IsInt() @Min(1) @Type(() => Number) numero?: number;
}

export class RenombrarDto {
  @IsString() @MaxLength(200) titulo!: string;
}

export class CrearLeccionDto {
  @IsUUID() unidadId!: string;
  @IsString() @MaxLength(200) titulo!: string;
  @IsOptional() @IsInt() @Min(1) @Type(() => Number) orden?: number;
}

export class EditarLeccionDto {
  @IsOptional() @IsString() @MaxLength(200) titulo?: string;
  @IsOptional() @IsInt() @Min(1) @Type(() => Number) orden?: number;
}

export class PublicarDto {
  @IsBoolean() publicada!: boolean;
}

export class AgregarBloqueDto {
  @IsUUID() leccionId!: string;
  @IsIn(TIPOS) tipo!: TipoBloqueContenido;

  /*
   * El cuerpo llega sin forma fija: cambia por tipo, y validarlo aquí exigiría
   * un DTO por tipo y una unión discriminada que `class-validator` no resuelve
   * bien. Lo comprueba el dominio, que es donde está la regla de qué campos
   * lleva cada uno.
   */
  @IsObject() contenido!: Record<string, unknown>;

  @IsOptional() @IsInt() @Min(0) @Type(() => Number) orden?: number;
}

export class EditarBloqueDto {
  @IsOptional() @IsObject() contenido?: Record<string, unknown>;
  @IsOptional() @IsInt() @Min(0) @Type(() => Number) orden?: number;
}

/** Un bloque dentro del cuerpo que manda el editor; el orden es su posición. */
export class BloqueDelCuerpoDto {
  @IsIn(TIPOS) tipo!: TipoBloqueContenido;

  /* Igual que en `AgregarBloqueDto`: la forma del cuerpo depende del tipo y
     la comprueba el dominio, que es donde vive esa regla. */
  @IsObject() contenido!: Record<string, unknown>;
}

/**
 * El cuerpo entero de una lección, en el orden en que se lee.
 *
 * Sin identificadores: el editor manda la secuencia tal como quedó y el
 * servidor la reescribe. Mandar ids obligaría al portal a llevar la cuenta de
 * qué bloque es nuevo y cuál se movió, que es justo lo que no tiene por qué
 * saber.
 */
export class GuardarCuerpoDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => BloqueDelCuerpoDto)
  bloques!: BloqueDelCuerpoDto[];
}

export class ReordenarDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID(undefined, { each: true })
  orden!: string[];
}

export class ProgresoDto {
  @IsIn(['pendiente', 'actual', 'completada'])
  estado!: 'pendiente' | 'actual' | 'completada';
}

export class CrearAnuncioDto {
  @IsUUID() asignacionId!: string;
  @IsOptional() @IsUUID() unidadId?: string;
  @IsString() @MaxLength(200) titulo!: string;

  /* Párrafos del aviso. Forma abierta, igual que la consigna de una actividad:
     la valida quien la pinta, no el DTO. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @Type(() => Object)
  cuerpo?: unknown[];
}

export class EditarAnuncioDto {
  @IsOptional() @IsUUID() unidadId?: string | null;
  @IsOptional() @IsString() @MaxLength(200) titulo?: string;
  /* `@Type(() => Object)`: con `enableImplicitConversion`, sin un tipo
     explícito cada objeto del arreglo llega convertido en `[]`, y el anuncio
     se guardaba solo con el título. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @Type(() => Object)
  cuerpo?: unknown[];
}
