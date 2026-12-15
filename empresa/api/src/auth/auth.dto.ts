import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const correo = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** 10+ caracteres con letras y números: suficiente sin volverlo un acertijo. */
const CONTRASENA = /^(?=.*[A-Za-zÀ-ÿ])(?=.*\d).{10,128}$/;
const MENSAJE_CONTRASENA = 'La contraseña necesita al menos 10 caracteres, con letras y números';
export const TELEFONO = /^\+?[0-9 ()-]{7,20}$/;

export class RegistroDto {
  @Transform(recortar) @IsString() @Length(3, 120) nombre!: string;
  @Transform(correo) @IsEmail({}, { message: 'Correo inválido' }) @MaxLength(160) email!: string;
  @IsOptional()
  @Transform(recortar)
  @Matches(TELEFONO, { message: 'Teléfono inválido' })
  telefono?: string;
  @IsString() @Matches(CONTRASENA, { message: MENSAJE_CONTRASENA }) contrasena!: string;
}

export class IngresoDto {
  @Transform(correo) @IsEmail({}, { message: 'Correo inválido' }) @MaxLength(160) email!: string;
  @IsString() @Length(1, 128) contrasena!: string;
}

export class OlvideDto {
  @Transform(correo) @IsEmail({}, { message: 'Correo inválido' }) @MaxLength(160) email!: string;
}

export class RestablecerDto {
  @IsString() @Length(20, 100) token!: string;
  @IsString() @Matches(CONTRASENA, { message: MENSAJE_CONTRASENA }) contrasena!: string;
}

export class PerfilDto {
  @Transform(recortar) @IsString() @Length(3, 120) nombre!: string;
  @IsOptional()
  @Transform(recortar)
  @Matches(TELEFONO, { message: 'Teléfono inválido' })
  telefono?: string;
}

export class CambioContrasenaDto {
  @IsString() @Length(1, 128) actual!: string;
  @IsString() @Matches(CONTRASENA, { message: MENSAJE_CONTRASENA }) nueva!: string;
}

export { CONTRASENA, MENSAJE_CONTRASENA };

export class GoogleDto {
  /** El token de acceso que entrega la ventana de Google en el navegador. */
  @IsString() @Length(20, 4096) token!: string;
}
