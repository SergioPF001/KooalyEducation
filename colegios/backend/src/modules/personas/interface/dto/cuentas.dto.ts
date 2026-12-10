import {
  ArrayNotEmpty,
  IsDateString,
  IsEmail,
  IsIn,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PAPELES, type Papel } from '../../application/cuentas.service';
import type { CondicionDocente } from '../../infrastructure/entities/personas.entity';
import type { TipoDocumento } from '../../../iam/infrastructure/entities/usuario.entity';

/**
 * Alta de una cuenta del colegio.
 *
 * La contraseña es opcional a propósito: sin ella el sistema genera una
 * provisional legible y marca la cuenta para que la cambie al entrar. Es lo
 * que se quiere en la práctica —secretaría no debería inventar contraseñas— y
 * evita que la que puso administración quede siendo la definitiva.
 */
export class CrearCuentaDto {
  @IsString() @Length(2, 120) nombres!: string;
  @IsString() @Length(2, 120) apellidos!: string;

  @IsEmail({}, { message: 'Escribe un correo válido' }) email!: string;

  @IsIn([...PAPELES]) papel!: Papel;

  /* Con tope: el cifrado con Argon2 de un texto enorme es una forma barata
     de ocupar el servidor. El mismo que en el cambio de contraseña. */
  @IsOptional() @IsString() @MinLength(8) @MaxLength(200) contrasena?: string;

  @IsOptional() @IsIn(['DNI', 'CE', 'PASAPORTE']) docTipo?: TipoDocumento;
  @IsOptional() @IsString() @Length(6, 20) docNumero?: string;
  @IsOptional() @IsString() @Length(6, 30) telefono?: string;

  /** Solo se guarda si el papel es «docente». */
  @IsOptional() @IsString() @Length(2, 80) especialidad?: string;
}

/**
 * Cambios sobre una cuenta ya creada.
 *
 * Todo opcional porque el formulario manda solo lo que tocó: omitir un campo
 * es «déjalo como está». Los que admiten vaciarse aceptan cadena vacía, y el
 * servicio la guarda como nulo —un teléfono en blanco es un teléfono que el
 * colegio no tiene, no la cadena ''—.
 *
 * El papel no se puede cambiar: movería el perfil de tabla y con él la
 * matrícula, las asignaciones o los vínculos que cuelgan de él.
 */
export class EditarCuentaDto {
  @IsOptional() @IsString() @Length(2, 120) nombres?: string;
  @IsOptional() @IsString() @Length(2, 120) apellidos?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Escribe un correo válido' })
  email?: string;

  @IsOptional()
  @IsIn(['DNI', 'CE', 'PASAPORTE'])
  docTipo?: TipoDocumento | null;
  @IsOptional() @IsString() @Length(0, 20) docNumero?: string | null;
  @IsOptional() @IsString() @Length(0, 30) telefono?: string | null;

  /** Docente. */
  @IsOptional() @IsString() @Length(0, 120) especialidad?: string | null;
  @IsOptional()
  @IsIn(['nombrado', 'contratado'])
  condicion?: CondicionDocente | null;

  /** Apoderado. */
  @IsOptional() @IsString() @Length(0, 120) ocupacion?: string | null;
  @IsOptional() @IsString() @Length(0, 200) direccion?: string | null;
  @IsOptional() @IsString() @Length(0, 80) distrito?: string | null;

  /** Alumno. */
  @ValidateIf(
    (_, valor) => valor !== undefined && valor !== null && valor !== '',
  )
  @IsDateString()
  fechaNacimiento?: string | null;

  @IsOptional() @IsIn(['M', 'F']) sexo?: 'M' | 'F' | null;
}

/**
 * Restablece la contraseña de una cuenta.
 *
 * Sin contraseña el sistema genera una provisional legible y la devuelve una
 * única vez; con ella, se usa la que escribió administración. En los dos casos
 * la cuenta queda obligada a cambiarla al entrar.
 */
export class RestablecerContrasenaDto {
  /* Con tope: el cifrado con Argon2 de un texto enorme es una forma barata
     de ocupar el servidor. El mismo que en el cambio de contraseña. */
  @IsOptional() @IsString() @MinLength(8) @MaxLength(200) contrasena?: string;
}

/** Baja lógica atómica de una o varias cuentas elegidas en el panel. */
export class EliminarCuentasDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID(undefined, { each: true })
  usuarioIds!: string[];
}
