import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CrearCursoDto {
  @IsUUID() areaId!: string;

  /** El curso es del grado, no del aula: se dicta igual en todas sus secciones. */
  @IsUUID() gradoId!: string;

  @IsString() @Length(3, 120) nombre!: string;

  /* Opcional: si no viene, lo arma el servicio a partir del grado. */
  @IsOptional() @IsString() @Length(1, 30) codigo?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(40)
  @Type(() => Number)
  horasSemanales?: number;
}

/**
 * Cambios sobre un curso ya creado.
 *
 * El grado no está: un curso es de un grado, y moverlo de grado es abrir otro
 * —con sus competencias y sus notas colgando del sitio correcto—.
 */
export class EditarCursoDto {
  @IsOptional() @IsString() @Length(3, 120) nombre?: string;
  @IsOptional() @IsUUID() areaId?: string;
  @IsOptional() @IsString() @Length(1, 30) codigo?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(40)
  @Type(() => Number)
  horasSemanales?: number;
}

/** Lo que hace falta para proponer un código: el grado y el nombre. */
export class CodigoSugeridoDto {
  @IsUUID() gradoId!: string;
  @IsString() @Length(1, 120) nombre!: string;
}

export class CrearCompetenciaDto {
  @IsUUID() cursoId!: string;
  @IsString() @Length(1, 300) descripcion!: string;
}

export class EditarCompetenciaDto {
  @IsString() @Length(1, 300) descripcion!: string;
}

export class CrearCriterioDto {
  @IsUUID() competenciaId!: string;
  @IsString() @Length(1, 300) descripcion!: string;
}

export class EditarCriterioDto {
  @IsString() @Length(1, 300) descripcion!: string;
}

/** El color va en hexadecimal, como los que trae la semilla: `#2D6EF0`. */
const HEX = /^#[0-9A-Fa-f]{6}$/;

export class CrearAreaDto {
  @IsString() @Length(2, 80) nombre!: string;

  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @Matches(HEX, { message: 'El color va en hexadecimal: #RRGGBB' })
  codigoColor?: string | null;
}

export class EditarAreaDto {
  @IsOptional() @IsString() @Length(2, 80) nombre?: string;

  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @Matches(HEX, { message: 'El color va en hexadecimal: #RRGGBB' })
  codigoColor?: string | null;
}

/** Todas las áreas vigentes, en el orden nuevo. */
export class OrdenarAreasDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  ids!: string[];
}
