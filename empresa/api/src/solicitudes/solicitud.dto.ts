import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
  registerDecorator,
} from 'class-validator';
import { TELEFONO } from '../auth/auth.dto';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export const TIPOS_INSTITUCION = ['colegio', 'instituto', 'universidad', 'academia'] as const;
export const PLANES = ['mensual', 'anual', 'personalizado'] as const;
export const CICLOS = ['mensual', 'anual'] as const;
const NIVELES = ['inicial', 'primaria', 'secundaria'] as const;
const CANALES = ['whatsapp', 'correo', 'llamada'] as const;

/** RUC peruano: 11 dígitos, prefijo de contribuyente y dígito verificador módulo 11. */
export function rucValido(ruc: string): boolean {
  if (!/^(10|15|17|20)\d{9}$/.test(ruc)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((t, p, i) => t + p * Number(ruc[i]), 0);
  const digito = (11 - (suma % 11)) % 10;
  return digito === Number(ruc[10]);
}

export function EsRuc() {
  return (objeto: object, propiedad: string) =>
    registerDecorator({
      name: 'esRuc',
      target: objeto.constructor,
      propertyName: propiedad,
      options: { message: 'El RUC no es válido (11 dígitos)' },
      validator: { validate: (v: unknown) => typeof v === 'string' && rucValido(v) },
    });
}

/** Dominio sin protocolo ni ruta: `micolegio.edu.pe`. */
const DOMINIO = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i;

export class EncargadoDto {
  @Transform(recortar) @IsString() @Length(3, 120) nombre!: string;
  @Transform(recortar) @IsString() @Length(2, 80) cargo!: string;
  @Transform(recortar)
  @IsEmail({}, { message: 'Correo de encargado inválido' })
  @MaxLength(160)
  correo!: string;
  @Transform(recortar) @Matches(TELEFONO, { message: 'Teléfono de encargado inválido' }) telefono!: string;
}

export class InstitucionDto {
  @Transform(recortar) @IsString() @Length(3, 160) nombre!: string;
  @IsOptional() @IsArray() @IsIn(NIVELES, { each: true }) niveles?: string[];
  @Type(() => Number) @IsInt() @Min(1) @Max(200_000) estudiantes!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(20_000) docentes?: number;
  @Transform(recortar) @IsString() @Length(5, 200) direccion!: string;
  @Transform(recortar) @IsString() @Length(2, 80) distrito!: string;
  @Transform(recortar) @IsString() @Length(2, 80) provincia!: string;
  @Transform(recortar) @IsString() @Length(2, 80) departamento!: string;
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(200) sitioWeb?: string;
}

export class DominioDto {
  @IsBoolean() tiene!: boolean;
  @ValidateIf((o: DominioDto) => o.tiene)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Matches(DOMINIO, { message: 'Escribe el dominio sin https:// (por ejemplo: micolegio.edu.pe)' })
  nombre?: string;
}

export class RucDto {
  @IsBoolean() tiene!: boolean;
  @ValidateIf((o: RucDto) => o.tiene) @Transform(recortar) @EsRuc() numero?: string;
  @ValidateIf((o: RucDto) => o.tiene) @Transform(recortar) @IsString() @Length(3, 200) razonSocial?: string;
}

export class ProveedorDto {
  @IsBoolean() tiene!: boolean;
  @ValidateIf((o: ProveedorDto) => o.tiene) @Transform(recortar) @IsString() @Length(2, 120) nombre?: string;
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(1000) motivo?: string;
}

export class ContactoDto {
  @Transform(recortar)
  @IsEmail({}, { message: 'Correo de contacto inválido' })
  @MaxLength(160)
  correo!: string;
  @Transform(recortar) @Matches(TELEFONO, { message: 'Teléfono de contacto inválido' }) telefono!: string;
  @IsIn(CANALES) canal!: string;
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(120) horario?: string;
}

/** El formulario completo: se exige entero solo al enviarlo a revisión. */
export class DatosSolicitudDto {
  @IsIn(TIPOS_INSTITUCION) tipoInstitucion!: string;
  @ValidateNested() @Type(() => InstitucionDto) institucion!: InstitucionDto;
  @IsArray()
  @ArrayMinSize(1, { message: 'Agrega al menos un encargado' })
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => EncargadoDto)
  encargados!: EncargadoDto[];
  @ValidateNested() @Type(() => DominioDto) dominio!: DominioDto;
  @ValidateNested() @Type(() => RucDto) ruc!: RucDto;
  @ValidateNested() @Type(() => ProveedorDto) proveedorAnterior!: ProveedorDto;
  @IsIn(PLANES) plan!: string;
  @ValidateNested() @Type(() => ContactoDto) contacto!: ContactoDto;
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(2000) comentarios?: string;
  @Equals(true, { message: 'Debes aceptar los términos y la política de privacidad' })
  aceptaTerminos!: boolean;
}

export class BorradorDto {
  /** Lo que haya escrito hasta ahora, sin validar: se valida al enviar. */
  @IsObject() datos!: Record<string, unknown>;
}

export class EnviarDto {
  @ValidateNested() @Type(() => DatosSolicitudDto) datos!: DatosSolicitudDto;
}

export class MensajeDto {
  @Transform(recortar) @IsString() @Length(3, 2000) mensaje!: string;
}

export class NotaDto {
  @Transform(recortar) @IsString() @Length(1, 2000) texto!: string;
}

export class AsignarDto {
  @IsOptional() @IsUUID() asesorId?: string | null;
}

export class AprobarDto {
  @IsIn(PLANES) plan!: string;
  @IsIn(CICLOS) ciclo!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) @Max(1_000_000) monto!: number;
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(1000) mensaje?: string;
}
