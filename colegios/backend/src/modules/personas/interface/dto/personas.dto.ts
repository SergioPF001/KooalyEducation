import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { CLAVES_MODULOS } from '../../../../shared/autorizacion/modulos';
import { type Parentesco } from '../../infrastructure/entities/personas.entity';
export class EstadoCuentaDto {
  @IsBoolean() activa!: boolean;
}

export class VincularDto {
  @IsUUID()
  apoderadoId!: string;

  @IsUUID()
  alumnoId!: string;

  @IsIn(['madre', 'padre', 'tutor', 'otro'])
  parentesco!: Parentesco;

  @IsOptional()
  @IsBoolean()
  esPrincipal?: boolean;
}

/** El estado final de las casillas: los módulos que va a administrar. */
export class AsignarAccesosDto {
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsIn(CLAVES_MODULOS, { each: true })
  modulos!: string[];
}

/**
 * Lo que la persona cambia de su propio perfil. Todo opcional: lo que no
 * viene no se toca, y una cadena vacía borra el dato.
 */
export class ActualizarPerfilDto {
  @IsOptional()
  @IsString()
  @MaxLength(600)
  biografia?: string;

  /** `{ github: 'ana', discord: 'ana#0001' }`; el servicio valida cada red. */
  @IsOptional()
  @IsObject()
  redes?: Record<string, string>;

  @IsOptional()
  @ValidateIf((_, valor) => valor !== null && valor !== '')
  @IsDateString()
  fechaNacimiento?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  direccion?: string | null;

  /** Distrito del domicilio; aplica al perfil de apoderado. */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  distrito?: string | null;
}

export class ActualizarAvatarDto {
  @IsUUID()
  archivoId!: string;
}
