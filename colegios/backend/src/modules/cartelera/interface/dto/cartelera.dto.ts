import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  Max,
  Min,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import {
  DISENOS,
  POSICIONES,
  type Diseno,
  type PosicionImagen,
} from '../../application/cartelera.service';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Un anuncio de la cartelera, tal como lo arma el formulario del panel. */
export class AnuncioDto {
  @IsIn(DISENOS) diseno!: Diseno;
  @IsOptional() @IsIn(POSICIONES) posicionImagen?: PosicionImagen;

  @IsString() @Length(3, 80) titulo!: string;
  @IsOptional() @IsString() @MaxLength(200) descripcion?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(30)
  textoBoton?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(500)
  enlace?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  imagenArchivoId?: string | null;

  /** Dónde va cada pieza en el anuncio: 0–100 en cada eje. */
  @IsOptional() @IsInt() @Min(0) @Max(100) botonX?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) botonY?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) imagenX?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) imagenY?: number;
  /** Alto de la imagen de la tarjeta, en % del alto útil del anuncio. */
  @IsOptional() @IsInt() @Min(20) @Max(100) imagenTam?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) textoX?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) textoY?: number;
  /** Ancho del bloque de texto, en % del ancho del anuncio. */
  @IsOptional() @IsInt() @Min(20) @Max(100) textoAncho?: number;

  /** El difuminado de la tarjeta. `null` es el azul del proyecto. */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(/^#[0-9a-f]{6}$/i)
  fondoColor?: string | null;
  @IsOptional() @IsInt() @Min(0) @Max(100) fondoIntensidad?: number;
  @IsOptional() @IsInt() @Min(10) @Max(100) fondoAlcance?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) fondoSuavidad?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) fondoX?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) fondoY?: number;

  @Matches(FECHA) desde!: string;

  /** `null` es «sin fecha de fin». */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(FECHA)
  hasta?: string | null;

  @IsOptional() @IsBoolean() activo?: boolean;
}

export class OrdenarAnunciosDto {
  @IsArray() @ArrayMaxSize(100) @IsUUID('all', { each: true }) ids!: string[];
}
