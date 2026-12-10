import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsUUID, Max, Min, ValidateNested } from 'class-validator';

export class RespuestasBienvenidaDto {
  @IsOptional() @IsIn(['basico', 'intermedio', 'avanzado']) nivel?: string;
  @IsOptional() @IsInt() @Min(2) @Max(20) horasSemanales?: number;
  @IsOptional() @IsIn(['videos', 'lectura', 'practica', 'grupo']) formaAprender?: string;
  @IsOptional() @IsIn(['ingenieria', 'medicina', 'derecho', 'artes', 'negocios']) rama?: string;
  @IsOptional() @IsUUID() cursoFavoritoId?: string | null;
  @IsOptional() @IsIn(['sobresaliente', 'constante', 'curioso', 'mejorando', 'poco_dedicado']) perfilEstudio?: string;
}

export class GuardarBienvenidaDto {
  @IsObject() @ValidateNested() @Type(() => RespuestasBienvenidaDto)
  respuestas!: RespuestasBienvenidaDto;
  @IsInt() @Min(0) @Max(6) paso!: number;
  @IsOptional() @IsBoolean() finalizar?: boolean;
}
