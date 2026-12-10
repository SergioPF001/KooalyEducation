import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  TIPOS_PERIODO,
  type TipoPeriodo,
} from '../../infrastructure/entities/anio-lectivo.entity';
import { MAXIMO_PERIODOS } from '../../application/periodos.service';
import { PLANTILLAS_BOLETA } from '../../application/configuracion.service';

/** Lo que se cambia desde Configuración: todo opcional, viaja lo que cambió. */
export class EditarInstitucionDto {
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  horaEntrada?: string | null;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  horaSalida?: string | null;

  @IsOptional() @IsString() @Length(3, 160) nombre?: string;

  /** `null` deja la firma de dirección vacía en las boletas. */
  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsString()
  @Length(3, 160)
  directorNombre?: string | null;

  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsString()
  @Length(2, 20)
  codigoModular?: string | null;

  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @Matches(/^\d{11}$/)
  ruc?: string | null;

  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsString()
  @Length(3, 200)
  direccionFiscal?: string | null;

  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsString()
  @Length(2, 80)
  pais?: string | null;

  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsEmail()
  @Length(5, 160)
  correoSoporte?: string | null;

  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsString()
  @Length(5, 40)
  telefonoSoporte?: string | null;

  /** SVG de la marca horizontal; null restaura Kooaly Educación. */
  @IsOptional()
  @IsString()
  @Length(1, 131072)
  marcaSidebarSvg?: string | null;

  /** `null` quita el logo y vuelve al escudo por defecto. */
  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsUUID()
  logoArchivoId?: string | null;

  /** `null` usa una versión blanca del logo claro en el menú oscuro. */
  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsUUID()
  logoOscuroArchivoId?: string | null;

  @IsOptional() @IsIn(PLANTILLAS_BOLETA) plantillaBoleta?: string;
}

/** Un periodo tal como llega de Configuración; sin `id`, es uno nuevo. */
export class PeriodoConfiguradoDto {
  @IsOptional() @IsUUID() id?: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) iniciaEn!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) terminaEn!: string;
}

/** El tipo y la lista entera de periodos del año, en cualquier orden. */
export class GuardarPeriodosDto {
  @IsIn(TIPOS_PERIODO) tipo!: TipoPeriodo;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAXIMO_PERIODOS)
  @ValidateNested({ each: true })
  @Type(() => PeriodoConfiguradoDto)
  periodos!: PeriodoConfiguradoDto[];
}
