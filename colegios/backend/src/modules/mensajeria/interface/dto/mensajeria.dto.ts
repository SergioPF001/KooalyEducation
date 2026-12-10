import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Lo que el portal puede mandar.
 *
 * Los DTO viven en la capa de interfaz y no junto al caso de uso: describen la
 * forma del HTTP —qué se valida, qué se rechaza—, y el caso de uso recibe ya
 * datos limpios. Así se puede invocar desde una cola o una prueba sin arrastrar
 * `class-validator`.
 */
export class EnviarMensajeDto {
  @IsUUID() conversacionId!: string;

  @IsString() @MaxLength(5_000) cuerpo!: string;

  @IsOptional() @IsUUID() respondeAId?: string;

  /* Tope de adjuntos por mensaje: sin él, una lista de mil identificadores
     obligaría a comprobar mil archivos antes de guardar nada. */
  /* Sin versión en `IsUUID`: los identificadores de aquí son v7, y pedir v4
     los rechazaría todos. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID(undefined, { each: true })
  archivoIds?: string[];
}

export class AbrirDirectaDto {
  @IsUUID() usuarioId!: string;
}

export class AjustarChatDto {
  @IsOptional() @IsBoolean() silenciada?: boolean;
  @IsOptional() @IsBoolean() archivada?: boolean;
  @IsOptional() @IsBoolean() bloqueada?: boolean;
}
