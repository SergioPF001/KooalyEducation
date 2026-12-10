import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
export class RegistrarPagoDto {
  @IsUUID() matriculaId!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  monto!: number;

  @IsUUID() medioPagoId!: string;

  @IsOptional() @IsString() referencia?: string;

  /**
   * Todo cobro emite boleta; el campo se acepta solo para no romper a un
   * cliente viejo que todavía lo mande, y se ignora.
   */
  @IsOptional() @IsIn(['boleta', 'factura']) comprobante?: 'boleta' | 'factura';

  /** Cuándo se recibió; hoy si no lo dicen. El servidor rechaza el futuro. */
  @IsOptional() @IsDateString() pagadoEn?: string;
}

/** Se recibe un concepto del catálogo o un nombre escrito a mano. */
class ConceptoCargoDto {
  @ValidateIf(
    (dto: ConceptoCargoDto, valor: unknown) =>
      valor !== undefined || dto.conceptoManual === undefined,
  )
  @IsUUID()
  conceptoId?: string;

  @ValidateIf(
    (dto: ConceptoCargoDto, valor: unknown) =>
      valor !== undefined || dto.conceptoId === undefined,
  )
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value,
  )
  @IsString()
  @Length(2, 120)
  conceptoManual?: string;
}

export class AsignarCargoDto extends ConceptoCargoDto {
  @IsUUID() matriculaId!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) monto!: number;
  @IsDateString() venceEn!: string;
  @IsOptional() @IsNumber() @Min(0) descuento?: number;
}

/** Un mismo concepto para todos los alumnos matriculados del año en curso. */
export class AsignarCargoMasivoDto extends ConceptoCargoDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) monto!: number;
  @IsDateString() venceEn!: string;
}

/** Corrección de un cargo abierto; lo que no venga se queda como está. */
export class EditarCargoDto {
  @IsOptional() @IsUUID() conceptoId?: string;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) monto?: number;
  @IsOptional() @IsDateString() venceEn?: string;
}

/**
 * Alta de un concepto cobrable.
 *
 * La periodicidad es la de la base y no la del rótulo: «mensual» entra en el
 * cronograma del año, «unica» se carga a mano cuando corresponde.
 */
export class CrearConceptoDto {
  @IsString() @Length(2, 120) nombre!: string;

  @IsIn(['mensual', 'anual', 'unica'])
  periodicidad!: 'mensual' | 'anual' | 'unica';

  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) montoBase!: number;

  @IsOptional() @IsDateString() vigenteDesde?: string;
  @IsOptional() @IsDateString() vigenteHasta?: string;
}

/** Cambios sobre el precio vigente; los cargos emitidos conservan su importe. */
export class EditarConceptoDto {
  @IsOptional() @IsString() @Length(2, 120) nombre?: string;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) montoBase?: number;
}

export class CrearBecaDto {
  @IsString() @Length(2, 120) nombre!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  descuentoPct!: number;

  @IsOptional() @IsString() @Length(0, 300) descripcion?: string;
}

/**
 * Asignación de una beca a una matrícula.
 *
 * `hasta` es opcional: sin él la beca queda abierta hasta que se cierre. Las
 * fechas son días y no meses porque la vigencia se compara con el periodo de
 * cada cargo.
 */
export class AsignarBecaDto {
  @IsUUID() matriculaId!: string;
  @IsUUID() becaId!: string;
  @IsDateString() desde!: string;
  @IsOptional() @IsDateString() hasta?: string;
  @IsOptional() @IsString() @Length(0, 120) resolucion?: string;
}

/**
 * Cambios de una beca ya asignada. La matrícula no se cambia: una beca dada
 * al alumno equivocado se quita y se le asigna al que corresponde.
 */
export class EditarBecaDto {
  @IsUUID() becaId!: string;
  @IsDateString() desde!: string;
  @IsOptional() @IsDateString() hasta?: string;
  @IsOptional() @IsString() @Length(0, 120) resolucion?: string;
}

/** Cuántas filas trae una lista del panel. */
export class LimiteDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  @Type(() => Number)
  limite?: number;
}

/** Alta de un medio con que caja registra los cobros. */
export class CrearMedioDto {
  @IsString() @Length(2, 60) nombre!: string;
}
