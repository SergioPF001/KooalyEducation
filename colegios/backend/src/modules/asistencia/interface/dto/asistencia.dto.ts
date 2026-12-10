import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import type { MarcaAsistencia } from '../../application/asistencia.service';

export class PasarListaDto {
  @IsUUID() asignacionId!: string;
  @IsISO8601() fecha!: string;
  /* `@Type(() => Object)`: con `enableImplicitConversion`, sin un tipo
     explícito cada objeto del arreglo llega convertido en `[]`. */
  @IsArray() @Type(() => Object) marcas!: MarcaAsistencia[];
}

/** Corrección administrativa de la asistencia resumida de un alumno por día. */
export class CorregirAsistenciaDeAulaDto {
  @IsUUID() alumnoId!: string;
  @IsISO8601() fecha!: string;
  @IsIn(['asistio', 'tardanza', 'falta', 'justificado'])
  estado!: 'asistio' | 'tardanza' | 'falta' | 'justificado';
}

export class RegistrarQrDto {
  @IsString() @MaxLength(160) contenido!: string;
  @IsOptional() @IsIn(['entrada', 'salida']) movimiento?: 'entrada' | 'salida';
}
