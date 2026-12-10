import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { type Turno } from '../../infrastructure/entities/matricula.entity';
export class EditarAulaDto {
  @IsOptional() @IsString() @Length(1, 2) letra?: string;
  @IsOptional() @IsIn(['mañana', 'tarde']) turno?: Turno;
  @IsOptional() @IsInt() @Min(1) @Max(60) cupo?: number;
  @IsOptional() @IsUUID() tutorDocenteId?: string;
  /** Otro grado —y con él, otro nivel—; el nombre del aula es grado y letra. */
  @IsOptional() @IsUUID() gradoId?: string;
  /** Otro ciclo: el año lectivo al que pertenece el aula. */
  @IsOptional() @IsUUID() anioLectivoId?: string;
  @IsOptional() @IsBoolean() matriculaAbierta?: boolean;
}

export class CrearAulaDto {
  @IsUUID()
  gradoId!: string;

  @IsString()
  @Length(1, 2)
  letra!: string;

  @IsIn(['mañana', 'tarde'])
  turno!: Turno;

  @IsInt()
  @Min(1)
  @Max(60)
  cupo!: number;

  @IsOptional()
  @IsUUID()
  tutorDocenteId?: string;
}

export class MatricularDto {
  @IsUUID()
  alumnoId!: string;

  @IsUUID()
  aulaId!: string;
}

export class TrasladarDto {
  @IsUUID()
  aulaDestinoId!: string;
}
