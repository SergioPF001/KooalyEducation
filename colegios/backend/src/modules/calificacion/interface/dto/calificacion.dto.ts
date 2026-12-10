import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { type NotaDeCriterio } from '../../application/calificacion.service';

export class CalificarDto {
  /** Una entrega existente (la vía habitual de docente y administración). */
  @ValidateIf((dto: CalificarDto) => !dto.actividadId)
  @IsUUID()
  entregaId?: string;

  /**
   * Administración puede registrar una calificación aun si el alumno no
   * presentó una entrega. La entrega técnica se crea en el servidor, después
   * de comprobar que el alumno pertenece realmente al aula de la actividad.
   */
  @ValidateIf((dto: CalificarDto) => !dto.entregaId)
  @IsUUID()
  actividadId?: string;

  @ValidateIf((dto: CalificarDto) => !dto.entregaId)
  @IsUUID()
  alumnoId?: string;

  @IsOptional() @IsNumber() @Min(0) @Max(20) nota?: number;
  @IsOptional() @IsString() retroalimentacion?: string;
  /* `@Type(() => Object)`: con `enableImplicitConversion`, sin un tipo
     explícito cada objeto del arreglo llega convertido en `[]`. */
  @IsOptional() @IsArray() @Type(() => Object) criterios?: NotaDeCriterio[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  criteriosCumplidos?: string[];
}

class NotaIntegranteDto {
  @IsUUID() alumnoId!: string;
  @IsNumber() @Min(0) @Max(20) nota!: number;
}

export class CalificarGrupoDto {
  @IsUUID() actividadId!: string;
  @IsString() grupoId!: string;
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => NotaIntegranteDto)
  notas!: NotaIntegranteDto[];
  @IsOptional() @IsString() retroalimentacion?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) criteriosCumplidos?: string[];
}
export class NotaManualDto {
  @IsUUID() asignacionId!: string;
  @IsUUID() alumnoId!: string;
  @IsUUID() criterioId!: string;
  @IsUUID() periodoId!: string;
  @IsNumber() @Min(0) @Max(20) nota!: number;
  @IsOptional() @IsString() autorizacionOtp?: string;
}
/** Si las tareas calificadas de una sección cuentan para el promedio. */
export class TareasEnPromedioDto {
  @IsUUID() asignacionId!: string;
  @IsBoolean() incluir!: boolean;
}

export class BorrarNotaManualDto {
  @IsUUID() asignacionId!: string;
  @IsUUID() alumnoId!: string;
  @IsUUID() criterioId!: string;
  @IsUUID() periodoId!: string;
}

export class VerificarConfirmacionNotasDto {
  @IsString() codigo!: string;
  @IsUUID() asignacionId!: string;
  @IsUUID() periodoId!: string;
}
