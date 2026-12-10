import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Lo que manda el tutor al guardar un comentario.
 *
 * No hay campo de tutor a propósito: quién escribe sale del token. Y como la
 * validación rechaza campos que no están acá, un `tutorId` colado en el
 * cuerpo no se ignora en silencio: la petición falla.
 */
export class GuardarComentarioDto {
  @IsUUID() alumnoId!: string;
  @IsUUID() periodoId!: string;
  @IsString() @MaxLength(400) comentario!: string;
}

export class PeriodoOpcionalDto {
  @IsOptional() @IsUUID() periodoId?: string;
}
