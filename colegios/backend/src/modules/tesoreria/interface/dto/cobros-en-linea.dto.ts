import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CuentaBancariaDto {
  @IsString() @Length(2, 60) banco!: string;
  @IsIn(['ahorros', 'corriente']) tipo!: 'ahorros' | 'corriente';
  @IsIn(['PEN', 'USD']) moneda!: 'PEN' | 'USD';
  @Matches(/^[0-9-]{6,30}$/, {
    message: 'El número de cuenta solo lleva dígitos y guiones',
  })
  numero!: string;
  /** El CCI peruano tiene 20 dígitos. */
  @IsOptional()
  @Matches(/^[0-9-]{20,24}$/, { message: 'El CCI tiene 20 dígitos' })
  cci!: string | null;
  @IsString() @Length(2, 120) titular!: string;
}

export class BilleteraDto {
  /** Celular peruano: nueve dígitos que empiezan por 9. */
  @Matches(/^9\d{8}$/, {
    message: 'El número tiene que ser un celular de 9 dígitos',
  })
  numero!: string;
  @IsString() @Length(2, 120) titular!: string;
}

export class IzipayDto {
  @IsOptional() @IsBoolean() activo?: boolean;
  @IsOptional() @IsIn(['prueba', 'produccion']) modo?: 'prueba' | 'produccion';
  @IsOptional() @IsString() @Length(0, 40) usuario?: string | null;
  @IsOptional() @IsString() @Length(0, 200) clavePublica?: string | null;
  /** Solo se manda para cambiarla; vacía la borra. Nunca vuelve al portal. */
  @IsOptional() @IsString() @Length(0, 200) contrasena?: string | null;
  @IsOptional() @IsString() @Length(0, 200) claveHmac?: string | null;
}

/** Lo que se cambia desde Configuración; lo que no venga queda como está. */
export class GuardarAjustesCobroDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CuentaBancariaDto)
  cuentasBancarias?: CuentaBancariaDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => BilleteraDto)
  yape?: BilleteraDto | null;
  @IsOptional()
  @ValidateNested()
  @Type(() => BilleteraDto)
  plin?: BilleteraDto | null;
  @IsOptional() @IsString() @Length(0, 500) instrucciones?: string | null;

  @IsOptional() @ValidateNested() @Type(() => IzipayDto) izipay?: IzipayDto;
}

/** La familia elige el cargo; el importe lo calcula el servidor. */
export class CrearOrdenIzipayDto {
  @IsUUID() matriculaId!: string;
  @IsUUID() cargoId!: string;
}
