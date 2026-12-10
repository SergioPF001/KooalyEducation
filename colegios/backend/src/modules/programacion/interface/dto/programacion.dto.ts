import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  type ModalidadHorario,
  type TipoBloque,
} from '../../infrastructure/entities/programacion.entity';
/** Otro docente para un curso ya asignado. */
export class ReasignarDocenteDto {
  @IsUUID() docenteId!: string;
}

export class AsignarDto {
  @IsUUID() cursoId!: string;
  @IsUUID() aulaId!: string;
  @IsUUID() docenteId!: string;
  @IsUUID() anioLectivoId!: string;
}

/**
 * Lo que se puede cambiar de un bloque ya puesto.
 *
 * Todo opcional: el editor manda solo lo que tocó. `asignacionId` admite
 * `null` para convertirlo en receso o almuerzo, que no son de ningún curso.
 */
export class EditarBloqueDto {
  @IsOptional()
  @ValidateIf((o: EditarBloqueDto) => o.asignacionId !== null)
  @IsUUID()
  asignacionId?: string | null;

  @IsOptional() @IsInt() @Min(1) @Max(5) diaSemana?: number;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, {
    message: 'La hora debe tener el formato HH:MM',
  })
  horaInicio?: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, {
    message: 'La hora debe tener el formato HH:MM',
  })
  horaFin?: string;

  @IsOptional() @IsIn(['clase', 'receso', 'almuerzo']) tipo?: TipoBloque;

  @IsOptional() @IsIn(['presencial', 'virtual']) modalidad?: ModalidadHorario;

  @IsOptional() @IsString() ambiente?: string | null;
}

export class BloqueDto {
  @IsOptional() @IsUUID() asignacionId?: string;
  @IsUUID() aulaId!: string;

  @IsInt() @Min(1) @Max(5) diaSemana!: number;

  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, {
    message: 'La hora debe tener el formato HH:MM',
  })
  horaInicio!: string;

  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, {
    message: 'La hora debe tener el formato HH:MM',
  })
  horaFin!: string;

  @IsIn(['clase', 'receso', 'almuerzo']) tipo!: TipoBloque;

  @IsOptional() @IsIn(['presencial', 'virtual']) modalidad?: ModalidadHorario;

  @IsOptional() @IsString() ambiente?: string;
}
